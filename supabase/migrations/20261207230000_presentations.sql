-- Presentation maker (V1.2).
-- Additive only: 'presentations' joins the synced collections (editable slide decks).
-- The .pptx file is built on the device from this data and never stored on the server.

alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written','research','presentations'
));
