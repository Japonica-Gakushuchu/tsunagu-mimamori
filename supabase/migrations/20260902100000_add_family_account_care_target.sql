begin;

-- A signed-in account must be assigned to a specific person before the family
-- Home API can read care data. Keeping this nullable preserves accounts that
-- can only manage family conversation context while making Home fail closed.
alter table public.family_account
  add column person_id uuid;

-- Backfill only an unambiguous existing PoC: the account already points to a
-- family and that family has exactly one person linked to an elderly_user.
-- No current or future Google account is assigned merely because one family
-- happens to exist.
with unambiguous_target as (
  select
    person.family_id,
    (array_agg(person.id order by person.id))[1] as person_id
  from public.person person
  where person.elderly_user_id is not null
  group by person.family_id
  having count(*) = 1
)
update public.family_account account
set
  person_id = target.person_id,
  updated_at = now()
from unambiguous_target target
where account.family_id = target.family_id
  and account.person_id is null;

-- The composite key prevents an administrator or application bug from pairing
-- an account's family with a person owned by another family.
alter table public.family_account
  add constraint family_account_person_family_fk
  foreign key (person_id, family_id)
  references public.person (id, family_id)
  on update cascade
  on delete restrict;

create index family_account_person_id_idx
  on public.family_account (person_id)
  where person_id is not null;

create or replace function public.resolve_family_home_target(
  target_auth_user_id uuid
)
returns table (
  family_id uuid,
  person_id uuid,
  elderly_user_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    account.family_id,
    account.person_id,
    person.elderly_user_id
  from public.family_account account
  join public.person person
    on person.id = account.person_id
    and person.family_id = account.family_id
  join public.elderly_user elderly_user
    on elderly_user.id = person.elderly_user_id
  where account.auth_user_id = target_auth_user_id
    and account.person_id is not null
    and person.elderly_user_id is not null;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'family_account_not_found';
  end if;
end;
$$;

revoke execute on function public.resolve_family_home_target(uuid)
  from public, anon, authenticated;
grant execute on function public.resolve_family_home_target(uuid)
  to service_role;

comment on column public.family_account.person_id is
  'Server-managed Home target; the composite FK guarantees that it belongs to family_id';
comment on function public.resolve_family_home_target(uuid) is
  'Service-role-only resolver for an authenticated account family/person/elderly_user ownership chain';

commit;
