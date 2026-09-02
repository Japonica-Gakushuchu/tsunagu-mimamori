begin;

-- Depends on 20260902100000_add_family_account_care_target.sql, which adds
-- family_account.person_id and resolve_family_home_target(auth_user_id).
alter table public.family_conversation_context
  add column if not exists person_id uuid;

-- Prefer the creator's explicit target mapping. For legacy rows created before
-- person scoping, backfill only when every mapped account in the family points
-- to one unambiguous person. Ambiguous rows remain quarantined and are not read.
update public.family_conversation_context context
set person_id = account.person_id
from public.family_account account
where context.person_id is null
  and context.created_by_auth_user_id = account.auth_user_id
  and context.family_id = account.family_id
  and account.person_id is not null;

with single_family_target as (
  select
    account.family_id,
    min(account.person_id::text)::uuid as person_id
  from public.family_account account
  where account.person_id is not null
  group by account.family_id
  having count(distinct account.person_id) = 1
)
update public.family_conversation_context context
set person_id = target.person_id
from single_family_target target
where context.person_id is null
  and context.family_id = target.family_id;

alter table public.family_conversation_context
  add constraint family_conversation_context_person_family_fkey
  foreign key (person_id, family_id)
  references public.person(id, family_id)
  on delete cascade
  not valid;

create unique index family_conversation_context_family_person_id_key
  on public.family_conversation_context (family_id, person_id, id);

create index family_conversation_context_person_voice_selection_idx
  on public.family_conversation_context (
    family_id,
    person_id,
    last_discussed_at asc nulls first,
    created_at desc
  )
  where status = 'active';

alter table public.family_context_interactions
  add constraint family_context_interactions_subject_context_fkey
  foreign key (family_id, person_id, context_id)
  references public.family_conversation_context(family_id, person_id, id)
  on delete cascade
  not valid;

create or replace function public.list_active_family_conversation_context(
  target_auth_user_id uuid
)
returns table (
  id uuid,
  content text,
  status text,
  usage_mode text,
  expires_at timestamptz,
  last_discussed_at timestamptz,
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
  resolved_person_id uuid;
begin
  select target.family_id, target.person_id
  into resolved_family_id, resolved_person_id
  from public.resolve_family_home_target(target_auth_user_id) target;

  if resolved_family_id is null or resolved_person_id is null then
    raise exception using errcode = 'P0001', message = 'family_account_not_found';
  end if;

  return query
  select
    context.id,
    context.content,
    context.status,
    context.usage_mode,
    context.expires_at,
    context.last_discussed_at,
    context.created_at,
    context.updated_at,
    latest_interaction.summary,
    latest_interaction.conversation_at
  from public.family_conversation_context context
  left join lateral (
    select interaction.summary, interaction.conversation_at
    from public.family_context_interactions interaction
    where interaction.family_id = resolved_family_id
      and interaction.person_id = resolved_person_id
      and interaction.context_id = context.id
      and interaction.discussed
      and interaction.user_response_observed
      and interaction.family_shareable
    order by interaction.conversation_at desc, interaction.created_at desc
    limit 1
  ) latest_interaction on true
  where context.family_id = resolved_family_id
    and context.person_id = resolved_person_id
    and context.status = 'active'
    and (context.expires_at is null or context.expires_at > now())
  order by context.created_at desc
  limit 5;
end;
$$;

create or replace function public.list_recent_family_conversation_context_responses(
  target_auth_user_id uuid
)
returns table (
  id uuid,
  content text,
  status text,
  archived_at timestamptz,
  latest_response_summary text,
  latest_response_conversation_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_family_id uuid;
  resolved_person_id uuid;
begin
  select target.family_id, target.person_id
  into resolved_family_id, resolved_person_id
  from public.resolve_family_home_target(target_auth_user_id) target;

  if resolved_family_id is null or resolved_person_id is null then
    raise exception using errcode = 'P0001', message = 'family_account_not_found';
  end if;

  return query
  select
    context.id,
    context.content,
    context.status,
    coalesce(context.archived_at, latest_interaction.conversation_at),
    latest_interaction.summary,
    latest_interaction.conversation_at
  from public.family_conversation_context context
  join lateral (
    select interaction.summary, interaction.conversation_at
    from public.family_context_interactions interaction
    where interaction.family_id = resolved_family_id
      and interaction.person_id = resolved_person_id
      and interaction.context_id = context.id
      and interaction.discussed
      and interaction.user_response_observed
      and interaction.family_shareable
    order by interaction.conversation_at desc, interaction.created_at desc
    limit 1
  ) latest_interaction on true
  where context.family_id = resolved_family_id
    and context.person_id = resolved_person_id
    and context.status = 'archived'
  order by latest_interaction.conversation_at desc
  limit 5;
end;
$$;

create or replace function public.create_family_conversation_context(
  target_auth_user_id uuid,
  target_content text,
  target_usage_mode text,
  target_expires_at timestamptz
)
returns table (
  id uuid,
  content text,
  status text,
  usage_mode text,
  expires_at timestamptz,
  last_discussed_at timestamptz,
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
  resolved_person_id uuid;
  created_context_id uuid;
begin
  if char_length(btrim(coalesce(target_content, ''))) not between 1 and 160
    or target_usage_mode is null
    or target_usage_mode not in ('one_time', 'ongoing')
  then
    raise exception using
      errcode = 'P0001',
      message = 'invalid_family_conversation_context';
  end if;

  select target.family_id, target.person_id
  into resolved_family_id, resolved_person_id
  from public.resolve_family_home_target(target_auth_user_id) target;

  if resolved_family_id is null or resolved_person_id is null then
    raise exception using errcode = 'P0001', message = 'family_account_not_found';
  end if;

  perform 1
  from public.family_account account
  where account.auth_user_id = target_auth_user_id
  for update;

  if (
    select count(*)
    from public.family_conversation_context context
    where context.family_id = resolved_family_id
      and context.person_id = resolved_person_id
      and context.status = 'active'
      and (context.expires_at is null or context.expires_at > now())
  ) >= 5 then
    raise exception using errcode = 'P0001', message = 'active_context_limit_reached';
  end if;

  insert into public.family_conversation_context (
    family_id,
    person_id,
    content,
    status,
    usage_mode,
    expires_at,
    created_by_auth_user_id
  ) values (
    resolved_family_id,
    resolved_person_id,
    btrim(target_content),
    'active',
    target_usage_mode,
    target_expires_at,
    target_auth_user_id
  )
  returning family_conversation_context.id into created_context_id;

  return query
  select
    context.id,
    context.content,
    context.status,
    context.usage_mode,
    context.expires_at,
    context.last_discussed_at,
    context.created_at,
    context.updated_at,
    null::text,
    null::timestamptz
  from public.family_conversation_context context
  where context.id = created_context_id;
end;
$$;

create or replace function public.archive_family_conversation_context(
  target_auth_user_id uuid,
  target_context_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_family_id uuid;
  resolved_person_id uuid;
  affected_rows integer;
begin
  select target.family_id, target.person_id
  into resolved_family_id, resolved_person_id
  from public.resolve_family_home_target(target_auth_user_id) target;

  if resolved_family_id is null or resolved_person_id is null then
    raise exception using errcode = 'P0001', message = 'family_account_not_found';
  end if;

  update public.family_conversation_context context
  set
    status = 'archived',
    archived_at = coalesce(context.archived_at, now()),
    updated_at = now()
  where context.id = target_context_id
    and context.family_id = resolved_family_id
    and context.person_id = resolved_person_id
    and context.status = 'active';

  get diagnostics affected_rows = row_count;
  if affected_rows = 1 then return true; end if;

  return exists (
    select 1
    from public.family_conversation_context context
    where context.id = target_context_id
      and context.family_id = resolved_family_id
      and context.person_id = resolved_person_id
      and context.status = 'archived'
  );
end;
$$;

create or replace function public.list_active_family_conversation_context_for_subject(
  target_family_id uuid,
  target_person_id uuid
)
returns table (
  id uuid,
  content text,
  status text,
  usage_mode text,
  expires_at timestamptz,
  last_discussed_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.person
    where person.id = target_person_id
      and person.family_id = target_family_id
  ) then
    raise exception using errcode = 'P0001', message = 'family_person_not_found';
  end if;

  return query
  select
    context.id,
    context.content,
    context.status,
    context.usage_mode,
    context.expires_at,
    context.last_discussed_at
  from public.family_conversation_context context
  where context.family_id = target_family_id
    and context.person_id = target_person_id
    and context.status = 'active'
    and (context.expires_at is null or context.expires_at > now())
  order by context.last_discussed_at asc nulls first, context.created_at desc
  limit 5;
end;
$$;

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

  if not exists (
    select 1
    from public.family_conversation_context context
    where context.id = new.context_id
      and context.family_id = new.family_id
      and context.person_id = new.person_id
      and (
        (
          context.status = 'active'
          and (context.expires_at is null or context.expires_at > now())
        )
        or exists (
          select 1
          from public.family_context_interactions existing
          where existing.conversation_id = new.conversation_id
            and existing.context_id = new.context_id
            and existing.family_id = new.family_id
            and existing.person_id = new.person_id
        )
      )
  ) then
    raise exception using errcode = 'P0001', message = 'family_context_not_owned';
  end if;

  return new;
end;
$$;

revoke execute on function public.list_active_family_conversation_context(uuid)
  from public, anon, authenticated;
revoke execute on function public.list_recent_family_conversation_context_responses(uuid)
  from public, anon, authenticated;
revoke execute on function public.create_family_conversation_context(
  uuid, text, text, timestamptz
) from public, anon, authenticated;
revoke execute on function public.archive_family_conversation_context(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.list_active_family_conversation_context_for_subject(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.validate_family_context_interaction_ownership()
  from public, anon, authenticated;

grant execute on function public.list_active_family_conversation_context(uuid)
  to service_role;
grant execute on function public.list_recent_family_conversation_context_responses(uuid)
  to service_role;
grant execute on function public.create_family_conversation_context(
  uuid, text, text, timestamptz
) to service_role;
grant execute on function public.archive_family_conversation_context(uuid, uuid)
  to service_role;
grant execute on function public.list_active_family_conversation_context_for_subject(uuid, uuid)
  to service_role;

comment on column public.family_conversation_context.person_id is
  'Explicit monitored person target. NULL legacy rows are quarantined from reads until assigned.';
comment on function public.list_recent_family_conversation_context_responses(uuid) is
  'Returns recent family-visible responses for one-time topics after soft archive';

commit;
