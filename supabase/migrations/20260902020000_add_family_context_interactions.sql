begin;

create unique index if not exists family_conversation_context_family_id_id_key
  on public.family_conversation_context (family_id, id);

create table public.family_context_interactions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family(id) on delete cascade,
  person_id uuid not null,
  context_id uuid not null,
  conversation_id uuid not null references public.conversation(id) on delete cascade,
  discussed boolean not null check (discussed),
  user_response_observed boolean not null check (user_response_observed),
  family_shareable boolean not null check (family_shareable),
  summary text not null check (char_length(btrim(summary)) between 1 and 100),
  conversation_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (conversation_id, context_id),
  foreign key (person_id, family_id)
    references public.person(id, family_id)
    on delete cascade,
  foreign key (family_id, context_id)
    references public.family_conversation_context(family_id, id)
    on delete cascade
);

create index family_context_interactions_family_time_idx
  on public.family_context_interactions (family_id, conversation_at desc);
create index family_context_interactions_context_time_idx
  on public.family_context_interactions (context_id, conversation_at desc);

alter table public.family_context_interactions enable row level security;

create or replace function public.validate_family_context_interaction_ownership()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.conversation
    join public.person
      on person.elderly_user_id = conversation.elderly_user_id
    where conversation.id = new.conversation_id
      and person.id = new.person_id
      and person.family_id = new.family_id
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'family_context_conversation_not_owned';
  end if;

  return new;
end;
$$;

create trigger family_context_interaction_validate_ownership
before insert or update of conversation_id, family_id, person_id, context_id
on public.family_context_interactions
for each row execute function public.validate_family_context_interaction_ownership();

create or replace function public.ingest_family_context_interactions(
  target_family_id uuid,
  target_person_id uuid,
  target_conversation_id uuid,
  target_conversation_at timestamptz,
  target_interactions jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  interaction jsonb;
  interaction_context_id uuid;
  interaction_summary text;
  stored_count integer := 0;
begin
  if target_conversation_at is null
    or jsonb_typeof(target_interactions) <> 'array'
    or jsonb_array_length(target_interactions) > 5
  then
    raise exception using
      errcode = 'P0001',
      message = 'invalid_family_context_interactions';
  end if;

  if not exists (
    select 1
    from public.conversation
    join public.person
      on person.elderly_user_id = conversation.elderly_user_id
    where conversation.id = target_conversation_id
      and person.id = target_person_id
      and person.family_id = target_family_id
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'family_context_conversation_not_owned';
  end if;

  for interaction in select value from jsonb_array_elements(target_interactions)
  loop
    if jsonb_typeof(interaction) <> 'object'
      or exists (
        select 1
        from jsonb_object_keys(interaction) as interaction_key
        where interaction_key not in (
          'context_id',
          'discussed',
          'user_response_observed',
          'family_shareable',
          'summary'
        )
      )
      or jsonb_typeof(interaction -> 'discussed') <> 'boolean'
      or jsonb_typeof(interaction -> 'user_response_observed') <> 'boolean'
      or jsonb_typeof(interaction -> 'family_shareable') <> 'boolean'
      or (interaction ->> 'discussed')::boolean is not true
      or (interaction ->> 'user_response_observed')::boolean is not true
      or (interaction ->> 'family_shareable')::boolean is not true
    then
      raise exception using
        errcode = 'P0001',
        message = 'invalid_family_context_interactions';
    end if;

    begin
      interaction_context_id := (interaction ->> 'context_id')::uuid;
    exception when invalid_text_representation then
      raise exception using
        errcode = 'P0001',
        message = 'invalid_family_context_interactions';
    end;
    interaction_summary := btrim(interaction ->> 'summary');

    if interaction_summary is null
      or char_length(interaction_summary) not between 1 and 100
    then
      raise exception using
        errcode = 'P0001',
        message = 'invalid_family_context_interactions';
    end if;
    if not exists (
      select 1
      from public.family_conversation_context
      where family_conversation_context.id = interaction_context_id
        and family_conversation_context.family_id = target_family_id
    ) then
      raise exception using
        errcode = 'P0001',
        message = 'family_context_not_owned';
    end if;

    insert into public.family_context_interactions (
      family_id,
      person_id,
      context_id,
      conversation_id,
      discussed,
      user_response_observed,
      family_shareable,
      summary,
      conversation_at
    ) values (
      target_family_id,
      target_person_id,
      interaction_context_id,
      target_conversation_id,
      true,
      true,
      true,
      interaction_summary,
      target_conversation_at
    )
    on conflict (conversation_id, context_id) do update set
      family_id = excluded.family_id,
      person_id = excluded.person_id,
      discussed = excluded.discussed,
      user_response_observed = excluded.user_response_observed,
      family_shareable = excluded.family_shareable,
      summary = excluded.summary,
      conversation_at = excluded.conversation_at,
      updated_at = now();

    stored_count := stored_count + 1;
  end loop;

  return stored_count;
end;
$$;

drop function public.list_active_family_conversation_context(uuid);

create function public.list_active_family_conversation_context(
  target_auth_user_id uuid
)
returns table (
  id uuid,
  content text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  latest_response_summary text,
  latest_response_conversation_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_family_id uuid;
begin
  resolved_family_id := public.resolve_family_account(target_auth_user_id);

  return query
  select
    family_context.id,
    family_context.content,
    family_context.status,
    family_context.created_at,
    family_context.updated_at,
    latest_interaction.summary,
    latest_interaction.conversation_at
  from public.family_conversation_context family_context
  left join lateral (
    select interaction.summary, interaction.conversation_at
    from public.family_context_interactions interaction
    where interaction.family_id = resolved_family_id
      and interaction.context_id = family_context.id
      and interaction.discussed
      and interaction.user_response_observed
      and interaction.family_shareable
    order by interaction.conversation_at desc, interaction.created_at desc
    limit 1
  ) latest_interaction on true
  where family_context.family_id = resolved_family_id
    and family_context.status = 'active'
  order by family_context.created_at desc
  limit 5;
end;
$$;

revoke all on table public.family_context_interactions
  from public, anon, authenticated;
revoke execute on function public.validate_family_context_interaction_ownership()
  from public, anon, authenticated;
revoke execute on function public.ingest_family_context_interactions(
  uuid, uuid, uuid, timestamptz, jsonb
) from public, anon, authenticated;
revoke execute on function public.list_active_family_conversation_context(uuid)
  from public, anon, authenticated;

grant execute on function public.ingest_family_context_interactions(
  uuid, uuid, uuid, timestamptz, jsonb
) to service_role;
grant execute on function public.list_active_family_conversation_context(uuid)
  to service_role;

comment on table public.family_context_interactions is
  'Private, family-scoped summaries of observed responses to call-start Family Context; never copied to public_trends';
comment on column public.family_context_interactions.summary is
  'Short family-facing summary only; never Transcript or evidence text';

commit;
