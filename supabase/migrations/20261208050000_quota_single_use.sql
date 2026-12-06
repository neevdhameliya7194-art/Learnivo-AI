-- Security review 2026-12-07: a request id can be spent only once.
--
-- Before: if a request id was already recorded, the quota functions answered "allowed" without
-- checking any limit, so a client that resent one id could make unlimited AI requests, searches or
-- transcriptions. The app never reuses an id (each request makes a fresh one), so a repeated id is
-- now refused with reason 'duplicate' and the API answers 409 without calling any provider.
--
-- Audio also reserved only 10 seconds before transcription, so many uploads sent at the same time
-- could all pass the check. It now reserves everything the student has left (at least the minimum)
-- under one lock for all students, and the real length is settled afterwards.
--
-- Replaces three functions with the same signatures; no tables change.

create or replace function public.consume_ai_quota(
  p_user_key text, p_request_id text, p_day date, p_user_limit integer, p_global_limit integer
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_used integer;
  v_global integer;
begin
  -- Serialize per day on the global counter row.
  insert into public.ai_usage_global (day, used) values (p_day, 0) on conflict (day) do nothing;
  select used into v_global from public.ai_usage_global where day = p_day for update;

  select count(*) into v_used from public.ai_usage where user_key = p_user_key and day = p_day;

  if exists (select 1 from public.ai_usage where user_key = p_user_key and day = p_day and request_id = p_request_id) then
    return jsonb_build_object('allowed', false, 'reason', 'duplicate', 'used', v_used);
  end if;
  if v_used >= p_user_limit then
    return jsonb_build_object('allowed', false, 'reason', 'user_limit', 'used', v_used);
  end if;
  if v_global >= p_global_limit then
    return jsonb_build_object('allowed', false, 'reason', 'global_limit', 'used', v_used);
  end if;

  insert into public.ai_usage (user_key, day, request_id) values (p_user_key, p_day, p_request_id);
  update public.ai_usage_global set used = used + 1 where day = p_day;
  return jsonb_build_object('allowed', true, 'used', v_used + 1);
end;
$$;

create or replace function public.consume_research_quota(p_user_key text, p_request_id text, p_day date, p_user_limit integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_used integer;
begin
  perform pg_advisory_xact_lock(hashtext('research:' || p_user_key || ':' || p_day::text));
  select count(*) into v_used from public.research_usage where user_key = p_user_key and day = p_day;
  if exists (select 1 from public.research_usage where user_key = p_user_key and day = p_day and request_id = p_request_id) then
    return jsonb_build_object('allowed', false, 'reason', 'duplicate', 'used', v_used);
  end if;
  if v_used >= p_user_limit then
    return jsonb_build_object('allowed', false, 'reason', 'user_limit', 'used', v_used);
  end if;
  insert into public.research_usage (user_key, day, request_id) values (p_user_key, p_day, p_request_id);
  delete from public.research_usage where day < p_day - 7;
  return jsonb_build_object('allowed', true, 'used', v_used + 1);
end;
$$;

-- p_reserve is now the minimum reservation (the provider bills at least 10 seconds). The function
-- reserves the larger of that and what the student has left, capped by what everyone has left, and
-- returns the amount reserved so the API can report the remaining time after settling.
create or replace function public.consume_audio_quota(p_user_key text, p_request_id text, p_day date, p_reserve integer, p_user_limit integer, p_global_limit integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user integer;
  v_global integer;
  v_reserve integer;
begin
  -- One lock for the whole day, so parallel uploads (by one student or many) are checked in turn.
  perform pg_advisory_xact_lock(hashtext('audio:' || p_day::text));
  select coalesce(sum(seconds), 0) into v_user from public.audio_usage where user_key = p_user_key and day = p_day;
  if exists (select 1 from public.audio_usage where user_key = p_user_key and day = p_day and request_id = p_request_id) then
    return jsonb_build_object('allowed', false, 'reason', 'duplicate', 'used', v_user);
  end if;
  if v_user >= p_user_limit then
    return jsonb_build_object('allowed', false, 'reason', 'user_limit', 'used', v_user);
  end if;
  select coalesce(sum(seconds), 0) into v_global from public.audio_usage where day = p_day;
  if v_global >= p_global_limit then
    return jsonb_build_object('allowed', false, 'reason', 'global_limit', 'used', v_user);
  end if;
  v_reserve := greatest(least(p_user_limit - v_user, p_global_limit - v_global), greatest(p_reserve, 0));
  insert into public.audio_usage (user_key, day, request_id, seconds) values (p_user_key, p_day, p_request_id, v_reserve);
  delete from public.audio_usage where day < p_day - 7;
  return jsonb_build_object('allowed', true, 'used', v_user + v_reserve, 'reserved', v_reserve);
end;
$$;

revoke all on function public.consume_ai_quota(text, text, date, integer, integer) from public, anon, authenticated;
revoke all on function public.consume_research_quota(text, text, date, integer) from public, anon, authenticated;
revoke all on function public.consume_audio_quota(text, text, date, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(text, text, date, integer, integer) to service_role;
grant execute on function public.consume_research_quota(text, text, date, integer) to service_role;
grant execute on function public.consume_audio_quota(text, text, date, integer, integer, integer) to service_role;
