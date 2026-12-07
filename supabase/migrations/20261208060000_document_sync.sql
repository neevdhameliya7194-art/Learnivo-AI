-- Optional document sync (ADR-031): a student can choose to keep a document's extracted text on
-- their other devices. Until now documents and their text never left the device.
--
-- 1. 'documents' and 'chunks' become allowed record types in sync_records (same RLS as the rest:
--    each student reads and writes only their own rows).
-- 2. Each student may keep at most 5 MB of document text in the cloud. The database counts it
--    itself (sync_doc_usage, kept by a trigger), so a modified app cannot go past it. The free
--    database is 500 MB for everyone, so this keeps one student from filling it.
-- 3. A deleted document or chunk keeps no text in the cloud: the trigger empties its payload to
--    the bookkeeping fields, whatever the app sent.
--
-- Additive: widens one check constraint, adds one table (no client access) and one trigger.

alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written','research','presentations','doubts','lectures','dsa',
  'documents','chunks'
));

create table if not exists public.sync_doc_usage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  bytes bigint not null default 0 check (bytes >= 0)
);
alter table public.sync_doc_usage enable row level security;
-- No policies: only the trigger below (running as the table owner) reads or writes it.
revoke all on public.sync_doc_usage from anon, authenticated;

create or replace function public.sync_doc_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit constant bigint := 5242880; -- 5 MB; the app shows the same limit (CLOUD_DOC_BYTES)
  v_delta bigint;
  v_total bigint;
begin
  if new.collection not in ('documents', 'chunks') then
    return new;
  end if;

  -- A deleted document or chunk keeps only its id, version and dates.
  if new.deleted then
    new.payload := jsonb_strip_nulls(jsonb_build_object(
      'id', new.payload -> 'id',
      'version', new.payload -> 'version',
      'createdAt', new.payload -> 'createdAt',
      'updatedAt', new.payload -> 'updatedAt',
      'deletedAt', new.payload -> 'deletedAt'
    ));
  end if;

  -- INSERT ... ON CONFLICT DO UPDATE runs the BEFORE INSERT trigger and then, for an existing
  -- row, the BEFORE UPDATE trigger: count the change only once, in the UPDATE.
  if tg_op = 'INSERT' and exists (
    select 1 from public.sync_records r where r.user_id = new.user_id and r.collection = new.collection and r.id = new.id
  ) then
    return new;
  end if;

  v_delta := case when new.deleted then 0 else octet_length(new.payload::text) end;
  if tg_op = 'UPDATE' and not old.deleted then
    v_delta := v_delta - octet_length(old.payload::text);
  end if;
  if v_delta = 0 then
    return new;
  end if;

  insert into public.sync_doc_usage as u (user_id, bytes)
  values (new.user_id, greatest(v_delta, 0))
  on conflict (user_id) do update set bytes = greatest(u.bytes + v_delta, 0)
  returning bytes into v_total;

  if v_delta > 0 and v_total > v_limit then
    raise exception 'document_storage_full: synced documents are limited to 5 MB per student'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.sync_doc_guard() from public, anon, authenticated;

drop trigger if exists sync_records_doc_guard on public.sync_records;
create trigger sync_records_doc_guard
  before insert or update on public.sync_records
  for each row execute function public.sync_doc_guard();
