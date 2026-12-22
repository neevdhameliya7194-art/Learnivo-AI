-- Students' solutions under official exam questions (ADR-277).
-- Under each official JEE Main question (key 'nta:<NTA question ID>') any signed-in student can read
-- other students' worked solutions, mark one helpful, report one, block its author, and share one of
-- their own under a community name. Text only: no links, no contact details, no editing after posting.
-- Reports reach Learnivo's moderators through the console from 20261209100000; reports from three
-- different students hide a solution until a moderator keeps or removes it. Suspended accounts cannot
-- post, vote or report, and their solutions are not shown. Every read and write goes through the
-- functions below; the tables themselves are closed to the API except a student's own rows.
-- Additive only: no existing rows or columns are removed.

-- ---------- Shared text check ----------

-- 'no_links', 'no_contact' or null. The app runs the same check before sending (packages/shared/src/community.ts).
create or replace function public.community_text_problem(t text) returns text
language sql immutable set search_path = public as $$
  select case
    when t ~* '[^[:space:]@]+@[^[:space:]@]+\.[a-z]{2,}' then 'no_contact'
    when t ~* '(https?://|www\.|\]\(|[a-z0-9-]+\.(com|in|net|org|io|co|me|ly|xyz|app|gg)(/|$|[^a-z0-9]))' then 'no_links'
    when t ~ '(^|[^0-9])(\+?91[ -]?)?[6-9][0-9]{4}[ -]?[0-9]{5}([^0-9]|$)' then 'no_contact'
    else null
  end;
$$;
revoke all on function public.community_text_problem(text) from public, anon, authenticated;

-- ---------- Community name ----------

create table if not exists public.community_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 3 and 30),
  name_key text not null check (name_key = lower(display_name)),
  rules_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists community_profiles_name on public.community_profiles (name_key);
alter table public.community_profiles enable row level security;
drop policy if exists "community profile: own read" on public.community_profiles;
create policy "community profile: own read" on public.community_profiles for select to authenticated using (user_id = auth.uid());
-- Written only through set_community_name(), which also records that the rules were accepted.

create or replace function public.set_community_name(p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  n text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  prev public.community_profiles;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public.is_suspended(me) then raise exception 'account_suspended'; end if;
  if char_length(n) < 3 or char_length(n) > 30 then raise exception 'name_length'; end if;
  if n ~ '@' or n ~ '[0-9]{6,}' or public.community_text_problem(n) is not null then raise exception 'name_contact'; end if;
  if lower(n) ~ '(learnivo|moderator|admin|official|\mnta\M)' then raise exception 'name_reserved'; end if;
  select * into prev from public.community_profiles where user_id = me;
  -- One change a day, so a name cannot be swapped to look like someone else's mid-conversation
  -- (a typo can still be fixed in the first 10 minutes).
  if prev.user_id is not null and prev.display_name <> n
     and prev.updated_at > now() - interval '1 day' and prev.created_at < now() - interval '10 minutes' then
    raise exception 'name_changed_recently';
  end if;
  begin
    insert into public.community_profiles (user_id, display_name, name_key) values (me, n, lower(n))
      on conflict (user_id) do update set
        display_name = excluded.display_name,
        name_key = excluded.name_key,
        updated_at = case when public.community_profiles.display_name = excluded.display_name then public.community_profiles.updated_at else now() end;
  exception when unique_violation then
    raise exception 'name_taken';
  end;
  return jsonb_build_object('display_name', n);
end;
$$;

-- ---------- Solutions ----------

create table if not exists public.question_solutions (
  id uuid primary key default gen_random_uuid(),
  question_key text not null check (question_key ~ '^nta:[0-9]{5,12}$'),
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 20 and 4000),
  final_answer text check (final_answer is null or final_answer ~ '^([A-D]|-?[0-9]{1,9}(\.[0-9]{1,4})?)$'),
  helpful integer not null default 0 check (helpful >= 0),
  hidden_at timestamptz,
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 300),
  created_at timestamptz not null default now(),
  unique (question_key, author_id)
);
create index if not exists question_solutions_key on public.question_solutions (question_key, helpful desc, created_at desc);
create index if not exists question_solutions_author on public.question_solutions (author_id, created_at desc);
alter table public.question_solutions enable row level security;
drop policy if exists "solutions: own read" on public.question_solutions;
create policy "solutions: own read" on public.question_solutions for select to authenticated using (author_id = auth.uid());
-- No insert, update or delete policies: post_solution() and delete_my_solution() do the writing, and a
-- solution cannot be edited, so a report always matches what was actually posted.

-- Posting limits count every post, including ones deleted since, so delete-and-repost cannot get round them.
create table if not exists public.community_post_log (
  author_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists community_post_log_author on public.community_post_log (author_id, created_at desc);
alter table public.community_post_log enable row level security;
-- No policies: only the functions below read or write it.

create table if not exists public.solution_votes (
  solution_id uuid not null references public.question_solutions (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (solution_id, user_id)
);
create index if not exists solution_votes_user on public.solution_votes (user_id, created_at desc);
alter table public.solution_votes enable row level security;
-- No policies: votes are read and written by the functions below.

create table if not exists public.solution_reports (
  id uuid primary key default gen_random_uuid(),
  solution_id uuid references public.question_solutions (id) on delete set null,
  question_key text not null,
  reporter_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reported_user uuid references auth.users (id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 300),
  excerpt text not null default '' check (char_length(excerpt) <= 600),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (solution_id, reporter_id)
);
create index if not exists solution_reports_status on public.solution_reports (status, created_at desc);
create index if not exists solution_reports_reporter on public.solution_reports (reporter_id, created_at desc);
alter table public.solution_reports enable row level security;
-- No policies: written by report_solution(), read by moderators through admin_solution_reports().

create or replace function public.post_solution(p_key text, p_body text, p_answer text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  b text := btrim(coalesce(p_body, ''));
  a text := upper(nullif(btrim(coalesce(p_answer, '')), ''));
  problem text;
  new_id uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public.is_suspended(me) then raise exception 'account_suspended'; end if;
  if not exists (select 1 from public.community_profiles where user_id = me) then raise exception 'no_community_name'; end if;
  if p_key is null or p_key !~ '^nta:[0-9]{5,12}$' then raise exception 'bad_question'; end if;
  if char_length(b) < 20 then raise exception 'solution_too_short'; end if;
  if char_length(b) > 4000 then raise exception 'solution_too_long'; end if;
  if a is not null and a !~ '^([A-D]|-?[0-9]{1,9}(\.[0-9]{1,4})?)$' then raise exception 'bad_answer'; end if;
  problem := public.community_text_problem(b);
  if problem is not null then raise exception '%', problem; end if;
  if exists (select 1 from public.question_solutions where question_key = p_key and author_id = me) then raise exception 'solution_exists'; end if;
  if (select count(*) from public.community_post_log where author_id = me and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'posting_too_fast';
  end if;
  if (select count(*) from public.community_post_log where author_id = me and created_at > now() - interval '1 day') >= 40 then
    raise exception 'solution_daily_limit';
  end if;
  if exists (select 1 from public.question_solutions where author_id = me and body = b) then raise exception 'duplicate_solution'; end if;
  begin
    insert into public.question_solutions (question_key, author_id, body, final_answer) values (p_key, me, b, a) returning id into new_id;
  exception when unique_violation then
    raise exception 'solution_exists';
  end;
  insert into public.community_post_log (author_id) values (me);
  delete from public.community_post_log where author_id = me and created_at < now() - interval '2 days';
  return new_id;
end;
$$;

-- Reports keep their excerpt and author, so deleting a reported solution does not erase the evidence.
create or replace function public.delete_my_solution(p_solution uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from public.question_solutions where id = p_solution and author_id = auth.uid();
  if not found then raise exception 'solution_not_found'; end if;
end;
$$;

-- What a student may see: not hidden (unless it is theirs), not from someone they blocked, not from a
-- suspended account (unless it is theirs).
create or replace function public.solution_visible(s public.question_solutions, me uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (s.author_id = me) or (
    s.hidden_at is null
    and not exists (select 1 from public.user_blocks b where b.blocker_id = me and b.blocked_id = s.author_id)
    and not public.is_suspended(s.author_id)
  );
$$;
revoke all on function public.solution_visible(public.question_solutions, uuid) from public, anon, authenticated;

create or replace function public.question_solutions_for(p_key text, p_sort text default 'helpful') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_key is null or p_key !~ '^nta:[0-9]{5,12}$' then raise exception 'bad_question'; end if;
  return coalesce((
    select jsonb_agg(x order by ord) from (
      select jsonb_build_object(
        'id', s.id,
        'body', s.body,
        'final_answer', s.final_answer,
        'helpful', s.helpful,
        'created_at', s.created_at,
        'name', coalesce(p.display_name, 'A student'),
        'author_id', s.author_id,
        'mine', s.author_id = me,
        'voted', exists (select 1 from public.solution_votes v where v.solution_id = s.id and v.user_id = me),
        'reported', exists (select 1 from public.solution_reports r where r.solution_id = s.id and r.reporter_id = me),
        'hidden', s.hidden_at is not null,
        'hidden_reason', case when s.author_id = me then s.hidden_reason end
      ) as x,
      row_number() over (
        order by (s.author_id = me) desc,
          case when p_sort = 'newest' then 0 else s.helpful end desc,
          s.created_at desc
      ) as ord
      from public.question_solutions s
      left join public.community_profiles p on p.user_id = s.author_id
      where s.question_key = p_key and public.solution_visible(s, me)
      order by ord
      limit 100
    ) t
  ), '[]'::jsonb);
end;
$$;

-- {"nta:123": 3, ...} for up to 200 questions at once (only questions with at least one solution).
create or replace function public.question_solution_counts(p_keys text[]) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if coalesce(array_length(p_keys, 1), 0) > 200 then raise exception 'too_many_questions'; end if;
  return coalesce((
    select jsonb_object_agg(question_key, n) from (
      select s.question_key, count(*) as n
      from public.question_solutions s
      where s.question_key = any(p_keys) and public.solution_visible(s, me)
      group by s.question_key
    ) t
  ), '{}'::jsonb);
end;
$$;

-- Marks (or unmarks) a solution as helpful and returns its new count. Own solutions cannot be voted on.
create or replace function public.vote_solution(p_solution uuid, p_helpful boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s public.question_solutions;
  n integer;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public.is_suspended(me) then raise exception 'account_suspended'; end if;
  select * into s from public.question_solutions where id = p_solution;
  if s.id is null or not public.solution_visible(s, me) or s.hidden_at is not null then raise exception 'solution_not_found'; end if;
  if s.author_id = me then raise exception 'own_solution'; end if;
  if p_helpful then
    if (select count(*) from public.solution_votes where user_id = me and created_at > now() - interval '1 hour') >= 120 then
      raise exception 'voting_too_fast';
    end if;
    insert into public.solution_votes (solution_id, user_id) values (s.id, me) on conflict do nothing;
  else
    delete from public.solution_votes where solution_id = s.id and user_id = me;
  end if;
  update public.question_solutions set helpful = (select count(*) from public.solution_votes where solution_id = s.id)
    where id = s.id returning helpful into n;
  return n;
end;
$$;

-- The server records what was reported and who wrote it. Reports from 3 different students hide the
-- solution until a moderator decides. Reporting the same solution twice changes nothing.
create or replace function public.report_solution(p_solution uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r text := btrim(coalesce(p_reason, ''));
  s public.question_solutions;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public.is_suspended(me) then raise exception 'account_suspended'; end if;
  if char_length(r) < 3 or char_length(r) > 300 then raise exception 'report_bad_reason'; end if;
  select * into s from public.question_solutions where id = p_solution;
  if s.id is null or not public.solution_visible(s, me) then raise exception 'solution_not_found'; end if;
  if s.author_id = me then raise exception 'own_solution'; end if;
  if (select count(*) from public.solution_reports where reporter_id = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many_reports';
  end if;
  insert into public.solution_reports (solution_id, question_key, reporter_id, reported_user, reason, excerpt)
    values (s.id, s.question_key, me, s.author_id, r, left(s.body, 500))
    on conflict (solution_id, reporter_id) do nothing;
  if s.hidden_at is null and (select count(distinct reporter_id) from public.solution_reports where solution_id = s.id and status = 'open') >= 3 then
    update public.question_solutions
      set hidden_at = now(), hidden_reason = 'Hidden after reports from 3 students. A Learnivo moderator will review it.'
      where id = s.id;
  end if;
end;
$$;

-- The students this student has blocked (from solutions or a group), so they can unblock them later.
-- Names: their community name, else the name they use in a group both are in, else 'A student'.
create or replace function public.my_blocked_students() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', b.blocked_id,
      'name', coalesce(
        (select p.display_name from public.community_profiles p where p.user_id = b.blocked_id),
        (select m.display_name from public.group_members m where m.user_id = b.blocked_id and public.is_group_member(m.group_id) limit 1),
        'A student'),
      'blocked_at', b.created_at
    ) order by b.created_at desc), '[]'::jsonb)
  from public.user_blocks b
  where b.blocker_id = auth.uid();
$$;

-- ---------- Moderators ----------

alter table public.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check
  check (action in ('remove_content', 'resolve_report', 'suspend_user', 'lift_suspension', 'freeze_group', 'unfreeze_group',
                    'accept_appeal', 'decline_appeal', 'remove_solution', 'keep_solution'));

create or replace function public.admin_solution_reports(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_platform_admin();
  return coalesce((
    select jsonb_agg(x order by (x ->> 'created_at') desc) from (
      select jsonb_build_object(
        'id', r.id,
        'created_at', r.created_at,
        'status', r.status,
        'reason', r.reason,
        'excerpt', r.excerpt,
        'question_key', r.question_key,
        'solution_id', r.solution_id,
        'solution_hidden', coalesce((select s.hidden_at is not null from public.question_solutions s where s.id = r.solution_id), false),
        'reports_on_solution', (select count(*) from public.solution_reports o where o.solution_id = r.solution_id and r.solution_id is not null),
        'reported_user', r.reported_user,
        'reported_name', coalesce((select p.display_name from public.community_profiles p where p.user_id = r.reported_user), 'A former student'),
        'reported_suspended', coalesce(public.is_suspended(r.reported_user), false),
        'reports_against_user', (select count(*) from public.solution_reports o where o.reported_user = r.reported_user and r.reported_user is not null)
      ) as x
      from public.solution_reports r
      where r.status = case when p_status = 'resolved' then 'resolved' else 'open' end
      order by r.created_at desc limit 200
    ) t
  ), '[]'::jsonb);
end;
$$;

-- Removes the reported solution (if its author has not already) and closes every open report about it.
create or replace function public.admin_remove_solution(p_report uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_platform_admin();
  r public.solution_reports;
begin
  select * into r from public.solution_reports where id = p_report;
  if r.id is null then raise exception 'report_not_found'; end if;
  insert into public.moderation_actions (admin_id, action, target_user, report_id, reason)
    values (me, 'remove_solution', r.reported_user, r.id, btrim(p_reason));
  update public.solution_reports set status = 'resolved', resolved_at = now()
    where status = 'open' and (id = r.id or (r.solution_id is not null and solution_id = r.solution_id));
  if r.solution_id is not null then delete from public.question_solutions where id = r.solution_id; end if;
end;
$$;

-- Keeps the solution (shows it again if reports had hidden it) and closes every open report about it.
create or replace function public.admin_keep_solution(p_report uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_platform_admin();
  r public.solution_reports;
begin
  select * into r from public.solution_reports where id = p_report;
  if r.id is null then raise exception 'report_not_found'; end if;
  insert into public.moderation_actions (admin_id, action, target_user, report_id, reason)
    values (me, 'keep_solution', r.reported_user, r.id, btrim(p_reason));
  update public.solution_reports set status = 'resolved', resolved_at = now()
    where status = 'open' and (id = r.id or (r.solution_id is not null and solution_id = r.solution_id));
  if r.solution_id is not null then
    update public.question_solutions set hidden_at = null, hidden_reason = null where id = r.solution_id;
  end if;
end;
$$;

-- Same as 20261209130000, plus reported solutions.
create or replace function public.moderator_alerts() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_platform_admin() then return null; end if;
  return jsonb_build_object(
    'open_reports', (select count(*) from public.group_reports where status = 'open'),
    'open_solution_reports', (select count(*) from public.solution_reports where status = 'open'),
    'open_appeals', (select count(*) from public.suspension_appeals where status = 'open'),
    'open_feedback', (select count(*) from public.feedback_reports where status = 'open' and kind <> 'rating'),
    'oldest_waiting', least(
      (select min(created_at) from public.group_reports where status = 'open'),
      (select min(created_at) from public.solution_reports where status = 'open'),
      (select min(created_at) from public.suspension_appeals where status = 'open'))
  );
end;
$$;

-- Same as 20261209120000, plus solution numbers.
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_platform_admin();
  return jsonb_build_object(
    'groups', (select count(*) from public.study_groups),
    'frozen_groups', (select count(*) from public.study_groups where suspended_at is not null),
    'memberships', (select count(*) from public.group_members),
    'shared_items', (select count(*) from public.group_items),
    'posts', (select count(*) from public.group_posts),
    'posts_last_day', (select count(*) from public.group_posts where created_at > now() - interval '1 day'),
    'open_reports', (select count(*) from public.group_reports where status = 'open'),
    'open_appeals', (select count(*) from public.suspension_appeals where status = 'open'),
    'suspended_accounts', (select count(*) from public.user_suspensions where until is null or until > now()),
    'solutions', (select count(*) from public.question_solutions),
    'solutions_last_day', (select count(*) from public.question_solutions where created_at > now() - interval '1 day'),
    'open_solution_reports', (select count(*) from public.solution_reports where status = 'open')
  );
end;
$$;

-- ---------- Who may call what ----------

revoke all on function public.set_community_name(text) from public, anon;
revoke all on function public.post_solution(text, text, text) from public, anon;
revoke all on function public.delete_my_solution(uuid) from public, anon;
revoke all on function public.question_solutions_for(text, text) from public, anon;
revoke all on function public.question_solution_counts(text[]) from public, anon;
revoke all on function public.vote_solution(uuid, boolean) from public, anon;
revoke all on function public.report_solution(uuid, text) from public, anon;
revoke all on function public.my_blocked_students() from public, anon;
revoke all on function public.admin_solution_reports(text) from public, anon;
revoke all on function public.admin_remove_solution(uuid, text) from public, anon;
revoke all on function public.admin_keep_solution(uuid, text) from public, anon;
revoke all on function public.moderator_alerts() from public, anon;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.set_community_name(text) to authenticated;
grant execute on function public.post_solution(text, text, text) to authenticated;
grant execute on function public.delete_my_solution(uuid) to authenticated;
grant execute on function public.question_solutions_for(text, text) to authenticated;
grant execute on function public.question_solution_counts(text[]) to authenticated;
grant execute on function public.vote_solution(uuid, boolean) to authenticated;
grant execute on function public.report_solution(uuid, text) to authenticated;
grant execute on function public.my_blocked_students() to authenticated;
grant execute on function public.admin_solution_reports(text) to authenticated;
grant execute on function public.admin_remove_solution(uuid, text) to authenticated;
grant execute on function public.admin_keep_solution(uuid, text) to authenticated;
grant execute on function public.moderator_alerts() to authenticated;
grant execute on function public.admin_overview() to authenticated;
