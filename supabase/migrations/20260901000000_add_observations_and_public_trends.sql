begin;

create table public.family (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.person (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family(id) on delete cascade,
  elderly_user_id uuid unique references public.elderly_user(id) on delete set null,
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, family_id)
);

create table public.observation (
  id uuid primary key default gen_random_uuid(),
  source_event_id text not null unique
    check (length(source_event_id) between 1 and 128),
  event_version text not null default 'observation.created.v1'
    check (event_version = 'observation.created.v1'),
  family_id uuid not null references public.family(id) on delete cascade,
  person_id uuid not null,
  conversation_id uuid references public.conversation(id) on delete set null,
  category text not null check (
    category in (
      'meal',
      'sleep',
      'activity',
      'outing',
      'mood',
      'physical_condition',
      'speech',
      'conversation_topic'
    )
  ),
  source text not null check (source in ('self_reported', 'ai_observation')),
  summary text not null check (length(btrim(summary)) between 1 and 500),
  numeric_value numeric(12, 4),
  observed_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (person_id, family_id)
    references public.person(id, family_id)
    on delete cascade
);

create table public.public_trends (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family(id) on delete cascade,
  category text not null check (
    category in (
      'meal',
      'sleep',
      'activity',
      'outing',
      'mood',
      'physical_condition',
      'speech',
      'conversation_topic'
    )
  ),
  window_days smallint not null default 30 check (window_days between 2 and 365),
  window_started_at timestamptz not null,
  window_ended_at timestamptz not null,
  observation_count integer not null check (observation_count >= 0),
  person_count integer not null check (person_count >= 0),
  previous_period_count integer not null check (previous_period_count >= 0),
  current_period_count integer not null check (current_period_count >= 0),
  direction text not null check (
    direction in ('insufficient', 'stable', 'increased', 'decreased')
  ),
  latest_observed_at timestamptz not null,
  refreshed_at timestamptz not null default now(),
  unique (family_id, category, window_days),
  check (window_ended_at >= window_started_at)
);

create index person_family_id_idx
  on public.person (family_id);

create index observation_family_observed_at_idx
  on public.observation (family_id, observed_at desc);

create index observation_person_observed_at_idx
  on public.observation (person_id, observed_at desc);

create index public_trends_family_refreshed_at_idx
  on public.public_trends (family_id, refreshed_at desc);

alter table public.family enable row level security;
alter table public.person enable row level security;
alter table public.observation enable row level security;
alter table public.public_trends enable row level security;

create or replace function public.provision_family_person(
  target_family_id uuid,
  target_family_display_name text,
  target_person_id uuid,
  target_person_display_name text,
  target_elderly_user_id uuid default null
)
returns table (family_id uuid, person_id uuid)
language plpgsql
security definer
set search_path = public
as $$
begin
  if target_family_id is null or target_person_id is null then
    raise exception 'family_id and person_id are required';
  end if;

  if length(btrim(target_family_display_name)) not between 1 and 120
    or length(btrim(target_person_display_name)) not between 1 and 120
  then
    raise exception 'display names must contain between 1 and 120 characters';
  end if;

  insert into public.family (id, display_name, updated_at)
  values (target_family_id, btrim(target_family_display_name), now())
  on conflict (id) do update set
    display_name = excluded.display_name,
    updated_at = excluded.updated_at;

  insert into public.person (
    id,
    family_id,
    elderly_user_id,
    display_name,
    updated_at
  )
  values (
    target_person_id,
    target_family_id,
    target_elderly_user_id,
    btrim(target_person_display_name),
    now()
  )
  on conflict (id) do update set
    family_id = excluded.family_id,
    elderly_user_id = coalesce(excluded.elderly_user_id, person.elderly_user_id),
    display_name = excluded.display_name,
    updated_at = excluded.updated_at;

  return query select target_family_id, target_person_id;
end;
$$;

create or replace function public.validate_observation_conversation_ownership()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.conversation_id is not null and not exists (
    select 1
    from public.conversation
    join public.person
      on person.elderly_user_id = conversation.elderly_user_id
    where conversation.id = new.conversation_id
      and person.id = new.person_id
      and person.family_id = new.family_id
  ) then
    raise exception 'conversation does not belong to the supplied family and person';
  end if;

  return new;
end;
$$;

create trigger observation_validate_conversation_ownership
before insert or update of conversation_id, family_id, person_id on public.observation
for each row execute function public.validate_observation_conversation_ownership();

create or replace function public.refresh_public_trends(
  target_family_id uuid,
  target_window_days integer default 30
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  window_end timestamptz := now();
  window_start timestamptz;
  split_at timestamptz;
begin
  if target_family_id is null then
    raise exception 'target_family_id is required';
  end if;

  if target_window_days < 2 or target_window_days > 365 then
    raise exception 'target_window_days must be between 2 and 365';
  end if;

  window_start := window_end - make_interval(days => target_window_days);
  split_at := window_end - make_interval(days => target_window_days) / 2;

  delete from public.public_trends
  where family_id = target_family_id
    and window_days = target_window_days;

  insert into public.public_trends (
    family_id,
    category,
    window_days,
    window_started_at,
    window_ended_at,
    observation_count,
    person_count,
    previous_period_count,
    current_period_count,
    direction,
    latest_observed_at,
    refreshed_at
  )
  select
    observation.family_id,
    observation.category,
    target_window_days,
    window_start,
    window_end,
    count(*)::integer,
    count(distinct observation.person_id)::integer,
    count(*) filter (where observation.observed_at < split_at)::integer,
    count(*) filter (where observation.observed_at >= split_at)::integer,
    case
      when count(*) < 2 then 'insufficient'
      when count(*) filter (where observation.observed_at >= split_at)
        = count(*) filter (where observation.observed_at < split_at)
        then 'stable'
      when count(*) filter (where observation.observed_at >= split_at)
        > count(*) filter (where observation.observed_at < split_at)
        then 'increased'
      else 'decreased'
    end,
    max(observation.observed_at),
    window_end
  from public.observation
  where observation.family_id = target_family_id
    and observation.observed_at >= window_start
    and observation.observed_at <= window_end
  group by observation.family_id, observation.category;
end;
$$;

create or replace function public.refresh_public_trends_after_observation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_public_trends(old.family_id, 30);
    return old;
  end if;

  if tg_op = 'UPDATE' and old.family_id is distinct from new.family_id then
    perform public.refresh_public_trends(old.family_id, 30);
  end if;

  perform public.refresh_public_trends(new.family_id, 30);
  return new;
end;
$$;

create trigger observation_refresh_public_trends
after insert or update or delete on public.observation
for each row execute function public.refresh_public_trends_after_observation();

revoke execute on function public.refresh_public_trends(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.refresh_public_trends(uuid, integer)
  to service_role;
revoke execute on function public.provision_family_person(uuid, text, uuid, text, uuid)
  from public, anon, authenticated;
grant execute on function public.provision_family_person(uuid, text, uuid, text, uuid)
  to service_role;
revoke execute on function public.validate_observation_conversation_ownership()
  from public, anon, authenticated;
revoke execute on function public.refresh_public_trends_after_observation()
  from public, anon, authenticated;

comment on table public.family is
  'Tenant boundary used to isolate people, observations, and family-visible trends';
comment on table public.person is
  'A person within one family; optionally linked to the legacy elderly_user profile';
comment on table public.observation is
  'Structured conversation observation. Transcript text and raw audio are not stored here';
comment on table public.public_trends is
  'Family-level aggregate counts derived from observations; contains no transcript text';
comment on column public.public_trends.direction is
  'Direction of observation frequency, not a medical or wellbeing diagnosis';

commit;
