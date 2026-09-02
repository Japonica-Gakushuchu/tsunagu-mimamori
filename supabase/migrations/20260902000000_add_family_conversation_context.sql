begin;

create table public.family_account (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  family_id uuid not null references public.family(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index family_account_family_id_idx
  on public.family_account (family_id);

create table public.family_conversation_context (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 160),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by_auth_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index family_conversation_context_active_idx
  on public.family_conversation_context (family_id, created_at desc)
  where status = 'active';

alter table public.family_account enable row level security;
alter table public.family_conversation_context enable row level security;

-- Keep the existing single-account PoC usable without guessing a tenant. This
-- backfill runs only when both sides are unambiguous; multi-account or
-- multi-family environments require an explicit administrator assignment.
insert into public.family_account (auth_user_id, family_id)
select auth_user.id, family.id
from auth.users auth_user
cross join public.family family
where (select count(*) from auth.users) = 1
  and (select count(*) from public.family) = 1
on conflict (auth_user_id) do nothing;

create or replace function public.resolve_family_account(
  target_auth_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_family_id uuid;
begin
  select account.family_id
  into resolved_family_id
  from public.family_account account
  where account.auth_user_id = target_auth_user_id;

  if resolved_family_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'family_account_not_found';
  end if;

  return resolved_family_id;
end;
$$;

create or replace function public.list_active_family_conversation_context(
  target_auth_user_id uuid
)
returns table (
  id uuid,
  content text,
  status text,
  created_at timestamptz,
  updated_at timestamptz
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
    context.id,
    context.content,
    context.status,
    context.created_at,
    context.updated_at
  from public.family_conversation_context context
  where context.family_id = resolved_family_id
    and context.status = 'active'
  order by context.created_at desc
  limit 5;
end;
$$;

create or replace function public.create_family_conversation_context(
  target_auth_user_id uuid,
  target_content text
)
returns table (
  id uuid,
  content text,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_family_id uuid;
  created_context_id uuid;
begin
  if char_length(btrim(coalesce(target_content, ''))) not between 1 and 160 then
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
  ) >= 5 then
    raise exception using
      errcode = 'P0001',
      message = 'active_context_limit_reached';
  end if;

  insert into public.family_conversation_context (
    family_id,
    content,
    status,
    created_by_auth_user_id
  ) values (
    resolved_family_id,
    btrim(target_content),
    'active',
    target_auth_user_id
  )
  returning family_conversation_context.id into created_context_id;

  return query
  select
    context.id,
    context.content,
    context.status,
    context.created_at,
    context.updated_at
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
    updated_at = now()
  where context.id = target_context_id
    and context.family_id = resolved_family_id
    and context.status = 'active';

  get diagnostics affected_rows = row_count;
  return affected_rows = 1;
end;
$$;

revoke all on table public.family_account
  from public, anon, authenticated;
revoke all on table public.family_conversation_context
  from public, anon, authenticated;

revoke execute on function public.resolve_family_account(uuid)
  from public, anon, authenticated;
revoke execute on function public.list_active_family_conversation_context(uuid)
  from public, anon, authenticated;
revoke execute on function public.create_family_conversation_context(uuid, text)
  from public, anon, authenticated;
revoke execute on function public.archive_family_conversation_context(uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.list_active_family_conversation_context(uuid)
  to service_role;
grant execute on function public.create_family_conversation_context(uuid, text)
  to service_role;
grant execute on function public.archive_family_conversation_context(uuid, uuid)
  to service_role;

comment on table public.family_account is
  'Server-managed mapping from an authenticated family account to its tenant family';
comment on table public.family_conversation_context is
  'Private family-authored context for a future MIMORIA conversation; never projected to public_trends';

commit;
