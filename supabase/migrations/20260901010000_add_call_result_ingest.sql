begin;

alter table public.daily_state
  add column if not exists activity_status text not null default '',
  add column if not exists physical_condition_status text not null default '';

create unique index if not exists daily_state_conversation_id_key
  on public.daily_state (conversation_id);

create or replace function public.ingest_call_result(
  target_conversation_id uuid,
  target_family_id uuid,
  target_person_id uuid,
  target_started_at timestamptz,
  target_ended_at timestamptz,
  target_summary text,
  target_overall_status text,
  target_meal_status text,
  target_sleep_status text,
  target_outing_status text,
  target_mood_status text,
  target_activity_status text,
  target_physical_condition_status text,
  target_ai_insight text,
  target_family_summary text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_elderly_user_id uuid;
begin
  if target_ended_at < target_started_at then
    raise exception 'call end must not precede call start';
  end if;
  if target_overall_status not in ('normal', 'attention', 'review') then
    raise exception 'invalid overall status';
  end if;
  if length(btrim(target_summary)) not between 1 and 2000
    or length(btrim(target_ai_insight)) not between 1 and 2000
    or length(btrim(target_family_summary)) not between 1 and 2000
  then
    raise exception 'call result summaries are invalid';
  end if;

  select person.elderly_user_id
  into target_elderly_user_id
  from public.person
  where person.id = target_person_id
    and person.family_id = target_family_id;

  if target_elderly_user_id is null then
    raise exception 'person is not linked to an elderly user in the supplied family';
  end if;

  if exists (
    select 1
    from public.conversation
    where conversation.id = target_conversation_id
      and conversation.elderly_user_id <> target_elderly_user_id
  ) then
    raise exception 'conversation belongs to another person';
  end if;

  insert into public.conversation (
    id,
    elderly_user_id,
    started_at,
    ended_at,
    summary
  ) values (
    target_conversation_id,
    target_elderly_user_id,
    target_started_at,
    target_ended_at,
    btrim(target_summary)
  )
  on conflict (id) do update set
    started_at = excluded.started_at,
    ended_at = excluded.ended_at,
    summary = excluded.summary;

  insert into public.daily_state (
    id,
    elderly_user_id,
    conversation_id,
    observed_at,
    overall_status,
    meal_status,
    sleep_status,
    outing_status,
    mood_status,
    activity_status,
    physical_condition_status,
    ai_insight,
    family_summary
  ) values (
    target_conversation_id,
    target_elderly_user_id,
    target_conversation_id,
    target_ended_at,
    target_overall_status,
    btrim(target_meal_status),
    btrim(target_sleep_status),
    btrim(target_outing_status),
    btrim(target_mood_status),
    btrim(target_activity_status),
    btrim(target_physical_condition_status),
    btrim(target_ai_insight),
    btrim(target_family_summary)
  )
  on conflict (conversation_id) do update set
    observed_at = excluded.observed_at,
    overall_status = excluded.overall_status,
    meal_status = excluded.meal_status,
    sleep_status = excluded.sleep_status,
    outing_status = excluded.outing_status,
    mood_status = excluded.mood_status,
    activity_status = excluded.activity_status,
    physical_condition_status = excluded.physical_condition_status,
    ai_insight = excluded.ai_insight,
    family_summary = excluded.family_summary;
end;
$$;

revoke execute on function public.ingest_call_result(
  uuid, uuid, uuid, timestamptz, timestamptz, text, text,
  text, text, text, text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.ingest_call_result(
  uuid, uuid, uuid, timestamptz, timestamptz, text, text,
  text, text, text, text, text, text, text, text
) to service_role;

comment on function public.ingest_call_result(
  uuid, uuid, uuid, timestamptz, timestamptz, text, text,
  text, text, text, text, text, text, text, text
) is 'Atomically stores one family-shareable call result after verifying family and person ownership';

commit;
