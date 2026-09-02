begin;

create or replace function public.read_family_care_settings_for_subject(
  target_family_id uuid,
  target_person_id uuid
)
returns table (
  call_frequency text,
  call_time_window text,
  call_duration_minutes smallint,
  no_answer_action text,
  speaking_speed text,
  personality text,
  voice_gender text,
  general_health_share_level text,
  daily_life_share_level text,
  personal_worries_share_level text,
  family_complaints_share_level text,
  money_share_level text,
  important_safety_share_level text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1
    from public.person person
    where person.id = target_person_id
      and person.family_id = target_family_id
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'family_person_not_found';
  end if;

  insert into public.family_care_settings (person_id, family_id)
  values (target_person_id, target_family_id)
  on conflict (person_id) do nothing;

  return query
  select
    settings.call_frequency,
    settings.call_time_window,
    settings.call_duration_minutes,
    settings.no_answer_action,
    settings.speaking_speed,
    settings.personality,
    settings.voice_gender,
    settings.general_health_share_level,
    settings.daily_life_share_level,
    settings.personal_worries_share_level,
    settings.family_complaints_share_level,
    settings.money_share_level,
    settings.important_safety_share_level
  from public.family_care_settings settings
  where settings.family_id = target_family_id
    and settings.person_id = target_person_id;
end;
$$;

revoke execute on function public.read_family_care_settings_for_subject(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.read_family_care_settings_for_subject(uuid, uuid)
  to service_role;

comment on function public.read_family_care_settings_for_subject(uuid, uuid) is
  'Service-role-only Voice settings lookup with strict family/person ownership validation';

commit;
