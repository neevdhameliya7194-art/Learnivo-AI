-- Placement prep (V2.0).
-- Additive only: 'dsa' joins the synced collections (which built-in practice problems a student is
-- trying or has solved, and how many hints they opened). Aptitude sets are stored as ordinary quizzes,
-- interview answers as written-answer practice, and roadmap items as planner tasks.

alter table public.sync_records drop constraint if exists sync_records_collection_check;
alter table public.sync_records add constraint sync_records_collection_check check (collection in (
  'subjects','topics','notes','decks','cards','reviews','quizzes','attempts','tasks',
  'sessions','evidence','memory','xp','conversations','messages','exams','mocks','mindmaps',
  'assignments','written','research','presentations','doubts','lectures','dsa'
));
