begin;

-- SECURITY DEFINER functions must never resolve attacker-controlled temporary
-- objects ahead of trusted schemas. pg_catalog is explicit and pg_temp is last.
alter function public.provision_family_person(uuid, text, uuid, text, uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.validate_observation_conversation_ownership()
  set search_path = pg_catalog, public, pg_temp;
alter function public.refresh_public_trends(uuid, integer)
  set search_path = pg_catalog, public, pg_temp;
alter function public.refresh_public_trends_after_observation()
  set search_path = pg_catalog, public, pg_temp;
alter function public.ingest_call_result(
  uuid, uuid, uuid, timestamptz, timestamptz, text, text, text, text, text,
  text, text, text, text, text
) set search_path = pg_catalog, public, pg_temp;
alter function public.resolve_family_account(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.list_active_family_conversation_context(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.list_recent_family_conversation_context_responses(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.create_family_conversation_context(uuid, text, text, timestamptz)
  set search_path = pg_catalog, public, pg_temp;
alter function public.archive_family_conversation_context(uuid, uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.list_active_family_conversation_context_for_subject(uuid, uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.validate_family_context_interaction_ownership()
  set search_path = pg_catalog, public, pg_temp;
alter function public.ingest_family_context_interactions(uuid, uuid, uuid, timestamptz, jsonb)
  set search_path = pg_catalog, public, pg_temp;
alter function public.reserve_senior_engagement_call(uuid, uuid, uuid, text, timestamptz, text, text)
  set search_path = pg_catalog, public, pg_temp;
alter function public.ingest_senior_engagement_call_metrics(
  uuid, uuid, uuid, timestamptz, timestamptz, integer, integer, integer,
  boolean, boolean, boolean, integer, integer, integer, integer, text, text,
  text, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean,
  boolean, boolean
) set search_path = pg_catalog, public, pg_temp;
alter function public.get_mimoria_poc_validation(uuid, uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.resolve_family_home_target(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.update_family_profile(
  uuid, uuid, uuid, text, text, text, date, text, text, text,
  text[], text[], text[], text[]
) set search_path = pg_catalog, public, pg_temp;
alter function public.initialize_family_care_settings()
  set search_path = pg_catalog, public, pg_temp;
alter function public.read_family_settings(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.update_family_settings(
  uuid, text, text, smallint, text, text, text, text,
  text, text, text, text, text, text
) set search_path = pg_catalog, public, pg_temp;
alter function public.read_family_care_settings_for_subject(uuid, uuid)
  set search_path = pg_catalog, public, pg_temp;

-- Function EXECUTE defaults to PUBLIC in PostgreSQL. Repeat revokes in one final
-- migration so later CREATE OR REPLACE operations cannot accidentally reopen an RPC.
revoke execute on function public.provision_family_person(uuid, text, uuid, text, uuid)
  from public, anon, authenticated;
revoke execute on function public.refresh_public_trends(uuid, integer)
  from public, anon, authenticated;
revoke execute on function public.ingest_call_result(
  uuid, uuid, uuid, timestamptz, timestamptz, text, text, text, text, text,
  text, text, text, text, text
) from public, anon, authenticated;
revoke execute on function public.resolve_family_account(uuid)
  from public, anon, authenticated;
revoke execute on function public.list_active_family_conversation_context(uuid)
  from public, anon, authenticated;
revoke execute on function public.list_recent_family_conversation_context_responses(uuid)
  from public, anon, authenticated;
revoke execute on function public.create_family_conversation_context(uuid, text, text, timestamptz)
  from public, anon, authenticated;
revoke execute on function public.archive_family_conversation_context(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.list_active_family_conversation_context_for_subject(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.ingest_family_context_interactions(uuid, uuid, uuid, timestamptz, jsonb)
  from public, anon, authenticated;
revoke execute on function public.reserve_senior_engagement_call(uuid, uuid, uuid, text, timestamptz, text, text)
  from public, anon, authenticated;
revoke execute on function public.ingest_senior_engagement_call_metrics(
  uuid, uuid, uuid, timestamptz, timestamptz, integer, integer, integer,
  boolean, boolean, boolean, integer, integer, integer, integer, text, text,
  text, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean,
  boolean, boolean
) from public, anon, authenticated;
revoke execute on function public.get_mimoria_poc_validation(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.resolve_family_home_target(uuid)
  from public, anon, authenticated;
revoke execute on function public.update_family_profile(
  uuid, uuid, uuid, text, text, text, date, text, text, text,
  text[], text[], text[], text[]
) from public, anon, authenticated;
revoke execute on function public.read_family_settings(uuid)
  from public, anon, authenticated;
revoke execute on function public.update_family_settings(
  uuid, text, text, smallint, text, text, text, text,
  text, text, text, text, text, text
) from public, anon, authenticated;
revoke execute on function public.read_family_care_settings_for_subject(uuid, uuid)
  from public, anon, authenticated;

commit;
