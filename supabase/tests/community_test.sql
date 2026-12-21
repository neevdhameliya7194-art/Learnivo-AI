-- Students' solutions (ADR-277): who can read, post, vote, report and moderate. pgTAP, run against a
-- throwaway LOCAL database (npx supabase db start, then npx supabase test db), or on GitHub:
-- Actions → Checks → Run workflow ("Database rules" job). Never against the live project.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'c1@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'c2@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'c3@example.test'),
  ('00000000-0000-4000-8000-0000000000c4', 'c4@example.test'),
  ('00000000-0000-4000-8000-0000000000c9', 'mod@example.test');
insert into public.platform_admins (user_id, note) values ('00000000-0000-4000-8000-0000000000c9', 'test moderator');

set local role authenticated;

-- ---------- Student 1 ----------
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}';

select throws_ok($$ select public.post_solution('nta:603421902', 'Use the product of roots and compare coefficients.', 'C') $$,
  'P0001', 'no_community_name', 'posting needs a community name first');
select throws_ok($$ select public.set_community_name('ab') $$, 'P0001', 'name_length', 'a 2-letter name is refused');
select throws_ok($$ select public.set_community_name('Learnivo Team') $$, 'P0001', 'name_reserved', 'a name that looks official is refused');
select throws_ok($$ select public.set_community_name('call 9876543210') $$, 'P0001', 'name_contact', 'a phone number as a name is refused');
select lives_ok($$ select public.set_community_name('  Asha   K ') $$, 'a normal name is accepted');
select is((select display_name from public.community_profiles), 'Asha K', 'spaces are tidied and the student can read their own profile');

select throws_ok($$ select public.post_solution('nta:603421902', 'too short', null) $$, 'P0001', 'solution_too_short', 'a solution under 20 characters is refused');
select throws_ok($$ select public.post_solution('nta:603421902', 'Full working at https://example.com/answer, very clear', null) $$,
  'P0001', 'no_links', 'a link is refused');
select throws_ok($$ select public.post_solution('nta:603421902', 'Message me on 98765 43210 for the full working', null) $$,
  'P0001', 'no_contact', 'a phone number is refused');
select throws_ok($$ select public.post_solution('quiz:abc', 'Use the product of roots and compare coefficients.', null) $$,
  'P0001', 'bad_question', 'only official question keys are accepted');
select throws_ok($$ select public.post_solution('nta:603421902', 'Use the product of roots and compare coefficients.', 'E') $$,
  'P0001', 'bad_answer', 'an answer that is not A–D or a number is refused');
select lives_ok($$ select public.post_solution('nta:603421902', 'Roots α and α+2: sum and product give n = 7, α = −5, so n + α = 2.', 'c') $$,
  'a solution with a final answer is posted');
select is((select final_answer from public.question_solutions), 'C', 'the final answer is stored in capitals');
select throws_ok($$ select public.post_solution('nta:603421902', 'A second solution to the same question from me.', null) $$,
  'P0001', 'solution_exists', 'one solution per student per question');
update public.question_solutions set body = 'edited after posting, to dodge a report';
select is((select body from public.question_solutions), 'Roots α and α+2: sum and product give n = 7, α = −5, so n + α = 2.', 'a solution cannot be edited (no update rule, so nothing changes)');

-- ---------- Student 2 ----------
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}';
select is((select count(*)::int from public.question_solutions), 0, 'the table is closed: student 2 reads nothing directly');
select is(jsonb_array_length(public.question_solutions_for('nta:603421902')), 1, 'student 2 sees student 1''s solution through the function');
select is(public.question_solutions_for('nta:603421902') -> 0 ->> 'name', 'Asha K', 'it shows the community name, never an email');
select is((public.question_solution_counts(array['nta:603421902', 'nta:603421903']) ->> 'nta:603421902')::int, 1, 'counts are returned per question');
select is(public.vote_solution((select (public.question_solutions_for('nta:603421902') -> 0 ->> 'id')::uuid), true), 1, 'student 2 marks it helpful');
select is(public.vote_solution((select (public.question_solutions_for('nta:603421902') -> 0 ->> 'id')::uuid), true), 1, 'marking twice still counts once');
select throws_ok($$ insert into public.solution_votes (solution_id, user_id) select id, '00000000-0000-4000-8000-0000000000c2' from public.question_solutions $$,
  '42501', null, 'votes cannot be written directly');
select lives_ok($$ select public.report_solution((public.question_solutions_for('nta:603421902') -> 0 ->> 'id')::uuid, 'Wrong method') $$, 'student 2 reports it');
insert into public.user_blocks (blocked_id) values ('00000000-0000-4000-8000-0000000000c1');
select is(jsonb_array_length(public.question_solutions_for('nta:603421902')), 0, 'after blocking, student 2 no longer sees student 1''s solutions');
select is(public.my_blocked_students() -> 0 ->> 'name', 'Asha K', 'student 2 can see whom they blocked, by community name, to unblock later');

-- ---------- Students 3 and 4 report too: the solution is hidden ----------
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}';
select lives_ok($$ select public.report_solution((public.question_solutions_for('nta:603421902') -> 0 ->> 'id')::uuid, 'Spam') $$, 'student 3 reports it');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c4","role":"authenticated"}';
select lives_ok($$ select public.report_solution((public.question_solutions_for('nta:603421902') -> 0 ->> 'id')::uuid, 'Rude') $$, 'student 4 reports it');
select is(jsonb_array_length(public.question_solutions_for('nta:603421902')), 0, 'three reports hide it from other students');
select throws_ok($$ select public.admin_solution_reports('open') $$, 'P0001', 'not_moderator', 'students cannot open the moderator list');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}';
select is((public.question_solutions_for('nta:603421902') -> 0 ->> 'hidden')::boolean, true, 'the author still sees it, marked hidden');

-- ---------- Moderator keeps it ----------
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c9","role":"authenticated"}';
select is(jsonb_array_length(public.admin_solution_reports('open')), 3, 'the moderator sees the three open reports');
select lives_ok($$ select public.admin_keep_solution((public.admin_solution_reports('open') -> 0 ->> 'id')::uuid, 'Method is correct') $$, 'the moderator keeps it');
select is(jsonb_array_length(public.admin_solution_reports('open')), 0, 'keeping it closes every report about it');

-- ---------- Account deletion removes the student's solutions ----------
reset role;
delete from auth.users where id = '00000000-0000-4000-8000-0000000000c1';
select is((select count(*)::int from public.question_solutions), 0, 'deleting the account deletes the solution');

select * from finish();
rollback;
