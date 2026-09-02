begin;

alter table public.family_conversation_context
  add column usage_mode text not null default 'one_time'
    check (usage_mode in ('one_time', 'ongoing')),
  add column expires_at timestamptz,
  add column archived_at timestamptz,
  add column last_discussed_at timestamptz;

alter table public.family_context_interactions
  add column user_declined_topic boolean not null default false;

create index family_conversation_context_voice_selection_idx
  on public.family_conversation_context (
    family_id,
    last_discussed_at asc nulls first,
    created_at desc
  )
  where status = 'active';

drop function public.list_active_family_conversation_context(uuid);

create function public.list_active_family_conversation_context(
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
begin
  resolved_family_id := public.resolve_family_account(target_auth_user_id);

  return query
  select
    family_context.id,
    family_context.content,
    family_context.status,
    family_context.usage_mode,
    family_context.expires_at,
    family_context.last_discussed_at,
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
    and (
      family_context.expires_at is null
      or family_context.expires_at > now()
    )
  order by family_context.created_at desc
  limit 5;
end;
$$;

drop function public.create_family_conversation_context(uuid, text);

create function public.create_family_conversation_context(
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

  select account.family_id
  into resolved_family_id
  from public.family_account account
  where account.auth_user_id = target_auth_user_id
  for update;

  if resolved_family_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'family_account_not_found';
  end if;

  if (
    select count(*)
    from public.family_conversation_context context
    where context.family_id = resolved_family_id
      and context.status = 'active'
      and (context.expires_at is null or context.expires_at > now())
  ) >= 5 then
    raise exception using
      errcode = 'P0001',
      message = 'active_context_limit_reached';
  end if;

  insert into public.family_conversation_context (
    family_id,
    content,
    status,
    usage_mode,
    expires_at,
    created_by_auth_user_id
  ) values (
    resolved_family_id,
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
  affected_rows integer;
begin
  resolved_family_id := public.resolve_family_account(target_auth_user_id);

  update public.family_conversation_context context
  set
    status = 'archived',
    archived_at = coalesce(context.archived_at, now()),
    updated_at = now()
  where context.id = target_context_id
    and context.family_id = resolved_family_id
    and context.status = 'active';

  get diagnostics affected_rows = row_count;
  if affected_rows = 1 then
    return true;
  end if;

  return exists (
    select 1
    from public.family_conversation_context context
    where context.id = target_context_id
      and context.family_id = resolved_family_id
      and context.status = 'archived'
  );
end;
$$;

drop function public.list_active_family_conversation_context_for_subject(uuid, uuid);

create function public.list_active_family_conversation_context_for_subject(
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
    raise exception using
      errcode = 'P0001',
      message = 'family_person_not_found';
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
    and context.status = 'active'
    and (context.expires_at is null or context.expires_at > now())
  order by context.last_discussed_at asc nulls first, context.created_at desc
  limit 5;
end;
$$;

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
  interaction_discussed boolean;
  interaction_user_response_observed boolean;
  interaction_user_declined_topic boolean;
  stored_count integer := 0;
begin
  if target_conversation_at is null
    or target_interactions is null
    or jsonb_typeof(target_interactions) <> 'array'
    or jsonb_array_length(target_interactions) not between 1 and 5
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
          'user_declined_topic',
          'family_shareable',
          'summary'
        )
      )
      or jsonb_typeof(interaction -> 'discussed') <> 'boolean'
      or jsonb_typeof(interaction -> 'user_response_observed') <> 'boolean'
      or (
        interaction ? 'user_declined_topic'
        and jsonb_typeof(interaction -> 'user_declined_topic') <> 'boolean'
      )
      or jsonb_typeof(interaction -> 'family_shareable') <> 'boolean'
    then
      raise exception using
        errcode = 'P0001',
        message = 'invalid_family_context_interactions';
    end if;

    interaction_discussed := (interaction ->> 'discussed')::boolean;
    interaction_user_response_observed :=
      (interaction ->> 'user_response_observed')::boolean;
    interaction_user_declined_topic :=
      coalesce((interaction ->> 'user_declined_topic')::boolean, false);

    if interaction_discussed is not true
      or interaction_user_response_observed is not true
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
      user_declined_topic,
      family_shareable,
      summary,
      conversation_at
    ) values (
      target_family_id,
      target_person_id,
      interaction_context_id,
      target_conversation_id,
      interaction_discussed,
      interaction_user_response_observed,
      interaction_user_declined_topic,
      true,
      interaction_summary,
      target_conversation_at
    )
    on conflict (conversation_id, context_id) do update set
      family_id = excluded.family_id,
      person_id = excluded.person_id,
      discussed = excluded.discussed,
      user_response_observed = excluded.user_response_observed,
      user_declined_topic = excluded.user_declined_topic,
      family_shareable = excluded.family_shareable,
      summary = excluded.summary,
      conversation_at = excluded.conversation_at,
      updated_at = now();

    -- This update runs only after the interaction insert/upsert succeeds. The RPC
    -- transaction rolls both changes back together if any later interaction fails.
    update public.family_conversation_context context
    set
      last_discussed_at = case
        when context.last_discussed_at is null
          or context.last_discussed_at < target_conversation_at
        then target_conversation_at
        else context.last_discussed_at
      end,
      status = case
        when context.usage_mode = 'one_time'
          and interaction_discussed
          and (
            interaction_user_response_observed
            or interaction_user_declined_topic
          )
        then 'archived'
        else context.status
      end,
      archived_at = case
        when context.usage_mode = 'one_time'
          and interaction_discussed
          and (
            interaction_user_response_observed
            or interaction_user_declined_topic
          )
        then coalesce(context.archived_at, now())
        else context.archived_at
      end,
      updated_at = now()
    where context.id = interaction_context_id
      and context.family_id = target_family_id;

    stored_count := stored_count + 1;
  end loop;

  return stored_count;
end;
$$;

revoke execute on function public.list_active_family_conversation_context(uuid)
  from public, anon, authenticated;
revoke execute on function public.create_family_conversation_context(
  uuid, text, text, timestamptz
) from public, anon, authenticated;
revoke execute on function public.archive_family_conversation_context(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.list_active_family_conversation_context_for_subject(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.ingest_family_context_interactions(
  uuid, uuid, uuid, timestamptz, jsonb
) from public, anon, authenticated;

grant execute on function public.list_active_family_conversation_context(uuid)
  to service_role;
grant execute on function public.create_family_conversation_context(
  uuid, text, text, timestamptz
) to service_role;
grant execute on function public.archive_family_conversation_context(uuid, uuid)
  to service_role;
grant execute on function public.list_active_family_conversation_context_for_subject(uuid, uuid)
  to service_role;
grant execute on function public.ingest_family_context_interactions(
  uuid, uuid, uuid, timestamptz, jsonb
) to service_role;

comment on column public.family_conversation_context.usage_mode is
  'one_time contexts end after a stored observed response; ongoing contexts remain active';
comment on column public.family_conversation_context.expires_at is
  'UTC instant after which this private context is excluded from active reads';
comment on column public.family_conversation_context.archived_at is
  'Soft-archive timestamp; rows and interaction history are retained';
comment on column public.family_conversation_context.last_discussed_at is
  'Most recent successfully stored interaction time';

commit;
