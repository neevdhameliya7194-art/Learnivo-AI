-- Resumes reviewed in Placement Prep (ADR-037) sync like the other study records: the text and
-- the latest AI review are kept on the device and, when signed in, in the student's own
-- sync_records rows (same RLS: each student reads and writes only their own rows).
--
-- Additive: widens one check constraint.

alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written','research','presentations','doubts','lectures','dsa',
  'documents','chunks','interviews','resumes'
));
