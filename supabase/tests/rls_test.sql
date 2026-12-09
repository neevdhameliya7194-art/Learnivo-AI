-- Row-level security and XP rule tests (pgTAP). They run against a throwaway LOCAL database, never
-- the live one:
--   npx supabase db start    (needs Docker)
--   npx supabase test db
-- This computer has no Docker, so they run on GitHub instead: Actions → Checks → Run workflow
-- (the "Database rules" job). See docs/TEST_REPORT.md for the latest result.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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

-- XP: the server writes the amount, refuses duplicates, unknown kinds and more than the daily cap
insert into public.sync_records (collection, id, payload) values ('xp', 'x1', jsonb_build_object('eventKey', 'quiz:1', 'kind', 'quiz', 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'amount', 9999));
select is((select (payload ->> 'amount')::int from public.sync_records where id = 'x1'), 25, 'the server sets the XP amount (a forged 9999 becomes 25)');
select throws_ok(
  $$ insert into public.sync_records (collection, id, payload) values ('xp', 'x2', jsonb_build_object('eventKey', 'quiz:1', 'kind', 'quiz', 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'amount', 25)) $$,
  '23505', null, 'duplicate XP eventKey rejected');
select throws_ok(
  $$ insert into public.sync_records (collection, id, payload) values ('xp', 'x3', jsonb_build_object('eventKey', 'bonus:1', 'kind', 'jackpot', 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'amount', 100000)) $$,
  'P0001', 'xp_bad_kind', 'unknown kind of XP rejected');
insert into public.sync_records (collection, id, payload) values ('xp', 'm1', jsonb_build_object('eventKey', 'mission:a', 'kind', 'daily_mission', 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'amount', 50));
select throws_ok(
  $$ insert into public.sync_records (collection, id, payload) values ('xp', 'm2', jsonb_build_object('eventKey', 'mission:b', 'kind', 'daily_mission', 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'amount', 50)) $$,
  'P0001', 'xp_daily_cap', 'second daily mission reward on one day rejected');
update public.sync_records set payload = payload || '{"amount": 5000}'::jsonb, version = 2 where id = 'x1';
select is((select (payload ->> 'amount')::int from public.sync_records where id = 'x1'), 25, 'a stored XP event cannot be rewritten');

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
insert into public.sync_records (collection, id, payload) values ('xp', 'x9', jsonb_build_object('eventKey', 'quiz:1', 'kind', 'quiz', 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'amount', 25));
select is((select count(*)::int from public.sync_records where collection = 'xp'), 1, 'B has own XP with same eventKey');

-- Account deletion cascades
reset role;
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select is((select count(*)::int from public.sync_records where user_id = '00000000-0000-4000-8000-00000000000a'), 0, 'deleting user removes their records');

select * from finish();
rollback;
