-- Learnivo AI — initial schema
-- Apply with the Supabase CLI (`npx supabase db push`) or paste into the SQL editor.
-- Design notes: docs/DECISIONS.md (ADR-004 sync envelope, ADR-005 quotas).
--
-- Every table has RLS enabled. Students can only reach their own rows.
-- Quota/usage tables have NO client policies: only the backend (service role) uses them.

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Create a profile row when a user signs up (no identifying data copied).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Sync envelope: one row per synced record (notes, decks, cards, quizzes,
-- tasks, reviews, XP events …). The app owns the record shape (versioned
-- `payload`); the server owns ordering (`server_updated_at`) and ownership.
-- ---------------------------------------------------------------------------
create table if not exists public.sync_records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection text not null check (collection in (
    'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
    'sessions','evidence','memory','xp','conversations','messages','exams'
  )),
  id text not null check (char_length(id) between 1 and 100),
  payload jsonb not null check (octet_length(payload::text) <= 262144),
  version integer not null default 1 check (version >= 1),
  deleted boolean not null default false,
  server_updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, collection, id)
);

create index if not exists sync_records_user_cursor on public.sync_records (user_id, server_updated_at);

-- XP events are idempotent: the same achievement can only be recorded once per user,
-- even when two offline devices both earned it.
create unique index if not exists sync_records_xp_event_unique
  on public.sync_records (user_id, (payload ->> 'eventKey'))
  where collection = 'xp';

-- Server-assigned ordering (immune to device clock skew) and immutable ownership.
create or replace function public.sync_records_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'user_id cannot change';
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists sync_records_touch on public.sync_records;
create trigger sync_records_touch
  before insert or update on public.sync_records
  for each row execute function public.sync_records_touch();

alter table public.sync_records enable row level security;

create policy "sync: read own" on public.sync_records
  for select to authenticated using (user_id = (select auth.uid()));
create policy "sync: insert own" on public.sync_records
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "sync: update own" on public.sync_records
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- No delete policy: clients write tombstones (deleted = true). Rows are removed
-- when the account is deleted (cascade from auth.users).

-- ---------------------------------------------------------------------------
-- AI fair-use quotas (backend only). user_key is "u:<auth uid>" or "g:<guest uuid>".
-- ---------------------------------------------------------------------------
create table if not exists public.ai_usage (
  user_key text not null check (char_length(user_key) <= 80),
  day date not null,
  request_id text not null check (char_length(request_id) <= 64),
  created_at timestamptz not null default now(),
  primary key (user_key, day, request_id)
);

create table if not exists public.ai_usage_global (
  day date primary key,
  used integer not null default 0 check (used >= 0)
);

alter table public.ai_usage enable row level security;
alter table public.ai_usage_global enable row level security;
-- (no policies → anon/authenticated clients cannot read or write)

-- Idempotent per request_id: retries never double-count.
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
    return jsonb_build_object('allowed', true, 'used', v_used);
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

-- Refund when every provider failed (the student shouldn't lose quota for our outage).
create or replace function public.refund_ai_quota(p_user_key text, p_request_id text, p_day date)
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.ai_usage where user_key = p_user_key and day = p_day and request_id = p_request_id;
  if found then
    update public.ai_usage_global set used = greatest(0, used - 1) where day = p_day;
  end if;
end;
$$;

create or replace function public.ai_usage_today(p_user_key text, p_day date)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer from public.ai_usage where user_key = p_user_key and day = p_day;
$$;

revoke all on function public.consume_ai_quota(text, text, date, integer, integer) from public, anon, authenticated;
revoke all on function public.refund_ai_quota(text, text, date) from public, anon, authenticated;
revoke all on function public.ai_usage_today(text, date) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(text, text, date, integer, integer) to service_role;
grant execute on function public.refund_ai_quota(text, text, date) to service_role;
grant execute on function public.ai_usage_today(text, date) to service_role;

-- Remove a deleted user's usage rows (they are keyed by text, not a foreign key).
create or replace function public.handle_deleted_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.ai_usage where user_key = 'u:' || old.id::text;
  return old;
end;
$$;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function public.handle_deleted_user();

-- Housekeeping: keep at most 35 days of per-request usage rows.
create or replace function public.purge_old_ai_usage()
returns void
language sql
set search_path = ''
as $$
  delete from public.ai_usage where day < (current_date - 35);
  delete from public.ai_usage_global where day < (current_date - 35);
$$;
revoke all on function public.purge_old_ai_usage() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- AI request metadata (no prompts, no answers). Reserved for the backend; the
-- MVP Worker logs the same fields to Cloudflare logs.
-- ---------------------------------------------------------------------------
create table if not exists public.ai_request_logs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  request_id text not null,
  route text not null,
  provider text,
  model text,
  status text not null,
  latency_ms integer,
  input_tokens integer,
  output_tokens integer
);
alter table public.ai_request_logs enable row level security;

-- ---------------------------------------------------------------------------
-- Private file storage (reserved for later cloud backup of documents).
-- Files live under "<auth uid>/…" and only the owner can touch them.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-files', 'user-files', false, 10485760, array['application/pdf', 'text/plain', 'text/markdown'])
on conflict (id) do nothing;

create policy "user-files: read own" on storage.objects
  for select to authenticated using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "user-files: insert own" on storage.objects
  for insert to authenticated with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "user-files: update own" on storage.objects
  for update to authenticated using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "user-files: delete own" on storage.objects
  for delete to authenticated using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
