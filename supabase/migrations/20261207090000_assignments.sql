-- Assignment guide and written-answer practice (V1.1) sync as their own collections.
-- Additive only: the allowed collection list gains 'assignments' and 'written';
-- no existing rows or policies change. Drafts stay private to their owner (existing RLS).
alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written'
));
