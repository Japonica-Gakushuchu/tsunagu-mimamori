begin;

create table public.family_care_settings (
  person_id uuid primary key,
  family_id uuid not null,
  call_frequency text not null default '週3回'
    check (call_frequency in ('毎日', '週5回', '週3回', '週1回')),
  call_time_window text not null default '9:00〜11:00'
    check (call_time_window in ('9:00〜11:00', '13:00〜15:00', '17:00〜19:00')),
  call_duration_minutes smallint not null default 5
    check (call_duration_minutes in (3, 5, 10)),
  no_answer_action text not null default '10分後に再発信'
    check (no_answer_action in ('10分後に再発信', 'その日は再発信しない', '家族へ近況として通知')),
  speaking_speed text not null default 'normal'
    check (speaking_speed in ('slow', 'normal', 'fast')),
  personality text not null default 'good_listener'
    check (personality in ('family_supporter', 'good_listener', 'calm_male', 'friendly_female')),
  voice_gender text not null default 'female'
    check (voice_gender in ('female', 'male')),
  general_health_share_level text not null default 'family_share'
    check (general_health_share_level in ('family_share', 'ai_only', 'confirm_before_share')),
  daily_life_share_level text not null default 'family_share'
    check (daily_life_share_level in ('family_share', 'ai_only', 'confirm_before_share')),
  personal_worries_share_level text not null default 'ai_only'
    check (personal_worries_share_level in ('family_share', 'ai_only', 'confirm_before_share')),
  family_complaints_share_level text not null default 'confirm_before_share'
    check (family_complaints_share_level in ('family_share', 'ai_only', 'confirm_before_share')),
  money_share_level text not null default 'ai_only'
    check (money_share_level in ('family_share', 'ai_only', 'confirm_before_share')),
  important_safety_share_level text not null default 'confirm_before_share'
    check (important_safety_share_level in ('family_share', 'ai_only', 'confirm_before_share')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (person_id, family_id)
    references public.person (id, family_id)
    on update cascade
    on delete cascade
);

create index family_care_settings_family_id_idx
  on public.family_care_settings (family_id);

alter table public.family_care_settings enable row level security;

-- Settings are created for every care target, including targets added after this
-- migration. Browser roles never receive direct access to this table.
insert into public.family_care_settings (person_id, family_id)
select person.id, person.family_id
from public.person person
on conflict (person_id) do nothing;

create or replace function public.initialize_family_care_settings()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.family_care_settings (person_id, family_id)
  values (new.id, new.family_id)
  on conflict (person_id) do nothing;
  return new;
end;
$$;

create trigger initialize_family_care_settings_after_person_insert
after insert on public.person
for each row execute function public.initialize_family_care_settings();

create or replace function public.read_family_settings(
  target_auth_user_id uuid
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
declare
  resolved_family_id uuid;
  resolved_person_id uuid;
begin
  select account.family_id, account.person_id
  into resolved_family_id, resolved_person_id
  from public.family_account account
  join public.person person
    on person.id = account.person_id
    and person.family_id = account.family_id
  where account.auth_user_id = target_auth_user_id;

  if resolved_family_id is null or resolved_person_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'family_account_not_found';
  end if;

  insert into public.family_care_settings (person_id, family_id)
  values (resolved_person_id, resolved_family_id)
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
  where settings.family_id = resolved_family_id
    and settings.person_id = resolved_person_id;
end;
$$;

create or replace function public.update_family_settings(
  target_auth_user_id uuid,
  target_call_frequency text default null,
  target_call_time_window text default null,
  target_call_duration_minutes smallint default null,
  target_no_answer_action text default null,
  target_speaking_speed text default null,
  target_personality text default null,
  target_voice_gender text default null,
  target_general_health_share_level text default null,
  target_daily_life_share_level text default null,
  target_personal_worries_share_level text default null,
  target_family_complaints_share_level text default null,
  target_money_share_level text default null,
  target_important_safety_share_level text default null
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
declare
  resolved_family_id uuid;
  resolved_person_id uuid;
begin
  if target_call_frequency is not null
    and target_call_frequency not in ('毎日', '週5回', '週3回', '週1回') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_call_time_window is not null
    and target_call_time_window not in ('9:00〜11:00', '13:00〜15:00', '17:00〜19:00') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_call_duration_minutes is not null
    and target_call_duration_minutes not in (3, 5, 10) then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_no_answer_action is not null
    and target_no_answer_action not in ('10分後に再発信', 'その日は再発信しない', '家族へ近況として通知') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_speaking_speed is not null
    and target_speaking_speed not in ('slow', 'normal', 'fast') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_personality is not null
    and target_personality not in ('family_supporter', 'good_listener', 'calm_male', 'friendly_female') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_voice_gender is not null
    and target_voice_gender not in ('female', 'male') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_general_health_share_level is not null
    and target_general_health_share_level not in ('family_share', 'ai_only', 'confirm_before_share') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_daily_life_share_level is not null
    and target_daily_life_share_level not in ('family_share', 'ai_only', 'confirm_before_share') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_personal_worries_share_level is not null
    and target_personal_worries_share_level not in ('family_share', 'ai_only', 'confirm_before_share') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_family_complaints_share_level is not null
    and target_family_complaints_share_level not in ('family_share', 'ai_only', 'confirm_before_share') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_money_share_level is not null
    and target_money_share_level not in ('family_share', 'ai_only', 'confirm_before_share') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;
  if target_important_safety_share_level is not null
    and target_important_safety_share_level not in ('family_share', 'ai_only', 'confirm_before_share') then
    raise exception using errcode = 'P0001', message = 'invalid_family_settings';
  end if;

  select account.family_id, account.person_id
  into resolved_family_id, resolved_person_id
  from public.family_account account
  join public.person person
    on person.id = account.person_id
    and person.family_id = account.family_id
  where account.auth_user_id = target_auth_user_id
  for update of account;

  if resolved_family_id is null or resolved_person_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'family_account_not_found';
  end if;

  insert into public.family_care_settings (person_id, family_id)
  values (resolved_person_id, resolved_family_id)
  on conflict (person_id) do nothing;

  update public.family_care_settings settings
  set
    call_frequency = coalesce(target_call_frequency, settings.call_frequency),
    call_time_window = coalesce(target_call_time_window, settings.call_time_window),
    call_duration_minutes = coalesce(target_call_duration_minutes, settings.call_duration_minutes),
    no_answer_action = coalesce(target_no_answer_action, settings.no_answer_action),
    speaking_speed = coalesce(target_speaking_speed, settings.speaking_speed),
    personality = coalesce(target_personality, settings.personality),
    voice_gender = coalesce(target_voice_gender, settings.voice_gender),
    general_health_share_level = coalesce(target_general_health_share_level, settings.general_health_share_level),
    daily_life_share_level = coalesce(target_daily_life_share_level, settings.daily_life_share_level),
    personal_worries_share_level = coalesce(target_personal_worries_share_level, settings.personal_worries_share_level),
    family_complaints_share_level = coalesce(target_family_complaints_share_level, settings.family_complaints_share_level),
    money_share_level = coalesce(target_money_share_level, settings.money_share_level),
    important_safety_share_level = coalesce(target_important_safety_share_level, settings.important_safety_share_level),
    updated_at = now()
  where settings.family_id = resolved_family_id
    and settings.person_id = resolved_person_id;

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
  where settings.family_id = resolved_family_id
    and settings.person_id = resolved_person_id;
end;
$$;

revoke all on table public.family_care_settings
  from public, anon, authenticated;
revoke execute on function public.initialize_family_care_settings()
  from public, anon, authenticated;
revoke execute on function public.read_family_settings(uuid)
  from public, anon, authenticated;
revoke execute on function public.update_family_settings(
  uuid, text, text, smallint, text, text, text, text,
  text, text, text, text, text, text
) from public, anon, authenticated;

grant execute on function public.read_family_settings(uuid)
  to service_role;
grant execute on function public.update_family_settings(
  uuid, text, text, smallint, text, text, text, text,
  text, text, text, text, text, text
) to service_role;

comment on table public.family_care_settings is
  'Care-target call, AI voice and family sharing settings; accessible only through scoped server RPCs';
comment on function public.read_family_settings(uuid) is
  'Service-role-only settings read resolved from the authenticated family account';

commit;
