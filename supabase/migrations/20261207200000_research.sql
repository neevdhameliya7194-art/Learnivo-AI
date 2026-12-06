-- Research with real citations (V1.2).
-- Additive only:
--   1. 'research' joins the synced collections (saved searches, chosen sources, AI summaries).
--   2. research_usage counts scholarly searches per student per day, separately from AI quota,
--      so searching Crossref/OpenAlex never uses up anyone's AI allowance. Only the API
--      (service role) can call the functions; students cannot read or change the counters.

alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written','research'
));

create table if not exists public.research_usage (
  user_key text not null,
  day date not null,
  request_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_key, day, request_id)
);
alter table public.research_usage enable row level security;
-- No policies: only the service role (which bypasses RLS) touches this table.

create or replace function public.consume_research_quota(p_user_key text, p_request_id text, p_day date, p_user_limit integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_used integer;
begin
  -- Serialise concurrent searches by the same student.
  perform pg_advisory_xact_lock(hashtext('research:' || p_user_key || ':' || p_day::text));
  select count(*) into v_used from public.research_usage where user_key = p_user_key and day = p_day;
  if exists (select 1 from public.research_usage where user_key = p_user_key and day = p_day and request_id = p_request_id) then
    return jsonb_build_object('allowed', true, 'used', v_used);
  end if;
  if v_used >= p_user_limit then
    return jsonb_build_object('allowed', false, 'reason', 'user_limit', 'used', v_used);
  end if;
  insert into public.research_usage (user_key, day, request_id) values (p_user_key, p_day, p_request_id);
  -- Keep the table small: drop rows older than a week.
  delete from public.research_usage where day < p_day - 7;
  return jsonb_build_object('allowed', true, 'used', v_used + 1);
end;
$$;

create or replace function public.refund_research_quota(p_user_key text, p_request_id text, p_day date)
returns void
language sql
set search_path = ''
as $$
  delete from public.research_usage where user_key = p_user_key and day = p_day and request_id = p_request_id;
$$;

revoke all on function public.consume_research_quota(text, text, date, integer) from public, anon, authenticated;
revoke all on function public.refund_research_quota(text, text, date) from public, anon, authenticated;
grant execute on function public.consume_research_quota(text, text, date, integer) to service_role;
grant execute on function public.refund_research_quota(text, text, date) to service_role;

-- A deleted student's search counters go with them.
create or replace function public.handle_deleted_user_research()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.research_usage where user_key = 'u:' || old.id::text;
  return old;
end;
$$;
revoke all on function public.handle_deleted_user_research() from public, anon, authenticated;

drop trigger if exists on_auth_user_deleted_research on auth.users;
create trigger on_auth_user_deleted_research
  after delete on auth.users
  for each row execute function public.handle_deleted_user_research();
