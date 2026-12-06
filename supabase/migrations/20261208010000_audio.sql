-- Voice tutor and lecture notes (V1.2).
-- Additive only:
--   1. 'lectures' joins the synced collections (transcript text and timestamps; audio is never stored).
--   2. audio_usage counts transcribed audio seconds per student per day, separately from AI requests,
--      because the free speech-to-text allowance is shared by everyone and measured in audio time.
--      Only the API (service role) can call the functions; students cannot read or change counters.

alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written','research','presentations','doubts','lectures'
));

create table if not exists public.audio_usage (
  user_key text not null,
  day date not null,
  request_id text not null,
  seconds integer not null check (seconds >= 0),
  created_at timestamptz not null default now(),
  primary key (user_key, day, request_id)
);
create index if not exists audio_usage_day_idx on public.audio_usage (day);
alter table public.audio_usage enable row level security;
-- No policies: only the service role (which bypasses RLS) touches this table.

-- Reserves a request before transcription. Allowed while the student and everyone together are
-- still under today's limits; the real length is settled afterwards. Repeating a request id is free.
create or replace function public.consume_audio_quota(p_user_key text, p_request_id text, p_day date, p_reserve integer, p_user_limit integer, p_global_limit integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user integer;
  v_global integer;
begin
  perform pg_advisory_xact_lock(hashtext('audio:' || p_user_key || ':' || p_day::text));
  select coalesce(sum(seconds), 0) into v_user from public.audio_usage where user_key = p_user_key and day = p_day;
  if exists (select 1 from public.audio_usage where user_key = p_user_key and day = p_day and request_id = p_request_id) then
    return jsonb_build_object('allowed', true, 'used', v_user);
  end if;
  if v_user >= p_user_limit then
    return jsonb_build_object('allowed', false, 'reason', 'user_limit', 'used', v_user);
  end if;
  select coalesce(sum(seconds), 0) into v_global from public.audio_usage where day = p_day;
  if v_global >= p_global_limit then
    return jsonb_build_object('allowed', false, 'reason', 'global_limit', 'used', v_user);
  end if;
  insert into public.audio_usage (user_key, day, request_id, seconds) values (p_user_key, p_day, p_request_id, greatest(p_reserve, 0));
  delete from public.audio_usage where day < p_day - 7;
  return jsonb_build_object('allowed', true, 'used', v_user + greatest(p_reserve, 0));
end;
$$;

-- Records the real length once the provider has reported it.
create or replace function public.settle_audio_quota(p_user_key text, p_request_id text, p_day date, p_seconds integer)
returns void
language sql
set search_path = ''
as $$
  update public.audio_usage set seconds = greatest(p_seconds, 0) where user_key = p_user_key and day = p_day and request_id = p_request_id;
$$;

create or replace function public.refund_audio_quota(p_user_key text, p_request_id text, p_day date)
returns void
language sql
set search_path = ''
as $$
  delete from public.audio_usage where user_key = p_user_key and day = p_day and request_id = p_request_id;
$$;

revoke all on function public.consume_audio_quota(text, text, date, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.settle_audio_quota(text, text, date, integer) from public, anon, authenticated;
revoke all on function public.refund_audio_quota(text, text, date) from public, anon, authenticated;
grant execute on function public.consume_audio_quota(text, text, date, integer, integer, integer) to service_role;
grant execute on function public.settle_audio_quota(text, text, date, integer) to service_role;
grant execute on function public.refund_audio_quota(text, text, date) to service_role;

-- A deleted student's audio counters go with them.
create or replace function public.handle_deleted_user_audio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.audio_usage where user_key = 'u:' || old.id::text;
  return old;
end;
$$;
revoke all on function public.handle_deleted_user_audio() from public, anon, authenticated;

drop trigger if exists on_auth_user_deleted_audio on auth.users;
create trigger on_auth_user_deleted_audio
  after delete on auth.users
  for each row execute function public.handle_deleted_user_audio();
