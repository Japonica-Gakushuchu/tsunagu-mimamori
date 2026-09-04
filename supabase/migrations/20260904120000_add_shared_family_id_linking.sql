begin;

-- Google authentication proves who the viewer is. Possession of the shared,
-- unguessable family UUID selects the family. No postal, invitation, or phone
-- approval workflow is involved.
create or replace function public.link_family_account_by_shared_id(
  target_auth_user_id uuid,
  target_family_id uuid
)
returns table (family_id uuid, person_id uuid, elderly_user_id uuid)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  resolved_person_id uuid;
  resolved_elderly_user_id uuid;
  target_count integer;
begin
  if target_auth_user_id is null or target_family_id is null then
    raise exception using errcode = '22023', message = 'family_id_required';
  end if;

  select count(*), min(person.id::text)::uuid, min(person.elderly_user_id::text)::uuid
  into target_count, resolved_person_id, resolved_elderly_user_id
  from public.person person
  where person.family_id = target_family_id
    and person.elderly_user_id is not null;

  if target_count = 0 then
    raise exception using errcode = 'P0001', message = 'shared_family_not_found';
  end if;
  if target_count <> 1 then
    raise exception using errcode = 'P0001', message = 'family_target_ambiguous';
  end if;

  insert into public.family_account (auth_user_id, family_id, person_id)
  values (target_auth_user_id, target_family_id, resolved_person_id)
  on conflict (auth_user_id) do update set
    family_id = excluded.family_id,
    person_id = excluded.person_id,
    updated_at = now();

  return query select target_family_id, resolved_person_id, resolved_elderly_user_id;
end;
$$;

revoke execute on function public.link_family_account_by_shared_id(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.link_family_account_by_shared_id(uuid, uuid)
  to service_role;

comment on function public.link_family_account_by_shared_id(uuid, uuid) is
  'Links an authenticated Google user to the one care target owned by a shared family UUID';

commit;
