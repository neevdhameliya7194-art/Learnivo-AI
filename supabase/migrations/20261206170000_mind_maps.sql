-- Mind maps (V1.1) sync as their own collection. Additive only: the allowed
-- collection list gains 'mindmaps'; no existing rows or policies change.
alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps'
));
