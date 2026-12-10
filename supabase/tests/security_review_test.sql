-- Tests for the security review migration (20261210100000_security_review.sql). pgTAP, run on a
-- throwaway database by the "Database rules" GitHub job, never against the live project.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'owner@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'member@example.test');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}';

-- 1. A record's collection can't be changed (it skipped the XP checks).
insert into public.sync_records (collection, id, payload) values ('notes', 'z1', jsonb_build_object('kind', 'quiz', 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'eventKey', 'z1', 'amount', 1000000));
select throws_ok($$ update public.sync_records set collection = 'xp' where id = 'z1' $$, '23514', null, 'collection cannot change on update');
select is((select (public.my_xp() ->> 'total')::int), 0, 'no XP from a renamed note');

-- my_xp counts rule amounts, not stored ones.
insert into public.sync_records (collection, id, payload) values ('xp', 'q1', jsonb_build_object('eventKey', 'quiz:sec', 'kind', 'quiz', 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'amount', 9999));
select is((select (public.my_xp() ->> 'total')::int), 25, 'my_xp uses the rule amount');

-- 2. Storage cap per student.
reset role;
update public.sync_usage set bytes = 31457000 where user_id = '00000000-0000-4000-8000-0000000000c1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}';
select throws_ok($$ insert into public.sync_records (collection, id, payload) values ('notes', 'big', jsonb_build_object('body', repeat('x', 2000))) $$, 'P0001', 'sync_storage_full', 'writes past 30 MB are refused');
select lives_ok($$ update public.sync_records set payload = '{"id":"z1"}' where id = 'z1' $$, 'shrinking a record is still allowed when full');

-- 3. Reports: the owner sees them without the reporter, and can't close reports about themselves.
reset role;
insert into public.study_groups (id, name, owner_id, invite_code) values ('00000000-0000-4000-8000-0000000000d1', 'OS group', '00000000-0000-4000-8000-0000000000c1', 'ABCDEFGH');
insert into public.group_members (group_id, user_id, display_name, role) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', 'Owner', 'owner'),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c2', 'Member', 'member');
insert into public.group_posts (id, group_id, author_id, body) values ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', 'owner post');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}';
insert into public.group_reports (group_id, post_id, reporter_id, reason) values ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000c2', 'rude post');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from public.group_reports), 0, 'the owner cannot read report rows (or who filed them)');
select is((select jsonb_array_length(public.owner_group_reports('00000000-0000-4000-8000-0000000000d1'))), 1, 'the owner sees the report through the function');
select ok(not (public.owner_group_reports('00000000-0000-4000-8000-0000000000d1') -> 0 ? 'reporter_id'), 'the function hides the reporter');
select throws_ok(
  $$ select public.resolve_group_report((public.owner_group_reports('00000000-0000-4000-8000-0000000000d1') -> 0 ->> 'id')::uuid) $$,
  'P0001', 'cannot_resolve_own_report', 'the owner cannot close a report about themselves');
delete from public.study_groups where id = '00000000-0000-4000-8000-0000000000d1';
reset role;
select is((select count(*)::int from public.study_groups where id = '00000000-0000-4000-8000-0000000000d1'), 1, 'a group with an open report cannot be deleted by its owner');

-- A group without open reports can still be deleted by its owner.
insert into public.study_groups (id, name, owner_id, invite_code) values ('00000000-0000-4000-8000-0000000000d2', 'Spare group', '00000000-0000-4000-8000-0000000000c1', 'BCDEFGHJ');
insert into public.group_members (group_id, user_id, display_name, role) values ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c1', 'Owner', 'owner');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}';
delete from public.study_groups where id = '00000000-0000-4000-8000-0000000000d2';
reset role;
select is((select count(*)::int from public.study_groups where id = '00000000-0000-4000-8000-0000000000d2'), 0, 'a group without open reports can be deleted by its owner');

select * from finish();
rollback;
