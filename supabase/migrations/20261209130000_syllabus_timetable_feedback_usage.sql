-- Syllabus tracker and timetable sync, feedback from students, and opt-in usage numbers.
-- 1. Two more study collections sync like the others (same RLS: each student reads and writes
--    only their own rows): 'syllabi' and 'timetable'.
-- 2. feedback_reports: a student sends a mistake report, a bug, an idea or a 1-5 rating, reads
--    their own messages and the team's reply, and can delete them. Learnivo's moderators read
--    feedback only through functions that check the role; no email or account id is returned.
-- 3. usage_days: one row per student per day, written only when the student has switched
--    "Share basic usage numbers" on. Students read and delete their own rows. Moderators get
--    totals only, and only when at least five students are sharing.
-- Additive only: no existing rows or columns are removed.

-- ---------- 1. Sync collections ----------

alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written','research','presentations','doubts','lectures','dsa',
  'documents','chunks','interviews','resumes','papers','attendance','semesters',
  'syllabi','timetable'
));

-- ---------- 2. Feedback ----------

create table if not exists public.feedback_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('wrong_answer', 'bug', 'idea', 'other', 'rating')),
  -- Which part of the app it is about, e.g. 'tutor', 'quiz', 'general'.
  area text not null default 'general' check (area ~ '^[a-z][a-z0-9_-]{0,29}$'),
  message text not null default '' check (char_length(message) <= 1000),
  -- The question and AI answer the student chose to attach. Shown to them before sending.
  context text check (context is null or char_length(context) <= 2000),
  provider text check (provider is null or char_length(provider) <= 80),
  rating smallint check (rating is null or rating between 1 and 5),
  platform text not null default 'web' check (platform in ('web', 'android', 'ios')),
  app_version text check (app_version is null or char_length(app_version) <= 20),
  status text not null default 'open' check (status in ('open', 'done')),
  reply text check (reply is null or char_length(reply) <= 500),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  check ((kind = 'rating' and rating is not null) or (kind <> 'rating' and char_length(btrim(message)) >= 10))
);
create index if not exists feedback_reports_status on public.feedback_reports (status, created_at);
create index if not exists feedback_reports_user on public.feedback_reports (user_id, created_at desc);
alter table public.feedback_reports enable row level security;
drop policy if exists "feedback: own read" on public.feedback_reports;
create policy "feedback: own read" on public.feedback_reports for select to authenticated using (user_id = auth.uid());
drop policy if exists "feedback: own insert" on public.feedback_reports;
create policy "feedback: own insert" on public.feedback_reports for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "feedback: own delete" on public.feedback_reports;
create policy "feedback: own delete" on public.feedback_reports for delete to authenticated using (user_id = auth.uid());
-- No update policy: a sent message cannot be changed, and only the functions below close one.

create or replace function public.feedback_reports_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  new.user_id := auth.uid();
  new.status := 'open';
  new.reply := null;
  new.closed_at := null;
  new.created_at := now();
  new.message := btrim(new.message);
  if new.kind = 'rating' then
    if exists (select 1 from public.feedback_reports where user_id = new.user_id and kind = 'rating' and created_at > now() - interval '7 days') then
      raise exception 'rating_recent';
    end if;
  else
    new.rating := null;
    if (select count(*) from public.feedback_reports where user_id = new.user_id and kind <> 'rating' and created_at > now() - interval '1 day') >= 10 then
      raise exception 'feedback_daily_limit';
    end if;
    if exists (select 1 from public.feedback_reports where user_id = new.user_id and message = new.message and created_at > now() - interval '10 minutes') then
      raise exception 'feedback_duplicate';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.feedback_reports_guard() from public, anon, authenticated;
drop trigger if exists feedback_reports_guard on public.feedback_reports;
create trigger feedback_reports_guard before insert on public.feedback_reports
  for each row execute function public.feedback_reports_guard();

-- Feedback for the team. No account id or email: the message is all that is shown.
create or replace function public.admin_feedback(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_platform_admin();
  return coalesce((
    select jsonb_agg(x) from (
      select jsonb_build_object(
        'id', f.id, 'kind', f.kind, 'area', f.area, 'message', f.message, 'context', f.context,
        'provider', f.provider, 'rating', f.rating, 'platform', f.platform, 'app_version', f.app_version,
        'status', f.status, 'reply', f.reply, 'created_at', f.created_at, 'closed_at', f.closed_at
      ) as x
      from public.feedback_reports f
      where f.kind <> 'rating' and ((p_status = 'open' and f.status = 'open') or (p_status <> 'open' and f.status = 'done'))
      order by case when f.status = 'open' then f.created_at end asc, f.closed_at desc
      limit 200
    ) t
  ), '[]'::jsonb);
end;
$$;

-- Closes a message, with an optional reply that the student sees next to it.
create or replace function public.admin_close_feedback(p_id uuid, p_reply text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  r text := nullif(btrim(coalesce(p_reply, '')), '');
begin
  perform public.require_platform_admin();
  if r is not null and char_length(r) > 500 then raise exception 'feedback_reply_too_long'; end if;
  update public.feedback_reports set status = 'done', reply = r, closed_at = now() where id = p_id and status = 'open';
  if not found then raise exception 'feedback_not_found'; end if;
end;
$$;

revoke all on function public.admin_feedback(text) from public, anon;
revoke all on function public.admin_close_feedback(uuid, text) from public, anon;
grant execute on function public.admin_feedback(text) to authenticated;
grant execute on function public.admin_close_feedback(uuid, text) to authenticated;

-- Waiting work for a moderator now also counts unread feedback.
create or replace function public.moderator_alerts() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_platform_admin() then return null; end if;
  return jsonb_build_object(
    'open_reports', (select count(*) from public.group_reports where status = 'open'),
    'open_appeals', (select count(*) from public.suspension_appeals where status = 'open'),
    'open_feedback', (select count(*) from public.feedback_reports where status = 'open' and kind <> 'rating'),
    'oldest_waiting', least(
      (select min(created_at) from public.group_reports where status = 'open'),
      (select min(created_at) from public.suspension_appeals where status = 'open'))
  );
end;
$$;

-- ---------- 3. Opt-in usage numbers ----------

create table if not exists public.usage_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  -- Learning activities finished that day (a quiz, a review set, a tutor session …), not screens or taps.
  activities smallint not null default 0 check (activities between 0 and 500),
  minutes smallint not null default 0 check (minutes between 0 and 1440),
  kinds text[] not null default '{}',
  -- Times the app showed its "something went wrong" screen that day.
  errors smallint not null default 0 check (errors between 0 and 500),
  platform text not null default 'web' check (platform in ('web', 'android', 'ios')),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists usage_days_day on public.usage_days (day);
alter table public.usage_days enable row level security;
drop policy if exists "usage: own read" on public.usage_days;
create policy "usage: own read" on public.usage_days for select to authenticated using (user_id = auth.uid());
drop policy if exists "usage: own insert" on public.usage_days;
create policy "usage: own insert" on public.usage_days for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "usage: own update" on public.usage_days;
create policy "usage: own update" on public.usage_days for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "usage: own delete" on public.usage_days;
create policy "usage: own delete" on public.usage_days for delete to authenticated using (user_id = auth.uid());

-- Only today's row (give or take a day for time zones) can be written, and only known kinds.
create or replace function public.usage_days_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.day < current_date - 1 or new.day > current_date + 1 then raise exception 'usage_bad_day'; end if;
  if tg_op = 'UPDATE' and (new.user_id <> old.user_id or new.day <> old.day) then raise exception 'usage_bad_day'; end if;
  if cardinality(new.kinds) > 20 or not (new.kinds <@ array[
    'tutor','review','quiz','notes','task','code','document','mock','assignment','written',
    'research','slides','doubt','lecture','placement','focus','practice'
  ]) then raise exception 'usage_bad_kind'; end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists usage_days_guard on public.usage_days;
create trigger usage_days_guard before insert or update on public.usage_days
  for each row execute function public.usage_days_guard();

-- Totals for Learnivo's team (the product spec §10 targets). Nothing is returned per student, and
-- nothing but the count is returned until at least five students are sharing.
create or replace function public.admin_metrics() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  measured int;
  result jsonb;
begin
  perform public.require_platform_admin();
  select count(distinct user_id) into measured from public.usage_days;
  result := jsonb_build_object(
    'minimum', 5,
    'measured_students', measured,
    'accounts', (select count(*) from auth.users),
    'feedback_open', (select count(*) from public.feedback_reports where status = 'open' and kind <> 'rating'),
    'ratings', (select count(*) from (select distinct on (user_id) rating from public.feedback_reports where kind = 'rating' order by user_id, created_at desc) r),
    'rating_average', (select round(avg(rating)::numeric, 2) from (select distinct on (user_id) rating from public.feedback_reports where kind = 'rating' order by user_id, created_at desc) r)
  );
  if measured < 5 then return result || jsonb_build_object('too_few', true); end if;
  return result || (
    with firsts as (select user_id, min(day) as d0 from public.usage_days group by user_id),
    kept as (
      select n,
        count(*) filter (where f.d0 + n < current_date) as eligible,
        count(*) filter (where f.d0 + n < current_date and exists (select 1 from public.usage_days u where u.user_id = f.user_id and u.day = f.d0 + n)) as came_back,
        count(*) filter (where f.d0 + n < current_date and exists (select 1 from public.usage_days u where u.user_id = f.user_id and u.day >= f.d0 + n)) as came_back_later
      from firsts f cross join (values (1), (7), (30)) as d(n) group by n
    )
    select jsonb_build_object(
      'too_few', false,
      'active_today', (select count(distinct user_id) from public.usage_days where day = current_date),
      'active_7_days', (select count(distinct user_id) from public.usage_days where day > current_date - 7),
      'active_30_days', (select count(distinct user_id) from public.usage_days where day > current_date - 30),
      'first_day_students', (select count(*) from firsts where d0 < current_date),
      'first_day_activity', (select count(*) from firsts f where f.d0 < current_date and exists (select 1 from public.usage_days u where u.user_id = f.user_id and u.day = f.d0 and u.activities > 0)),
      'retention', (select jsonb_object_agg('d' || n, jsonb_build_object('eligible', eligible, 'came_back', came_back, 'came_back_later', came_back_later)) from kept),
      'error_days', (select count(*) from public.usage_days where day > current_date - 30 and errors > 0),
      'student_days', (select count(*) from public.usage_days where day > current_date - 30),
      'last_14_days', (
        select coalesce(jsonb_agg(jsonb_build_object('day', g.day, 'students', coalesce(s.students, 0), 'activities', coalesce(s.activities, 0), 'minutes', coalesce(s.minutes, 0)) order by g.day), '[]'::jsonb)
        from (select generate_series(current_date - 13, current_date, interval '1 day')::date as day) g
        left join (select day, count(*) as students, sum(activities) as activities, sum(minutes) as minutes from public.usage_days where day > current_date - 14 group by day) s on s.day = g.day
      )
    )
  );
end;
$$;
revoke all on function public.admin_metrics() from public, anon;
grant execute on function public.admin_metrics() to authenticated;
