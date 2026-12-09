-- Group discussion and platform moderation (V2.0).
-- 1. A text-only discussion inside each private group (posts and one level of replies), with
--    server-side posting limits.
-- 2. Reports can point at a post, keep a short excerpt of what was reported, and reach Learnivo's
--    own moderators as well as the group owner.
-- 3. Platform moderators (rows in platform_admins, added only with the service key) work through
--    functions that check the role and write every action to moderation_actions. They get no
--    blanket read access to groups: only reported content is returned to them.
-- 4. Moderators can suspend an account from groups, or freeze a whole group (read-only).
-- Additive only: no existing rows or columns are removed.

-- ---------- Roles and suspensions ----------

create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text not null default '' check (char_length(note) <= 200),
  added_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
-- No policies: nobody can read or change this table through the API. Use the service key.

create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;
revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

create table if not exists public.user_suspensions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  until timestamptz,
  created_at timestamptz not null default now()
);
alter table public.user_suspensions enable row level security;
drop policy if exists "suspensions: own read" on public.user_suspensions;
create policy "suspensions: own read" on public.user_suspensions for select to authenticated using (user_id = auth.uid());

create or replace function public.is_suspended(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_suspensions where user_id = uid and (until is null or until > now()));
$$;
revoke all on function public.is_suspended(uuid) from public, anon, authenticated;

alter table public.study_groups add column if not exists suspended_at timestamptz;
alter table public.study_groups add column if not exists suspended_reason text check (suspended_reason is null or char_length(suspended_reason) <= 500);

create or replace function public.is_group_frozen(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.study_groups where id = gid and suspended_at is not null);
$$;
revoke all on function public.is_group_frozen(uuid) from public, anon, authenticated;

-- ---------- Discussion ----------

create table if not exists public.group_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups (id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.group_posts (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists group_posts_group on public.group_posts (group_id, created_at desc);
create index if not exists group_posts_author on public.group_posts (author_id, created_at desc);
create index if not exists group_posts_parent on public.group_posts (parent_id);

alter table public.group_posts enable row level security;
drop policy if exists "posts: members read" on public.group_posts;
create policy "posts: members read" on public.group_posts for select to authenticated using (public.is_group_member(group_id));
drop policy if exists "posts: members post as themselves" on public.group_posts;
create policy "posts: members post as themselves" on public.group_posts for insert to authenticated
  with check (author_id = auth.uid() and public.is_group_member(group_id));
drop policy if exists "posts: author or owner removes" on public.group_posts;
create policy "posts: author or owner removes" on public.group_posts for delete to authenticated
  using (author_id = auth.uid() or public.is_group_owner(group_id));
-- No update policy: posts cannot be edited after sending, so a report always matches what was said.

create or replace function public.group_posts_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  total int;
begin
  if public.is_suspended(new.author_id) then raise exception 'account_suspended'; end if;
  if public.is_group_frozen(new.group_id) then raise exception 'group_frozen'; end if;
  new.body := btrim(new.body);
  new.created_at := now();
  if new.parent_id is not null and not exists (
    select 1 from public.group_posts p where p.id = new.parent_id and p.group_id = new.group_id and p.parent_id is null
  ) then
    raise exception 'bad_parent';
  end if;
  if (select count(*) from public.group_posts where author_id = new.author_id and created_at > now() - interval '1 minute') >= 6 then
    raise exception 'posting_too_fast';
  end if;
  if (select count(*) from public.group_posts where author_id = new.author_id and created_at > now() - interval '1 day') >= 200 then
    raise exception 'posting_daily_limit';
  end if;
  if exists (
    select 1 from public.group_posts
    where group_id = new.group_id and author_id = new.author_id and body = new.body and created_at > now() - interval '10 minutes'
  ) then
    raise exception 'duplicate_post';
  end if;
  -- Keep at most 2,000 posts per group: the oldest go first.
  select count(*) into total from public.group_posts where group_id = new.group_id;
  if total >= 2000 then
    delete from public.group_posts where id in (
      select id from public.group_posts where group_id = new.group_id and id is distinct from new.parent_id
      order by created_at asc limit total - 1999
    );
  end if;
  return new;
end;
$$;
revoke all on function public.group_posts_guard() from public, anon, authenticated;
drop trigger if exists group_posts_guard on public.group_posts;
create trigger group_posts_guard before insert on public.group_posts
  for each row execute function public.group_posts_guard();

-- Shared items: same rules as before, plus suspensions and frozen groups.
create or replace function public.group_items_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if public.is_suspended(new.author_id) then raise exception 'account_suspended'; end if;
    if public.is_group_frozen(new.group_id) then raise exception 'group_frozen'; end if;
    if (select count(*) from public.group_items where group_id = new.group_id) >= 200 then
      raise exception 'group_items_full' using errcode = 'check_violation';
    end if;
    new.created_at := now(); -- the server decides, so items cannot be pinned with a future date
  end if;
  if tg_op = 'UPDATE' then
    if public.is_suspended(old.author_id) then raise exception 'account_suspended'; end if;
    if public.is_group_frozen(old.group_id) then raise exception 'group_frozen'; end if;
    new.group_id := old.group_id; -- items cannot move between groups
    new.author_id := old.author_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- A suspended account can neither create nor join groups.
create or replace function public.group_members_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_suspended(new.user_id) then raise exception 'account_suspended'; end if;
  if public.is_group_frozen(new.group_id) then raise exception 'group_frozen'; end if;
  return new;
end;
$$;
revoke all on function public.group_members_guard() from public, anon, authenticated;
drop trigger if exists group_members_guard on public.group_members;
create trigger group_members_guard before insert on public.group_members
  for each row execute function public.group_members_guard();

-- ---------- Reports ----------

alter table public.group_reports add column if not exists post_id uuid references public.group_posts (id) on delete set null;
alter table public.group_reports add column if not exists excerpt text not null default '' check (char_length(excerpt) <= 600);
alter table public.group_reports add column if not exists reported_user uuid references auth.users (id) on delete set null;
alter table public.group_reports add column if not exists resolved_by text check (resolved_by is null or resolved_by in ('owner', 'moderator'));
alter table public.group_reports add column if not exists resolved_at timestamptz;
create index if not exists group_reports_status on public.group_reports (status, created_at desc);

drop policy if exists "reports: members report" on public.group_reports;
create policy "reports: members report" on public.group_reports for insert to authenticated
  with check (
    reporter_id = auth.uid() and status = 'open' and public.is_group_member(group_id)
    and (item_id is null or exists (select 1 from public.group_items i where i.id = item_id and i.group_id = group_reports.group_id))
    and (post_id is null or exists (select 1 from public.group_posts p where p.id = post_id and p.group_id = group_reports.group_id))
  );

-- The server, not the reporter, records what was reported and who wrote it.
create or replace function public.group_reports_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.group_reports where reporter_id = new.reporter_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many_reports';
  end if;
  new.status := 'open';
  new.created_at := now();
  new.resolved_by := null;
  new.resolved_at := null;
  new.excerpt := '';
  new.reported_user := null;
  if new.post_id is not null then
    select left(p.body, 500), p.author_id into new.excerpt, new.reported_user from public.group_posts p where p.id = new.post_id;
  elsif new.item_id is not null then
    select left(i.title, 200), i.author_id into new.excerpt, new.reported_user from public.group_items i where i.id = new.item_id;
  end if;
  new.excerpt := coalesce(new.excerpt, '');
  return new;
end;
$$;
revoke all on function public.group_reports_guard() from public, anon, authenticated;
drop trigger if exists group_reports_guard on public.group_reports;
create trigger group_reports_guard before insert on public.group_reports
  for each row execute function public.group_reports_guard();

create or replace function public.resolve_group_report(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  gid uuid;
begin
  select group_id into gid from public.group_reports where id = p_report;
  if gid is null or not public.is_group_owner(gid) then raise exception 'not_owner'; end if;
  update public.group_reports set status = 'resolved', resolved_by = 'owner', resolved_at = now() where id = p_report and status = 'open';
end;
$$;

-- ---------- Moderator actions ----------

create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('remove_content', 'resolve_report', 'suspend_user', 'lift_suspension', 'freeze_group', 'unfreeze_group')),
  group_id uuid,
  target_user uuid,
  report_id uuid,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  created_at timestamptz not null default now()
);
create index if not exists moderation_actions_time on public.moderation_actions (created_at desc);
alter table public.moderation_actions enable row level security;
-- No policies: read and written only by the functions below.

create or replace function public.require_platform_admin() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_platform_admin() then raise exception 'not_moderator'; end if;
  return auth.uid();
end;
$$;
revoke all on function public.require_platform_admin() from public, anon, authenticated;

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
    'suspended_accounts', (select count(*) from public.user_suspensions where until is null or until > now())
  );
end;
$$;

-- Reports with what was reported. Names are the display names chosen for that group; no emails.
create or replace function public.admin_reports(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_platform_admin();
  return coalesce((
    select jsonb_agg(x order by (x ->> 'created_at') desc) from (
      select jsonb_build_object(
        'id', r.id,
        'created_at', r.created_at,
        'status', r.status,
        'resolved_by', r.resolved_by,
        'reason', r.reason,
        'excerpt', r.excerpt,
        'kind', case when r.post_id is not null then 'post' when r.item_id is not null then 'item' else 'removed' end,
        'post_id', r.post_id,
        'item_id', r.item_id,
        'group_id', r.group_id,
        'group_name', g.name,
        'group_frozen', g.suspended_at is not null,
        'reported_user', r.reported_user,
        'reported_name', coalesce((select m.display_name from public.group_members m where m.group_id = r.group_id and m.user_id = r.reported_user), 'A former member'),
        'reported_suspended', coalesce(public.is_suspended(r.reported_user), false),
        'reporter_name', coalesce((select m.display_name from public.group_members m where m.group_id = r.group_id and m.user_id = r.reporter_id), 'A former member'),
        'reports_against_user', (select count(*) from public.group_reports o where o.reported_user = r.reported_user and r.reported_user is not null)
      ) as x
      from public.group_reports r join public.study_groups g on g.id = r.group_id
      where r.status = case when p_status = 'resolved' then 'resolved' else 'open' end
      order by r.created_at desc limit 200
    ) t
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_resolve_report(p_report uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_platform_admin();
  r public.group_reports;
begin
  select * into r from public.group_reports where id = p_report;
  if r.id is null then raise exception 'report_not_found'; end if;
  update public.group_reports set status = 'resolved', resolved_by = 'moderator', resolved_at = now() where id = p_report;
  insert into public.moderation_actions (admin_id, action, group_id, target_user, report_id, reason)
    values (me, 'resolve_report', r.group_id, r.reported_user, r.id, btrim(p_reason));
end;
$$;

-- Removes the reported post or shared item and closes the report.
create or replace function public.admin_remove_content(p_report uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_platform_admin();
  r public.group_reports;
begin
  select * into r from public.group_reports where id = p_report;
  if r.id is null then raise exception 'report_not_found'; end if;
  insert into public.moderation_actions (admin_id, action, group_id, target_user, report_id, reason)
    values (me, 'remove_content', r.group_id, r.reported_user, r.id, btrim(p_reason));
  if r.post_id is not null then delete from public.group_posts where id = r.post_id; end if;
  if r.item_id is not null then delete from public.group_items where id = r.item_id; end if;
  update public.group_reports set status = 'resolved', resolved_by = 'moderator', resolved_at = now() where id = p_report;
end;
$$;

-- p_days null means until a moderator lifts it. Moderators cannot be suspended.
create or replace function public.admin_suspend_user(p_user uuid, p_days int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_platform_admin();
begin
  if p_user is null or not exists (select 1 from auth.users where id = p_user) then raise exception 'user_not_found'; end if;
  if exists (select 1 from public.platform_admins where user_id = p_user) then raise exception 'cannot_suspend_moderator'; end if;
  if p_days is not null and (p_days < 1 or p_days > 365) then raise exception 'bad_days'; end if;
  insert into public.user_suspensions (user_id, reason, until)
    values (p_user, btrim(p_reason), case when p_days is null then null else now() + make_interval(days => p_days) end)
    on conflict (user_id) do update set reason = excluded.reason, until = excluded.until, created_at = now();
  insert into public.moderation_actions (admin_id, action, target_user, reason) values (me, 'suspend_user', p_user, btrim(p_reason));
end;
$$;

create or replace function public.admin_lift_suspension(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_platform_admin();
begin
  insert into public.moderation_actions (admin_id, action, target_user, reason) values (me, 'lift_suspension', p_user, btrim(p_reason));
  delete from public.user_suspensions where user_id = p_user;
end;
$$;

-- A frozen group can still be read by its members, but nothing new can be posted, shared or joined.
create or replace function public.admin_freeze_group(p_group uuid, p_freeze boolean, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_platform_admin();
begin
  if not exists (select 1 from public.study_groups where id = p_group) then raise exception 'group_not_found'; end if;
  insert into public.moderation_actions (admin_id, action, group_id, reason)
    values (me, case when p_freeze then 'freeze_group' else 'unfreeze_group' end, p_group, btrim(p_reason));
  update public.study_groups
    set suspended_at = case when p_freeze then now() else null end,
        suspended_reason = case when p_freeze then btrim(p_reason) else null end
    where id = p_group;
end;
$$;

create or replace function public.admin_suspended() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_platform_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', s.user_id, 'reason', s.reason, 'until', s.until, 'created_at', s.created_at,
      'name', coalesce((select m.display_name from public.group_members m where m.user_id = s.user_id order by m.joined_at limit 1), 'No group name')
    ) order by s.created_at desc)
    from public.user_suspensions s where s.until is null or s.until > now()
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_actions() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_platform_admin();
  return coalesce((
    select jsonb_agg(x) from (
      select jsonb_build_object(
        'id', a.id, 'action', a.action, 'reason', a.reason, 'created_at', a.created_at,
        'group_name', (select g.name from public.study_groups g where g.id = a.group_id),
        'by_me', a.admin_id = auth.uid()
      ) as x
      from public.moderation_actions a order by a.created_at desc limit 100
    ) t
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_overview() from public, anon;
revoke all on function public.admin_reports(text) from public, anon;
revoke all on function public.admin_resolve_report(uuid, text) from public, anon;
revoke all on function public.admin_remove_content(uuid, text) from public, anon;
revoke all on function public.admin_suspend_user(uuid, int, text) from public, anon;
revoke all on function public.admin_lift_suspension(uuid, text) from public, anon;
revoke all on function public.admin_freeze_group(uuid, boolean, text) from public, anon;
revoke all on function public.admin_suspended() from public, anon;
revoke all on function public.admin_actions() from public, anon;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_reports(text) to authenticated;
grant execute on function public.admin_resolve_report(uuid, text) to authenticated;
grant execute on function public.admin_remove_content(uuid, text) to authenticated;
grant execute on function public.admin_suspend_user(uuid, int, text) to authenticated;
grant execute on function public.admin_lift_suspension(uuid, text) to authenticated;
grant execute on function public.admin_freeze_group(uuid, boolean, text) to authenticated;
grant execute on function public.admin_suspended() to authenticated;
grant execute on function public.admin_actions() to authenticated;
