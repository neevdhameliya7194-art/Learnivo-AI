-- Appeals against a suspension, and a waiting-work count for moderators (V2.0).
-- 1. A suspended student can send one appeal per suspension from inside the app. They can read
--    their own appeal and the moderators' reply; nobody else can.
-- 2. Moderators list appeals and accept (which lifts the suspension) or decline, always with a
--    written reply that the student sees. Both are written to the moderation record.
-- 3. moderator_alerts() tells a moderator how many reports and appeals are waiting, so the app can
--    show it without them opening the console. It returns null for everyone else.
-- Additive only: no existing rows or columns are removed.

create table if not exists public.suspension_appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Which suspension this is about (user_suspensions.created_at changes when an account is suspended again).
  suspension_created_at timestamptz not null,
  suspension_reason text not null,
  message text not null check (char_length(btrim(message)) between 20 and 1000),
  status text not null default 'open' check (status in ('open', 'accepted', 'declined')),
  reply text check (reply is null or char_length(btrim(reply)) between 3 and 500),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, suspension_created_at)
);
create index if not exists suspension_appeals_status on public.suspension_appeals (status, created_at);
alter table public.suspension_appeals enable row level security;
drop policy if exists "appeals: own read" on public.suspension_appeals;
create policy "appeals: own read" on public.suspension_appeals for select to authenticated using (user_id = auth.uid());
-- No insert, update or delete policies: appeals are written only by the functions below.

-- The record gains two kinds of action.
alter table public.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check
  check (action in ('remove_content', 'resolve_report', 'suspend_user', 'lift_suspension', 'freeze_group', 'unfreeze_group', 'accept_appeal', 'decline_appeal'));

create or replace function public.submit_appeal(p_message text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s public.user_suspensions%rowtype;
  new_id uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into s from public.user_suspensions where user_id = me and (until is null or until > now());
  if not found then raise exception 'not_suspended'; end if;
  if p_message is null or char_length(btrim(p_message)) < 20 or char_length(btrim(p_message)) > 1000 then raise exception 'appeal_bad_message'; end if;
  if exists (select 1 from public.suspension_appeals where user_id = me and suspension_created_at = s.created_at) then raise exception 'appeal_exists'; end if;
  insert into public.suspension_appeals (user_id, suspension_created_at, suspension_reason, message)
    values (me, s.created_at, s.reason, btrim(p_message)) returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.submit_appeal(text) from public, anon;
grant execute on function public.submit_appeal(text) to authenticated;

-- Appeals for moderators. Names are the display names chosen in groups; no emails.
create or replace function public.admin_appeals(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_platform_admin();
  return coalesce((
    select jsonb_agg(x) from (
      select jsonb_build_object(
        'id', a.id, 'user_id', a.user_id, 'message', a.message, 'status', a.status, 'reply', a.reply,
        'created_at', a.created_at, 'decided_at', a.decided_at, 'suspension_reason', a.suspension_reason,
        'name', coalesce((select m.display_name from public.group_members m where m.user_id = a.user_id order by m.joined_at limit 1), 'No group name'),
        'still_suspended', exists (select 1 from public.user_suspensions s where s.user_id = a.user_id and s.created_at = a.suspension_created_at and (s.until is null or s.until > now())),
        'until', (select s.until from public.user_suspensions s where s.user_id = a.user_id and s.created_at = a.suspension_created_at),
        -- True when the moderator reading this is the one who suspended the account, so the app can
        -- ask them to leave the decision to someone else where possible.
        'suspended_by_me', coalesce((select m.admin_id = auth.uid() from public.moderation_actions m
          where m.action = 'suspend_user' and m.target_user = a.user_id and m.created_at <= a.created_at
          order by m.created_at desc limit 1), false)
      ) as x
      from public.suspension_appeals a
      where (p_status = 'open' and a.status = 'open') or (p_status <> 'open' and a.status <> 'open')
      order by case when a.status = 'open' then a.created_at end asc, a.decided_at desc
      limit 100
    ) t
  ), '[]'::jsonb);
end;
$$;

-- Accepting lifts the suspension the appeal was about. The reply is shown to the student.
create or replace function public.admin_decide_appeal(p_appeal uuid, p_accept boolean, p_reply text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_platform_admin();
  a public.suspension_appeals%rowtype;
begin
  select * into a from public.suspension_appeals where id = p_appeal for update;
  if not found then raise exception 'appeal_not_found'; end if;
  if a.status <> 'open' then raise exception 'appeal_decided'; end if;
  if p_reply is null or char_length(btrim(p_reply)) < 3 then raise exception 'appeal_bad_reply'; end if;
  update public.suspension_appeals
    set status = case when p_accept then 'accepted' else 'declined' end, reply = left(btrim(p_reply), 500), decided_at = now()
    where id = p_appeal;
  insert into public.moderation_actions (admin_id, action, target_user, reason)
    values (me, case when p_accept then 'accept_appeal' else 'decline_appeal' end, a.user_id, left(btrim(p_reply), 500));
  if p_accept then
    delete from public.user_suspensions where user_id = a.user_id and created_at = a.suspension_created_at;
  end if;
end;
$$;

-- Waiting work for a moderator; null for everyone else (no error, so the app can ask quietly).
create or replace function public.moderator_alerts() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_platform_admin() then return null; end if;
  return jsonb_build_object(
    'open_reports', (select count(*) from public.group_reports where status = 'open'),
    'open_appeals', (select count(*) from public.suspension_appeals where status = 'open'),
    'oldest_waiting', least(
      (select min(created_at) from public.group_reports where status = 'open'),
      (select min(created_at) from public.suspension_appeals where status = 'open'))
  );
end;
$$;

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
    'suspended_accounts', (select count(*) from public.user_suspensions where until is null or until > now())
  );
end;
$$;

revoke all on function public.admin_appeals(text) from public, anon;
revoke all on function public.admin_decide_appeal(uuid, boolean, text) from public, anon;
revoke all on function public.moderator_alerts() from public, anon;
grant execute on function public.admin_appeals(text) to authenticated;
grant execute on function public.admin_decide_appeal(uuid, boolean, text) to authenticated;
grant execute on function public.moderator_alerts() to authenticated;
