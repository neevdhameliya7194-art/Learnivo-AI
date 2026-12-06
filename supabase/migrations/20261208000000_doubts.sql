-- Image doubt scanner (V1.1).
-- Additive only: 'doubts' joins the synced collections. Only the question text the AI read and
-- its solution are stored; the photo itself is never uploaded to storage or saved.

alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written','research','presentations','doubts'
));
