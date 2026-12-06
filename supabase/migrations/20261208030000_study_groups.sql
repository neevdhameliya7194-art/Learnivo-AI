-- Private study groups (V2.0), invite-only.
-- Students share copies of their notes, quizzes and flashcard decks with a small group. There is no
-- public discovery, no open discussion feed and no direct messages. The group owner moderates
-- (removes shared items and members, resolves reports); any member can report an item and block
-- another student (their items are hidden for the blocker). Members see each other only by the
-- display name chosen for that group, never by email.
-- Additive only. Groups are switched off in the public app until the owner of Learnivo approves it.

-- ---------- Tables ----------

create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  description text not null default '' check (char_length(description) <= 300),
  owner_id uuid not null references auth.users (id) on delete cascade,
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user on public.group_members (user_id);

create table if not exists public.group_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups (id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('note', 'quiz', 'deck')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  payload jsonb not null check (pg_column_size(payload) <= 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists group_items_group on public.group_items (group_id, created_at desc);

create table if not exists public.group_reports (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups (id) on delete cascade,
  item_id uuid references public.group_items (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);
create index if not exists group_reports_group on public.group_reports (group_id, status);

create table if not exists public.user_blocks (
  blocker_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- Failed invite-code attempts, to stop guessing codes. Nobody can read it except the functions below.
create table if not exists public.group_join_failures (
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists group_join_failures_user on public.group_join_failures (user_id, at);

-- ---------- Membership checks (security definer so policies do not recurse) ----------

create or replace function public.is_group_member(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid());
$$;

create or replace function public.is_group_owner(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid() and role = 'owner');
$$;

revoke all on function public.is_group_member(uuid) from public, anon;
revoke all on function public.is_group_owner(uuid) from public, anon;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_owner(uuid) to authenticated;

-- ---------- Row level security ----------

alter table public.study_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_items enable row level security;
alter table public.group_reports enable row level security;
alter table public.user_blocks enable row level security;
alter table public.group_join_failures enable row level security;

-- Groups: visible to members; only the owner can delete (everything else goes through functions).
create policy "groups: members read" on public.study_groups for select to authenticated using (public.is_group_member(id));
create policy "groups: owner deletes" on public.study_groups for delete to authenticated using (owner_id = auth.uid());

-- Members: visible to fellow members. A member can leave; the owner can remove members. Nobody can
-- add rows directly (joining needs a valid invite code) or change roles.
create policy "members: members read" on public.group_members for select to authenticated using (public.is_group_member(group_id));
create policy "members: leave or be removed" on public.group_members for delete to authenticated
  using (role = 'member' and (user_id = auth.uid() or public.is_group_owner(group_id)));

-- Shared items: members read; authors add and edit their own; authors or the owner remove.
create policy "items: members read" on public.group_items for select to authenticated using (public.is_group_member(group_id));
create policy "items: members share as themselves" on public.group_items for insert to authenticated
  with check (author_id = auth.uid() and public.is_group_member(group_id));
create policy "items: authors edit own" on public.group_items for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid() and public.is_group_member(group_id));
create policy "items: author or owner removes" on public.group_items for delete to authenticated
  using (author_id = auth.uid() or public.is_group_owner(group_id));

-- Reports: any member can report an item of their group; the reporter and the group owner can read it.
create policy "reports: members report" on public.group_reports for insert to authenticated
  with check (
    reporter_id = auth.uid() and status = 'open' and public.is_group_member(group_id)
    and (item_id is null or exists (select 1 from public.group_items i where i.id = item_id and i.group_id = group_reports.group_id))
  );
create policy "reports: reporter and owner read" on public.group_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_group_owner(group_id));

-- Blocks: private to the student who blocks.
create policy "blocks: own" on public.user_blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- Limits: at most 200 shared items per group; edits refresh updated_at.
create or replace function public.group_items_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.group_items where group_id = new.group_id) >= 200 then
    raise exception 'group_items_full' using errcode = 'check_violation';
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
drop trigger if exists group_items_guard on public.group_items;
create trigger group_items_guard before insert or update on public.group_items
  for each row execute function public.group_items_guard();

-- ---------- Functions students call ----------

-- 8 characters from 32 easily read symbols (no 0/O, 1/I), from the random part of a v4 UUID.
create or replace function public.new_invite_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  idx int[] := array[0, 1, 2, 3, 4, 5, 10, 11];
  code text := '';
  i int;
begin
  foreach i in array idx loop
    code := code || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
  end loop;
  return code;
end;
$$;
revoke all on function public.new_invite_code() from public, anon, authenticated;

create or replace function public.create_study_group(p_name text, p_description text, p_display_name text)
returns public.study_groups
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  g public.study_groups;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from public.study_groups where owner_id = me) >= 10 then
    raise exception 'too_many_groups';
  end if;
  for attempt in 1..5 loop
    begin
      insert into public.study_groups (name, description, owner_id, invite_code)
      values (btrim(p_name), coalesce(btrim(p_description), ''), me, public.new_invite_code())
      returning * into g;
      exit;
    exception when unique_violation then
      if attempt = 5 then raise; end if;
    end;
  end loop;
  insert into public.group_members (group_id, user_id, display_name, role) values (g.id, me, btrim(p_display_name), 'owner');
  return g;
end;
$$;

-- Returns the group id, or null for a wrong code (recorded; 20 wrong codes in an hour locks joining
-- for that student until the hour has passed). Groups hold at most 50 members.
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
  if exists (select 1 from public.group_members where group_id = gid and user_id = me) then return gid; end if;
  if (select count(*) from public.group_members where group_id = gid) >= 50 then raise exception 'group_full'; end if;
  if (select count(*) from public.group_members where user_id = me) >= 20 then raise exception 'too_many_memberships'; end if;
  insert into public.group_members (group_id, user_id, display_name, role) values (gid, me, btrim(p_display_name), 'member');
  return gid;
end;
$$;

-- The owner can replace the invite code (old code stops working; members stay).
create or replace function public.regenerate_group_invite(p_group uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  code text;
begin
  if not public.is_group_owner(p_group) then raise exception 'not_owner'; end if;
  for attempt in 1..5 loop
    begin
      code := public.new_invite_code();
      update public.study_groups set invite_code = code where id = p_group;
      return code;
    exception when unique_violation then
      if attempt = 5 then raise; end if;
    end;
  end loop;
  return null;
end;
$$;

create or replace function public.resolve_group_report(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  gid uuid;
begin
  select group_id into gid from public.group_reports where id = p_report;
  if gid is null or not public.is_group_owner(gid) then raise exception 'not_owner'; end if;
  update public.group_reports set status = 'resolved' where id = p_report;
end;
$$;

revoke all on function public.create_study_group(text, text, text) from public, anon;
revoke all on function public.join_study_group(text, text) from public, anon;
revoke all on function public.regenerate_group_invite(uuid) from public, anon;
revoke all on function public.resolve_group_report(uuid) from public, anon;
grant execute on function public.create_study_group(text, text, text) to authenticated;
grant execute on function public.join_study_group(text, text) to authenticated;
grant execute on function public.regenerate_group_invite(uuid) to authenticated;
grant execute on function public.resolve_group_report(uuid) to authenticated;
