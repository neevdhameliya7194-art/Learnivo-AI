-- Study groups: moderation fixes from the code review of 2026-12-07 (study groups are still switched
-- off in the app). Additive: no rows are deleted and no columns are dropped.
--
-- 1. Removing a reported item keeps the report as a moderation record (item_id becomes null) instead
--    of deleting it with the item.
-- 2. A member removed by the owner cannot simply rejoin with the code: the removal is recorded in
--    group_bans until the owner allows them back.
-- 3. Shared items get their creation time from the server, so nobody can pin an item to the top by
--    sending a future date.

-- 1 ----------------------------------------------------------------------------------------------
alter table public.group_reports drop constraint if exists group_reports_item_id_fkey;
alter table public.group_reports
  add constraint group_reports_item_id_fkey foreign key (item_id) references public.group_items (id) on delete set null;

-- 2 ----------------------------------------------------------------------------------------------
create table if not exists public.group_bans (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  banned_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.group_bans enable row level security;
drop policy if exists "bans: owner reads" on public.group_bans;
create policy "bans: owner reads" on public.group_bans for select to authenticated using (public.is_group_owner(group_id));
drop policy if exists "bans: owner lifts" on public.group_bans;
create policy "bans: owner lifts" on public.group_bans for delete to authenticated using (public.is_group_owner(group_id));
-- No insert or update policies: only the trigger below records removals.

create or replace function public.group_member_removed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Only when the owner removes someone else. Leaving, account deletion (no auth.uid()) and the
  -- whole group being deleted (the group row is already gone) record nothing.
  if auth.uid() is not null and old.user_id <> auth.uid()
     and exists (select 1 from public.study_groups g where g.id = old.group_id and g.owner_id = auth.uid()) then
    insert into public.group_bans (group_id, user_id, display_name)
      values (old.group_id, old.user_id, old.display_name)
      on conflict (group_id, user_id) do nothing;
  end if;
  return old;
end;
$$;
revoke all on function public.group_member_removed() from public, anon, authenticated;
drop trigger if exists group_member_removed on public.group_members;
create trigger group_member_removed after delete on public.group_members
  for each row execute function public.group_member_removed();

-- Same as before, plus the removal check.
create or replace function public.join_study_group(p_code text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  gid uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from public.group_join_failures where user_id = me and at > now() - interval '1 hour') >= 20 then
    raise exception 'too_many_attempts';
  end if;
  select id into gid from public.study_groups where invite_code = upper(btrim(p_code));
  if gid is null then
    insert into public.group_join_failures (user_id) values (me);
    delete from public.group_join_failures where at < now() - interval '1 day';
    return null;
  end if;
  if exists (select 1 from public.group_bans where group_id = gid and user_id = me) then
    raise exception 'removed_from_group';
  end if;
  if exists (select 1 from public.group_members where group_id = gid and user_id = me) then return gid; end if;
  if (select count(*) from public.group_members where group_id = gid) >= 50 then raise exception 'group_full'; end if;
  if (select count(*) from public.group_members where user_id = me) >= 20 then raise exception 'too_many_memberships'; end if;
  insert into public.group_members (group_id, user_id, display_name, role) values (gid, me, btrim(p_display_name), 'member');
  return gid;
end;
$$;
revoke all on function public.join_study_group(text, text) from public, anon;
grant execute on function public.join_study_group(text, text) to authenticated;

-- 3 ----------------------------------------------------------------------------------------------
create or replace function public.group_items_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.group_items where group_id = new.group_id) >= 200 then
      raise exception 'group_items_full' using errcode = 'check_violation';
    end if;
    new.created_at := now(); -- the server decides, so items cannot be pinned with a future date
  end if;
  if tg_op = 'UPDATE' then
    new.group_id := old.group_id; -- items cannot move between groups
    new.author_id := old.author_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
