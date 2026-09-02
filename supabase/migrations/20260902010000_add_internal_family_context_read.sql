begin;

create or replace function public.list_active_family_conversation_context_for_subject(
  target_family_id uuid,
  target_person_id uuid
)
returns table (
  id uuid,
  content text,
  status text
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
    context.status
  from public.family_conversation_context context
  where context.family_id = target_family_id
    and context.status = 'active'
  order by context.created_at desc
  limit 5;
end;
$$;

revoke execute on function public.list_active_family_conversation_context_for_subject(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.list_active_family_conversation_context_for_subject(uuid, uuid)
  to service_role;

comment on function public.list_active_family_conversation_context_for_subject(uuid, uuid) is
  'Returns private active family context only after validating that the voice subject belongs to the family';

commit;
