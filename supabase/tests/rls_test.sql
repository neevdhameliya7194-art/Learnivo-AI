-- Row-level security tests (pgTAP). Run against a LOCAL Supabase stack:
--   npx supabase start      (needs Docker Desktop)
--   npx supabase test db
-- Status: written, not yet executed in this environment (no Docker) — see docs/TEST_REPORT.md.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- Two students
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');

-- Act as student A
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';

insert into public.sync_records (collection, id, payload) values ('notes', 'n1', '{"id":"n1","title":"A note"}');
select is((select count(*)::int from public.sync_records), 1, 'A sees own record');
select ok((select user_id from public.sync_records where id = 'n1') = '00000000-0000-4000-8000-00000000000a', 'user_id defaults to auth.uid()');

-- A cannot write rows for B
select throws_ok(
  $$ insert into public.sync_records (user_id, collection, id, payload) values ('00000000-0000-4000-8000-00000000000b', 'notes', 'x', '{}') $$,
  '42501', null, 'A cannot insert as B');

-- XP idempotency
insert into public.sync_records (collection, id, payload) values ('xp', 'x1', '{"eventKey":"quiz:1"}');
select throws_ok(
  $$ insert into public.sync_records (collection, id, payload) values ('xp', 'x2', '{"eventKey":"quiz:1"}') $$,
  '23505', null, 'duplicate XP eventKey rejected');

-- A cannot call quota functions or read usage
select throws_ok($$ select public.consume_ai_quota('u:x', 'r1', current_date, 10, 10) $$, '42501', null, 'clients cannot consume quota');
select is((select count(*)::int from public.ai_usage), 0, 'clients see no usage rows');

-- Act as student B
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.sync_records), 0, 'B cannot see A''s records');
update public.sync_records set payload = '{"hacked":true}' where id = 'n1';
reset role;
select is((select payload ->> 'title' from public.sync_records where id = 'n1'), 'A note', 'B cannot modify A''s record');

-- Same eventKey for a different user is fine
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into public.sync_records (collection, id, payload) values ('xp', 'x9', '{"eventKey":"quiz:1"}');
select is((select count(*)::int from public.sync_records where collection = 'xp'), 1, 'B has own XP with same eventKey');

-- Account deletion cascades
reset role;
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select is((select count(*)::int from public.sync_records where user_id = '00000000-0000-4000-8000-00000000000a'), 0, 'deleting user removes their records');

select * from finish();
rollback;
