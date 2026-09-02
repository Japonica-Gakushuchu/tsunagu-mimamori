begin;

alter table public.person
  add column mimoria_contact_preference text not null default 'active'
    check (mimoria_contact_preference in ('active', 'paused_by_user'));

create table public.senior_engagement_call_metrics (
  conversation_id uuid primary key,
  family_id uuid not null references public.family(id) on delete cascade,
  person_id uuid not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  user_turn_count integer check (user_turn_count is null or user_turn_count >= 0),
  ai_turn_count integer check (ai_turn_count is null or ai_turn_count >= 0),
  explicit_goodbye_observed boolean not null default false,
  ended_after_explicit_goodbye boolean not null default false,
  abrupt_ending boolean not null default false,
  repeat_request_count integer check (repeat_request_count is null or repeat_request_count >= 0),
  interruption_overlap_count integer check (interruption_overlap_count is null or interruption_overlap_count >= 0),
  family_context_available_count integer check (
    family_context_available_count is null
    or family_context_available_count between 0 and 5
  ),
  call_sequence_number integer not null check (call_sequence_number > 0),
  initiated_by text not null check (initiated_by in ('mimoria', 'user')),
  intro_policy_version text not null check (char_length(intro_policy_version) between 1 and 64),
  conversation_policy_version text not null check (char_length(conversation_policy_version) between 1 and 64),
  asked_who_are_you boolean not null default false,
  asked_if_ai boolean not null default false,
  ai_identity_confusion boolean not null default false,
  ai_rejection boolean not null default false,
  explicit_positive boolean not null default false,
  explicit_negative boolean not null default false,
  wants_to_talk_again boolean not null default false,
  wants_longer_conversation boolean not null default false,
  conversation_burden boolean not null default false,
  requested_stop_contact boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (person_id, call_sequence_number),
  foreign key (person_id, family_id)
    references public.person(id, family_id)
    on delete cascade,
  check (ended_at is null or ended_at >= started_at),
  check (not ended_after_explicit_goodbye or explicit_goodbye_observed)
);

create index senior_engagement_family_person_time_idx
  on public.senior_engagement_call_metrics (family_id, person_id, started_at desc);

alter table public.senior_engagement_call_metrics enable row level security;

create function public.reserve_senior_engagement_call(
  target_conversation_id uuid,
  target_family_id uuid,
  target_person_id uuid,
  target_initiated_by text,
  target_started_at timestamptz,
  target_intro_policy_version text,
  target_conversation_policy_version text
)
returns table (
  accepted boolean,
  call_sequence_number integer,
  contact_preference text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_preference text;
  resolved_sequence integer;
begin
  if target_conversation_id is null
    or target_started_at is null
    or target_initiated_by not in ('mimoria', 'user')
    or char_length(btrim(coalesce(target_intro_policy_version, ''))) not between 1 and 64
    or char_length(btrim(coalesce(target_conversation_policy_version, ''))) not between 1 and 64
  then
    raise exception using errcode = 'P0001', message = 'invalid_senior_engagement_call';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_person_id::text, 0));

  select person.mimoria_contact_preference
  into resolved_preference
  from public.person
  where person.id = target_person_id
    and person.family_id = target_family_id;

  if resolved_preference is null then
    raise exception using errcode = 'P0001', message = 'family_person_not_found';
  end if;

  if exists (
    select 1
    from public.senior_engagement_call_metrics metrics
    where metrics.conversation_id = target_conversation_id
      and (metrics.family_id <> target_family_id or metrics.person_id <> target_person_id)
  ) then
    raise exception using errcode = 'P0001', message = 'senior_engagement_conversation_not_owned';
  end if;

  select metrics.call_sequence_number
  into resolved_sequence
  from public.senior_engagement_call_metrics metrics
  where metrics.conversation_id = target_conversation_id
    and metrics.family_id = target_family_id
    and metrics.person_id = target_person_id;

  if resolved_sequence is not null then
    return query select true, resolved_sequence, resolved_preference;
    return;
  end if;

  select coalesce(max(metrics.call_sequence_number), 0) + 1
  into resolved_sequence
  from public.senior_engagement_call_metrics metrics
  where metrics.person_id = target_person_id;

  if target_initiated_by = 'mimoria' and resolved_preference = 'paused_by_user' then
    return query select false, resolved_sequence, resolved_preference;
    return;
  end if;

  insert into public.senior_engagement_call_metrics (
    conversation_id,
    family_id,
    person_id,
    started_at,
    call_sequence_number,
    initiated_by,
    intro_policy_version,
    conversation_policy_version
  ) values (
    target_conversation_id,
    target_family_id,
    target_person_id,
    target_started_at,
    resolved_sequence,
    target_initiated_by,
    btrim(target_intro_policy_version),
    btrim(target_conversation_policy_version)
  );

  return query select true, resolved_sequence, resolved_preference;
end;
$$;

create function public.ingest_senior_engagement_call_metrics(
  target_conversation_id uuid,
  target_family_id uuid,
  target_person_id uuid,
  target_started_at timestamptz,
  target_ended_at timestamptz,
  target_duration_seconds integer,
  target_user_turn_count integer,
  target_ai_turn_count integer,
  target_explicit_goodbye_observed boolean,
  target_ended_after_explicit_goodbye boolean,
  target_abrupt_ending boolean,
  target_repeat_request_count integer,
  target_interruption_overlap_count integer,
  target_family_context_available_count integer,
  target_call_sequence_number integer,
  target_initiated_by text,
  target_intro_policy_version text,
  target_conversation_policy_version text,
  target_asked_who_are_you boolean,
  target_asked_if_ai boolean,
  target_ai_identity_confusion boolean,
  target_ai_rejection boolean,
  target_explicit_positive boolean,
  target_explicit_negative boolean,
  target_wants_to_talk_again boolean,
  target_wants_longer_conversation boolean,
  target_conversation_burden boolean,
  target_requested_stop_contact boolean
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_sequence integer;
begin
  if target_ended_at is null
    or target_started_at is null
    or target_duration_seconds is null
    or target_user_turn_count is null
    or target_ai_turn_count is null
    or target_repeat_request_count is null
    or target_interruption_overlap_count is null
    or target_family_context_available_count is null
    or target_call_sequence_number is null
    or target_initiated_by is null
    or target_ended_at < target_started_at
    or target_duration_seconds <> floor(extract(epoch from target_ended_at - target_started_at))::integer
    or target_duration_seconds < 0
    or target_user_turn_count < 0
    or target_ai_turn_count < 0
    or target_repeat_request_count < 0
    or target_interruption_overlap_count < 0
    or target_family_context_available_count not between 0 and 5
    or target_call_sequence_number < 1
    or target_initiated_by not in ('mimoria', 'user')
    or char_length(btrim(coalesce(target_intro_policy_version, ''))) not between 1 and 64
    or char_length(btrim(coalesce(target_conversation_policy_version, ''))) not between 1 and 64
    or target_explicit_goodbye_observed is null
    or target_ended_after_explicit_goodbye is null
    or target_abrupt_ending is null
    or target_asked_who_are_you is null
    or target_asked_if_ai is null
    or target_ai_identity_confusion is null
    or target_ai_rejection is null
    or target_explicit_positive is null
    or target_explicit_negative is null
    or target_wants_to_talk_again is null
    or target_wants_longer_conversation is null
    or target_conversation_burden is null
    or target_requested_stop_contact is null
    or (target_ended_after_explicit_goodbye and not target_explicit_goodbye_observed)
  then
    raise exception using errcode = 'P0001', message = 'invalid_senior_engagement_metrics';
  end if;

  if not exists (
    select 1 from public.person
    where person.id = target_person_id
      and person.family_id = target_family_id
  ) then
    raise exception using errcode = 'P0001', message = 'family_person_not_found';
  end if;

  if exists (
    select 1
    from public.senior_engagement_call_metrics metrics
    where metrics.conversation_id = target_conversation_id
      and (metrics.family_id <> target_family_id or metrics.person_id <> target_person_id)
  ) then
    raise exception using errcode = 'P0001', message = 'senior_engagement_conversation_not_owned';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_person_id::text, 0));

  select metrics.call_sequence_number
  into resolved_sequence
  from public.senior_engagement_call_metrics metrics
  where metrics.conversation_id = target_conversation_id
    and metrics.family_id = target_family_id
    and metrics.person_id = target_person_id;

  if resolved_sequence is null then
    select coalesce(max(metrics.call_sequence_number), 0) + 1
    into resolved_sequence
    from public.senior_engagement_call_metrics metrics
    where metrics.person_id = target_person_id;
  end if;

  insert into public.senior_engagement_call_metrics (
    conversation_id, family_id, person_id, started_at, ended_at,
    duration_seconds, user_turn_count, ai_turn_count,
    explicit_goodbye_observed, ended_after_explicit_goodbye, abrupt_ending,
    repeat_request_count, interruption_overlap_count,
    family_context_available_count, call_sequence_number, initiated_by,
    intro_policy_version, conversation_policy_version,
    asked_who_are_you, asked_if_ai, ai_identity_confusion, ai_rejection,
    explicit_positive, explicit_negative, wants_to_talk_again,
    wants_longer_conversation, conversation_burden, requested_stop_contact
  ) values (
    target_conversation_id, target_family_id, target_person_id,
    target_started_at, target_ended_at, target_duration_seconds,
    target_user_turn_count, target_ai_turn_count,
    target_explicit_goodbye_observed, target_ended_after_explicit_goodbye,
    target_abrupt_ending, target_repeat_request_count,
    target_interruption_overlap_count, target_family_context_available_count,
    resolved_sequence, target_initiated_by, btrim(target_intro_policy_version),
    btrim(target_conversation_policy_version), target_asked_who_are_you,
    target_asked_if_ai, target_ai_identity_confusion, target_ai_rejection,
    target_explicit_positive, target_explicit_negative,
    target_wants_to_talk_again, target_wants_longer_conversation,
    target_conversation_burden, target_requested_stop_contact
  )
  on conflict (conversation_id) do update set
    started_at = excluded.started_at,
    ended_at = excluded.ended_at,
    duration_seconds = excluded.duration_seconds,
    user_turn_count = excluded.user_turn_count,
    ai_turn_count = excluded.ai_turn_count,
    explicit_goodbye_observed = excluded.explicit_goodbye_observed,
    ended_after_explicit_goodbye = excluded.ended_after_explicit_goodbye,
    abrupt_ending = excluded.abrupt_ending,
    repeat_request_count = excluded.repeat_request_count,
    interruption_overlap_count = excluded.interruption_overlap_count,
    family_context_available_count = excluded.family_context_available_count,
    initiated_by = excluded.initiated_by,
    intro_policy_version = excluded.intro_policy_version,
    conversation_policy_version = excluded.conversation_policy_version,
    asked_who_are_you = excluded.asked_who_are_you,
    asked_if_ai = excluded.asked_if_ai,
    ai_identity_confusion = excluded.ai_identity_confusion,
    ai_rejection = excluded.ai_rejection,
    explicit_positive = excluded.explicit_positive,
    explicit_negative = excluded.explicit_negative,
    wants_to_talk_again = excluded.wants_to_talk_again,
    wants_longer_conversation = excluded.wants_longer_conversation,
    conversation_burden = excluded.conversation_burden,
    requested_stop_contact = excluded.requested_stop_contact,
    updated_at = now();

  if target_requested_stop_contact then
    update public.person
    set mimoria_contact_preference = 'paused_by_user', updated_at = now()
    where person.id = target_person_id
      and person.family_id = target_family_id;
  end if;

  return resolved_sequence;
end;
$$;

create function public.get_mimoria_poc_validation(
  target_auth_user_id uuid,
  target_person_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_family_id uuid;
  resolved_person_id uuid;
  resolved_preference text;
  result jsonb;
begin
  resolved_family_id := public.resolve_family_account(target_auth_user_id);

  if target_person_id is null then
    select person.id, person.mimoria_contact_preference
    into resolved_person_id, resolved_preference
    from public.person
    where person.family_id = resolved_family_id
      and person.elderly_user_id is not null
    order by person.created_at
    limit 1;
  else
    select person.id, person.mimoria_contact_preference
    into resolved_person_id, resolved_preference
    from public.person
    where person.id = target_person_id
      and person.family_id = resolved_family_id;
  end if;

  if resolved_person_id is null then
    raise exception using errcode = 'P0001', message = 'family_person_not_found';
  end if;

  select jsonb_build_object(
    'person_id', resolved_person_id,
    'contact_preference', resolved_preference,
    'total_calls', count(*) filter (where metrics.ended_at is not null),
    'first_call_at', min(metrics.started_at) filter (where metrics.ended_at is not null),
    'latest_call_at', max(metrics.started_at) filter (where metrics.ended_at is not null),
    'calls_last_7d', count(*) filter (
      where metrics.ended_at is not null and metrics.started_at >= now() - interval '7 days'
    ),
    'calls_last_30d', count(*) filter (
      where metrics.ended_at is not null and metrics.started_at >= now() - interval '30 days'
    ),
    'total_duration_seconds', coalesce(sum(metrics.duration_seconds), 0),
    'average_duration_seconds', coalesce(round(avg(metrics.duration_seconds)), 0),
    'user_initiated_calls', count(*) filter (
      where metrics.ended_at is not null and metrics.initiated_by = 'user'
    ),
    'explicit_positive_calls', count(*) filter (
      where metrics.ended_at is not null and metrics.explicit_positive
    ),
    'wants_to_talk_again_calls', count(*) filter (
      where metrics.ended_at is not null and metrics.wants_to_talk_again
    ),
    'ai_rejection_calls', count(*) filter (
      where metrics.ended_at is not null and metrics.ai_rejection
    ),
    'asked_if_ai_calls', count(*) filter (
      where metrics.ended_at is not null and metrics.asked_if_ai
    ),
    'requested_stop_contact_calls', count(*) filter (
      where metrics.ended_at is not null and metrics.requested_stop_contact
    )
  )
  into result
  from public.senior_engagement_call_metrics metrics
  where metrics.family_id = resolved_family_id
    and metrics.person_id = resolved_person_id;

  return result || jsonb_build_object(
    'calls', coalesce((
      select jsonb_agg(to_jsonb(call_row) order by call_row.started_at desc)
      from (
        select
          metrics.conversation_id,
          metrics.started_at,
          metrics.duration_seconds,
          metrics.user_turn_count,
          metrics.ai_turn_count,
          metrics.call_sequence_number,
          metrics.initiated_by,
          metrics.explicit_positive,
          metrics.wants_to_talk_again,
          metrics.ai_rejection,
          metrics.asked_if_ai,
          metrics.requested_stop_contact
        from public.senior_engagement_call_metrics metrics
        where metrics.family_id = resolved_family_id
          and metrics.person_id = resolved_person_id
          and metrics.ended_at is not null
        order by metrics.started_at desc
        limit 50
      ) call_row
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on table public.senior_engagement_call_metrics
  from public, anon, authenticated;
revoke execute on function public.reserve_senior_engagement_call(
  uuid, uuid, uuid, text, timestamptz, text, text
) from public, anon, authenticated;
revoke execute on function public.ingest_senior_engagement_call_metrics(
  uuid, uuid, uuid, timestamptz, timestamptz, integer, integer, integer,
  boolean, boolean, boolean, integer, integer, integer, integer, text, text,
  text, boolean, boolean, boolean, boolean, boolean, boolean, boolean,
  boolean, boolean, boolean
) from public, anon, authenticated;
revoke execute on function public.get_mimoria_poc_validation(uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.reserve_senior_engagement_call(
  uuid, uuid, uuid, text, timestamptz, text, text
) to service_role;
grant execute on function public.ingest_senior_engagement_call_metrics(
  uuid, uuid, uuid, timestamptz, timestamptz, integer, integer, integer,
  boolean, boolean, boolean, integer, integer, integer, integer, text, text,
  text, boolean, boolean, boolean, boolean, boolean, boolean, boolean,
  boolean, boolean, boolean
) to service_role;
grant execute on function public.get_mimoria_poc_validation(uuid, uuid)
  to service_role;

comment on table public.senior_engagement_call_metrics is
  'Private person-level MIMORIA PoC metrics and conservative boolean signals; never stores transcript or evidence and never feeds public_trends';
comment on column public.person.mimoria_contact_preference is
  'Future automated outbound eligibility. paused_by_user is set only by an explicit service-level opt-out signal';

commit;
