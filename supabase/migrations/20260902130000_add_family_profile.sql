begin;

alter table public.person
  add column full_name text not null default ''
    check (char_length(full_name) <= 120),
  add column relationship_label text not null default ''
    check (char_length(relationship_label) <= 60),
  add column birth_date date,
  add column gender_label text not null default ''
    check (char_length(gender_label) <= 40),
  add column phone_number text not null default ''
    check (char_length(phone_number) <= 32),
  add column location text not null default ''
    check (char_length(location) <= 160),
  add column interests text[] not null default '{}'
    check (cardinality(interests) <= 12),
  add column favorite_topics text[] not null default '{}'
    check (cardinality(favorite_topics) <= 12),
  add column routines text[] not null default '{}'
    check (cardinality(routines) <= 20),
  add column shared_memories text[] not null default '{}'
    check (cardinality(shared_memories) <= 20),
  add column private_memory_count integer not null default 0
    check (private_memory_count >= 0);

-- Profile updates are routed through the server and require the already
-- resolved family/person/elderly ownership chain. This keeps identifiers out
-- of browser input and also protects against a service-layer scoping mistake.
create or replace function public.update_family_profile(
  target_family_id uuid,
  target_person_id uuid,
  target_elderly_user_id uuid,
  target_display_name text,
  target_full_name text,
  target_relationship_label text,
  target_birth_date date,
  target_gender_label text,
  target_phone_number text,
  target_location text,
  target_interests text[],
  target_favorite_topics text[],
  target_routines text[],
  target_shared_memories text[]
)
returns setof public.person
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_person public.person%rowtype;
begin
  update public.person person
  set
    display_name = target_display_name,
    full_name = target_full_name,
    relationship_label = target_relationship_label,
    birth_date = target_birth_date,
    gender_label = target_gender_label,
    phone_number = target_phone_number,
    location = target_location,
    interests = target_interests,
    favorite_topics = target_favorite_topics,
    routines = target_routines,
    shared_memories = target_shared_memories,
    updated_at = now()
  where person.id = target_person_id
    and person.family_id = target_family_id
    and person.elderly_user_id = target_elderly_user_id
  returning person.* into updated_person;

  if updated_person.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'family_profile_not_found';
  end if;

  update public.elderly_user elderly_user
  set name = target_display_name
  where elderly_user.id = target_elderly_user_id;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'family_profile_not_found';
  end if;

  return next updated_person;
end;
$$;

revoke execute on function public.update_family_profile(
  uuid, uuid, uuid, text, text, text, date, text, text, text,
  text[], text[], text[], text[]
) from public, anon, authenticated;
grant execute on function public.update_family_profile(
  uuid, uuid, uuid, text, text, text, date, text, text, text,
  text[], text[], text[], text[]
) to service_role;

comment on column public.person.shared_memories is
  'Only memories explicitly approved for family display; AI-only memory content is never stored here';
comment on column public.person.private_memory_count is
  'Display-safe count only; private memory content is intentionally excluded';
comment on function public.update_family_profile(
  uuid, uuid, uuid, text, text, text, date, text, text, text,
  text[], text[], text[], text[]
) is 'Service-role-only family profile update with full care-target ownership validation';

commit;
