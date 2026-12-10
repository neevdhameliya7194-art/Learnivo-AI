-- Security review 2026-12-10 (docs/TEST_REPORT.md §4a). Additive: new functions, triggers and
-- policies; no data is removed except unused storage-upload policies.

-- ---------- 1. A record's key can't change ----------
-- Changing `collection` on an existing row skipped the XP checks (rename a "note" holding
-- amount 1,000,000 to "xp") and the 5 MB document cap. The app never changes a key.
create or replace function public.sync_records_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.user_id <> old.user_id or new.collection <> old.collection or new.id <> old.id) then
    raise exception 'sync_record_key_immutable' using errcode = 'check_violation';
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

-- XP totals come from the rule table, never from a stored amount.
create or replace function public.my_xp() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('total', coalesce(sum(r.amount), 0), 'events', count(r.amount))
  from public.sync_records s
  cross join lateral public.xp_rule(s.payload ->> 'kind') r
  where s.user_id = auth.uid() and s.collection = 'xp' and not s.deleted;
$$;
revoke all on function public.my_xp() from public, anon;
grant execute on function public.my_xp() to authenticated;

-- Parallel uploads could pass the daily XP cap together: one at a time per student and day.
create or replace function public.sync_records_xp_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rule record;
  k text := new.payload ->> 'kind';
  d text := new.payload ->> 'day';
  key text := new.payload ->> 'eventKey';
begin
  if tg_op = 'UPDATE' then
    new.payload := old.payload;
    return new;
  end if;
  if exists (select 1 from public.sync_records s where s.user_id = new.user_id and s.collection = 'xp' and (s.id = new.id or s.payload ->> 'eventKey' = key)) then
    return new;
  end if;
  select * into rule from public.xp_rule(k);
  if rule.amount is null then raise exception 'xp_bad_kind'; end if;
  if key is null or char_length(key) < 1 or char_length(key) > 160 then raise exception 'xp_bad_event'; end if;
  if d is null or d !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'xp_bad_day'; end if;
  begin
    if d::date > (now() at time zone 'utc')::date + 1 or d::date < (now() at time zone 'utc')::date - 60 then
      raise exception 'xp_bad_day';
    end if;
  exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'xp_bad_day';
  end;
  perform pg_advisory_xact_lock(hashtext('xp:' || new.user_id::text || ':' || d));
  if (select count(*) from public.sync_records s
      where s.user_id = new.user_id and s.collection = 'xp' and s.payload ->> 'kind' = k and s.payload ->> 'day' = d) >= rule.daily_cap then
    raise exception 'xp_daily_cap';
  end if;
  new.payload := jsonb_set(new.payload, '{amount}', to_jsonb(rule.amount));
  return new;
end;
$$;
revoke all on function public.sync_records_xp_guard() from public, anon, authenticated;

-- ---------- 2. Per-student cloud storage cap ----------
-- Only documents had a cap (5 MB); any other collection accepted unlimited rows of up to
-- 256 KB, so one account could fill the free 500 MB database and make it read-only for all.
create table if not exists public.sync_usage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  bytes bigint not null default 0 check (bytes >= 0),
  rows int not null default 0 check (rows >= 0)
);
alter table public.sync_usage enable row level security;
revoke all on public.sync_usage from anon, authenticated;

insert into public.sync_usage (user_id, bytes, rows)
  select user_id, sum(octet_length(payload::text)), count(*) from public.sync_records group by user_id
  on conflict (user_id) do update set bytes = excluded.bytes, rows = excluded.rows;

create or replace function public.sync_usage_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_bytes bigint;
  v_rows int;
  d_bytes bigint;
  d_rows int := 0;
begin
  -- An upsert of an existing row is counted in its UPDATE pass.
  if tg_op = 'INSERT' and exists (select 1 from public.sync_records r where r.user_id = new.user_id and r.collection = new.collection and r.id = new.id) then
    return new;
  end if;
  d_bytes := octet_length(new.payload::text);
  if tg_op = 'UPDATE' then
    d_bytes := d_bytes - octet_length(old.payload::text);
  else
    d_rows := 1;
  end if;
  insert into public.sync_usage as u (user_id, bytes, rows) values (new.user_id, greatest(d_bytes, 0), d_rows)
    on conflict (user_id) do update set bytes = greatest(u.bytes + d_bytes, 0), rows = u.rows + d_rows
    returning bytes, rows into v_bytes, v_rows;
  -- 30 MB of study data and 100,000 records per student; shrinking or deleting is always allowed.
  if (d_bytes > 0 and v_bytes > 31457280) or (d_rows > 0 and v_rows > 100000) then
    raise exception 'sync_storage_full' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.sync_usage_guard() from public, anon, authenticated;
drop trigger if exists sync_records_usage_guard on public.sync_records;
create trigger sync_records_usage_guard before insert or update on public.sync_records
  for each row execute function public.sync_usage_guard();

-- Shared group items: at most 300 per author across all groups.
create or replace function public.group_items_author_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.group_items where author_id = new.author_id) >= 300 then
    raise exception 'group_items_author_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.group_items_author_cap() from public, anon, authenticated;
drop trigger if exists group_items_author_cap on public.group_items;
create trigger group_items_author_cap before insert on public.group_items
  for each row execute function public.group_items_author_cap();

-- The user-files bucket is not used by the app: no uploads until a feature needs it.
drop policy if exists "user-files: insert own" on storage.objects;
drop policy if exists "user-files: update own" on storage.objects;

-- ---------- 3. Reports stay with moderators ----------
-- Group owners could read who reported them, close reports about themselves, and delete the
-- group (cascading the reports away).
drop policy if exists "reports: reporter and owner read" on public.group_reports;
drop policy if exists "reports: reporter reads own" on public.group_reports;
create policy "reports: reporter reads own" on public.group_reports for select to authenticated
  using (reporter_id = auth.uid());

-- What a group owner sees: the reports in their group, without who filed them.
create or replace function public.owner_group_reports(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_group_owner(p_group) then raise exception 'not_owner'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'group_id', r.group_id, 'item_id', r.item_id, 'post_id', r.post_id, 'reason', r.reason,
      'excerpt', r.excerpt, 'status', r.status, 'created_at', r.created_at, 'resolved_by', r.resolved_by,
      'about_me', r.reported_user is not distinct from auth.uid()
    ) order by r.created_at desc)
    from public.group_reports r where r.group_id = p_group
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.owner_group_reports(uuid) from public, anon;
grant execute on function public.owner_group_reports(uuid) to authenticated;

create or replace function public.resolve_group_report(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  r public.group_reports;
begin
  select * into r from public.group_reports where id = p_report;
  if r.id is null or not public.is_group_owner(r.group_id) then raise exception 'not_owner'; end if;
  if r.reported_user = auth.uid() then raise exception 'cannot_resolve_own_report'; end if;
  update public.group_reports set status = 'resolved', resolved_by = 'owner', resolved_at = now() where id = p_report and status = 'open';
end;
$$;

-- An owner can't delete a frozen group, or one with open reports.
-- Owners can't read report rows any more, so the check runs as a trusted function (a plain
-- subquery in the policy would always see no reports). It only answers for the group's owner.
create or replace function public.group_has_open_reports(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_group_owner(gid)
    and exists (select 1 from public.group_reports r where r.group_id = gid and r.status = 'open');
$$;
revoke all on function public.group_has_open_reports(uuid) from public, anon;
grant execute on function public.group_has_open_reports(uuid) to authenticated;

drop policy if exists "groups: owner deletes" on public.study_groups;
create policy "groups: owner deletes" on public.study_groups for delete to authenticated
  using (owner_id = auth.uid() and suspended_at is null and not public.group_has_open_reports(id));

-- Old posts make room for new ones, but never posts under an open report.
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
  select count(*) into total from public.group_posts where group_id = new.group_id;
  if total >= 2000 then
    delete from public.group_posts where id in (
      select p.id from public.group_posts p
      where p.group_id = new.group_id and p.id is distinct from new.parent_id
        and not exists (select 1 from public.group_reports r where r.post_id = p.id and r.status = 'open')
      order by p.created_at asc limit total - 1999
    );
  end if;
  return new;
end;
$$;
revoke all on function public.group_posts_guard() from public, anon, authenticated;

-- ---------- 4. Deleting an account doesn't reset today's allowances ----------
-- A token stays valid for up to an hour after deletion; keep the last two days of usage rows
-- (they hold no content) so delete-and-continue can't double the daily AI allowance.
create or replace function public.handle_deleted_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.ai_usage where user_key = 'u:' || old.id::text and day < current_date - 1;
  return old;
end;
$$;
create or replace function public.handle_deleted_user_research()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.research_usage where user_key = 'u:' || old.id::text and day < current_date - 1;
  return old;
end;
$$;
create or replace function public.handle_deleted_user_audio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.audio_usage where user_key = 'u:' || old.id::text and day < current_date - 1;
  return old;
end;
$$;
