import type { TaskRepeat, ClassMark, SlotKind, SyllabusUnit, AiInterviewReport, AiResumeReview, CheckedPoint, InterviewTopicId, InterviewTurn, CitationStyle, DeckSlide, DeckTheme, DoubtMode, EvidenceEvent, ExamTopicInput, FocusTimer, MindNode, MockQuestion, OutlineSection, PaperQuestion, QuizQuestion, Rating, ResearchSource, RubricCriterion, RubricFeedback, SrsState, TranscriptSegment, TutorMode, WrittenMark, XpEvent as SharedXpEvent } from '@learnivo/shared';

/** Fields every stored record has. `demo` marks clearly-labelled sample content. */
export interface Base {
  id: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt?: string | null;
  demo?: boolean;
}

/** Where content came from — shown to the student so AI output is never ambiguous. */
export type Origin = 'manual' | 'ai' | 'offline' | 'demo' | 'tutor' | 'import';

export interface Subject extends Base {
  name: string;
  color: string;
}

/** Learning-order settings for one Knowledge DNA topic (see services/prereqs.ts). */
export interface Topic extends Base {
  /** Knowledge DNA topic key, e.g. "dsa/dynamic programming" (unique among live records). */
  key: string;
  /** Topic keys the student chose to learn before this one. */
  requires: string[];
  /** Suggested "learn first" topics (keys) the student switched off. */
  ignored: string[];
}

export interface Note extends Base {
  title: string;
  body: string;
  subjectId?: string | null;
  topicName?: string | null;
  origin: Origin;
  provider?: string | null;
  source?: { documentId: string; pages: number[] } | null;
  /** Pinned to the top of the notes list (ADR-173). */
  pinned?: boolean;
}

export interface DocumentRec extends Base {
  title: string;
  fileName?: string | null;
  /** photos = text read by an AI model from photos of pages; check it against the pages. */
  kind: 'pdf' | 'text' | 'photos';
  pageCount: number;
  charCount: number;
  hash: string;
  scanned: boolean;
  subjectId?: string | null;
  /** Opted in to sync: its text is kept in the student's private cloud copy and on their other devices. */
  cloud?: boolean;
}

export interface ChunkRec extends Base {
  documentId: string;
  page: number;
  index: number;
  text: string;
}

export interface Deck extends Base {
  title: string;
  subjectId?: string | null;
  topicName?: string | null;
  origin: Origin;
  sourceDocId?: string | null;
}

export interface Card extends Base {
  deckId: string;
  front: string;
  back: string;
  srs: SrsState;
  /** Paused by the student (ADR-166): kept, but never due until resumed. */
  suspended?: boolean;
}

export interface ReviewEvent extends Base {
  cardId: string;
  deckId: string;
  rating: Rating;
  at: string;
  intervalDays: number;
}

export interface Quiz extends Base {
  title: string;
  subjectId?: string | null;
  topicName?: string | null;
  questions: QuizQuestion[];
  origin: Origin;
  sourceDocId?: string | null;
}

export interface QuizAttempt extends Base {
  quizId: string;
  /** Option index per question, or the typed value for a numerical-value question (kind 'numeric'). */
  answers: (number | null)[];
  correct: number;
  total: number;
  percent: number;
  at: string;
  durationSec: number;
  /** Question ids in the order answered, so later edits to the quiz never re-label old answers (mistake book, ADR-151). */
  questionIds?: string[];
}

/**
 * A timed mock exam. The paper is copied in when it starts, so editing or deleting a
 * source quiz later never changes a past result. Answers are saved on every tap, and
 * the timer runs from `endsAt`, so a reload or crash resumes the same exam.
 */
export interface MockExam extends Base {
  title: string;
  quizIds: string[];
  questions: MockQuestion[];
  minutes: number;
  /** Marks lost per wrong answer (0, 0.25 or 1/3). */
  negative: number;
  startedAt: string;
  endsAt: string;
  /** Option index per question, or the typed value for a numerical-value question (kind 'numeric'). */
  answers: (number | null)[];
  flagged: boolean[];
  /**
   * Milliseconds each question was on screen, summed over visits (paused while the app is in the
   * background). Missing on mocks taken before timing existed; the analysis then leaves out time labels.
   */
  timeSpentMs?: number[];
  /** 'aptitude': a placement aptitude paper with sections and a cut-off (packages/shared/src/aptitudeMock.ts). */
  kind?: 'quiz' | 'aptitude';
  /** Section cut-off in percent, for aptitude papers. */
  cutoff?: number | null;
  /**
   * Marks a right answer is worth on the real paper, for display only (results are stored in 1-mark
   * units): 4 for JEE Main / NEET mocks from the practice page. Missing means 1.
   */
  markScale?: number;
  status: 'active' | 'submitted';
  submittedAt?: string | null;
  /** True when the timer ran out and the app submitted it. */
  autoSubmitted?: boolean;
  result?: { correct: number; wrong: number; skipped: number; marks: number; percent: number } | null;
}

/** A mind map, stored as a tree (see packages/shared/src/mindmap.ts). */
export interface MindMapRec extends Base {
  title: string;
  subjectId?: string | null;
  topicName?: string | null;
  nodes: MindNode[];
  origin: Origin;
  provider?: string | null;
  /** Note or document it was made from, if any. */
  sourceNoteId?: string | null;
  sourceDocId?: string | null;
}

/**
 * Assignment guide: brief and marking scheme → plan → the student's own draft → feedback.
 * The app never writes the assignment; the draft is only ever typed or pasted by the student.
 */
export interface AssignmentRec extends Base {
  title: string;
  subjectId?: string | null;
  brief: string;
  rubric: RubricCriterion[];
  /** 'general' when the student had no marking scheme and the default rubric is used. */
  rubricSource: 'given' | 'general';
  wordTarget?: number | null;
  /** YYYY-MM-DD */
  due?: string | null;
  /** Planner task created for the deadline, if any. */
  taskId?: string | null;
  outline: OutlineSection[];
  plan?: { researchQuestions: string[]; searchTerms: string[]; sourceTypes: string[]; pitfalls: string[] } | null;
  planOrigin?: 'ai' | 'offline' | null;
  planProvider?: string | null;
  draft: string;
  /** Self-check list ticked by the student (item key → done). */
  checklist: Record<string, boolean>;
  feedback?: (RubricFeedback & { provider: string; at: string; draftHash: string }) | null;
}

/** One written-answer practice question, marked by AI or (offline) by key-point coverage. */
export interface WrittenPractice extends Base {
  question: string;
  maxMarks: number;
  /** The student's marking points (from a marking scheme or textbook); optional. */
  keyPoints: string[];
  subjectId?: string | null;
  answer: string;
  attempts: number;
  result?: (WrittenMark & { provider?: string | null; at: string }) | null;
}

/** A research question with real sources (Crossref/OpenAlex metadata) and an optional AI reading guide. */
export interface ResearchRec extends Base {
  question: string;
  query: string;
  fromYear?: number | null;
  subjectId?: string | null;
  sources: ResearchSource[];
  /** Which indexes answered the last search. */
  indexes: Record<string, 'ok' | 'failed' | 'skipped'>;
  searchedAt: string | null;
  /** Ids of the sources the student chose to use (in citation order). */
  selected: string[];
  style: CitationStyle;
  summary?: {
    points: CheckedPoint[];
    gaps: string[];
    nextSearches: string[];
    droppedLabels: number;
    /** The selection the summary was made from, to notice when it changes. */
    sourceIds: string[];
    provider: string;
    at: string;
  } | null;
}

/** An editable slide deck; the .pptx file is built on the device from this data. */
export interface PresentationRec extends Base {
  title: string;
  subtitle: string;
  theme: DeckTheme;
  slides: DeckSlide[];
  subjectId?: string | null;
  origin: Origin;
  provider?: string | null;
  sourceNoteId?: string | null;
}

/** A question read from a photo, with the AI solution or hint. The photo itself is not kept. */
export interface DoubtRec extends Base {
  mode: DoubtMode;
  legible: boolean;
  question: string;
  topic: string;
  steps: { title: string; text: string }[];
  finalAnswer: string;
  confidence: 'high' | 'medium' | 'low';
  unclear: string[];
  checks: string[];
  note?: string | null;
  subjectId?: string | null;
  provider?: string | null;
  /** Marked by the student when the reading or the solution was wrong. */
  reportedWrong?: boolean;
}

/** A lecture turned into text with timestamps. The audio itself is never kept. */
/** Progress on one built-in DSA practice problem (self-marked; code is never run). */
export interface DsaProgress extends Base {
  problemId: string;
  status: 'trying' | 'solved';
  hintsShown: number;
  solvedAt?: string | null;
  /** When the student's own JavaScript last passed every test on their device. */
  verifiedAt?: string | null;
  /** The student's draft solution (kept so it is there next time). */
  code?: string;
}

export interface LectureRec extends Base {
  title: string;
  subjectId?: string | null;
  source: 'recording' | 'file';
  fileName?: string | null;
  durationSec: number;
  language?: string | null;
  segments: TranscriptSegment[];
  /** The student confirmed they may record or use this lecture. */
  consent: true;
  provider: string;
  /** What was made from each part: kind and record id. */
  outputs: { part: number; kind: 'notes' | 'quiz' | 'flashcards' | 'mindmap'; id: string; status: 'ai' | 'offline' }[];
}

export interface StudyTask extends Base {
  title: string;
  subjectId?: string | null;
  due?: string | null; // YYYY-MM-DD
  dueTime?: string | null; // HH:mm
  estMinutes: number;
  priority: 1 | 2 | 3;
  done: boolean;
  doneAt?: string | null;
  kind: 'task' | 'revision' | 'exam';
  reminderId?: string | null;
  /** Repeating task (ADR-154): completing it adds the next copy. */
  repeat?: TaskRepeat | null;
  /** Day of the month a monthly task keeps (31 stays 31 after a short month). */
  repeatAnchor?: number | null;
  /** The task this copy was made from, so completing twice never adds two copies. */
  repeatFrom?: string | null;
}

export interface StudySession extends Base {
  kind: 'tutor' | 'review' | 'quiz' | 'notes' | 'task' | 'code' | 'document' | 'mock' | 'assignment' | 'written' | 'research' | 'slides' | 'doubt' | 'lecture' | 'placement' | 'focus' | 'practice';
  minutes: number;
  at: string;
  day: string;
}

export interface Evidence extends Base, Omit<EvidenceEvent, 'id'> {}

export interface MemoryItem extends Base {
  kind: 'preference' | 'goal' | 'mistake' | 'note';
  text: string;
  enabled: boolean;
}

export interface XpRecord extends Base, Omit<SharedXpEvent, 'id'> {}

export interface Conversation extends Base {
  title: string;
  mode: TutorMode;
  documentId?: string | null;
}

export interface Citation {
  page: number;
  chunkId: string;
  docTitle: string;
  documentId: string;
}

export interface Message extends Base {
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'done' | 'streaming' | 'error' | 'stopped';
  provider?: string | null;
  model?: string | null;
  /** true when the reply was produced by offline/local logic, not AI */
  offline?: boolean;
  citations?: Citation[];
  error?: string | null;
}

/** A mock interview with the AI interviewer (Placement Prep). */
export interface InterviewRec extends Base {
  title: string;
  topics: InterviewTopicId[];
  /** Main questions; at most one follow-up comes after each, except the last. */
  questionCount: number;
  role?: string | null;
  /** Interviewer turns carry the question in `text` and their short reaction in `reply`. */
  turns: (InterviewTurn & { reply?: string; at: string })[];
  status: 'active' | 'done';
  report?: (AiInterviewReport & { provider?: string | null; at: string }) | null;
  /** Main questions the scorecard covers (fewer when the student ended early). */
  scoredQuestions?: number;
}

/** Past question papers of one subject, each read once by AI; counting is done on the device. */
export interface PaperSetRec extends Base {
  title: string;
  papers: {
    documentId: string;
    title: string;
    /** Exam session printed on the paper, e.g. "May 2024". */
    session?: string | null;
    status: 'pending' | 'done' | 'failed';
    error?: string | null;
    /** Questions confirmed against the paper text. */
    questions: PaperQuestion[];
    /** Questions the AI listed that could not be confirmed and were left out. */
    dropped?: number;
    /** True when the paper was longer than one request can read, so its end was not analysed. */
    truncated?: boolean;
    provider?: string | null;
    at?: string;
  }[];
}

/** A resume being improved in Placement Prep: the text, an optional target, and the latest AI review. */
export interface ResumeRec extends Base {
  title: string;
  text: string;
  role?: string | null;
  /** Pasted job description, compared for keywords on the device. */
  job?: string | null;
  review?: (AiResumeReview & { provider?: string | null; at: string; textHash: string; applied?: number[] }) | null;
}

export interface ExamPlan extends Base {
  title: string;
  examDate: string;
  dailyMinutes: number;
  topics: ExamTopicInput[];
  subjectId?: string | null;
}

/** One subject's attendance count. The arithmetic is done on the device (see shared/academics.ts). */
export interface AttendanceRec extends Base {
  name: string;
  attended: number;
  total: number;
  /** Required attendance in percent, e.g. 75. */
  target: number;
  /** Classes still to be held this term, when the student knows it. */
  remaining?: number | null;
  /** The last class marked, so one tap can be undone. */
  last?: 'present' | 'absent' | null;
}

/** One semester's grades: either course by course, or just the SGPA and credits from the marksheet. */
export interface SemesterRec extends Base {
  name: string;
  courses: { name: string; credits: number; grade: string }[];
  /** Used when no courses are listed. */
  sgpa?: number | null;
  credits?: number | null;
}

/** A syllabus the student pasted or imported, as units and topics they tick off (shared/syllabus.ts). */
export interface SyllabusRec extends Base {
  title: string;
  subjectId?: string | null;
  units: SyllabusUnit[];
  /** Where the text came from. */
  origin: 'paste' | 'document';
  documentId?: string | null;
}

/** One weekly class (shared/timetable.ts). Times are minutes since midnight. */
export interface TimetableRec extends Base {
  /** 0 = Monday … 6 = Sunday. */
  day: number;
  start: number;
  end: number;
  subject: string;
  room?: string | null;
  kind: SlotKind;
  /** What happened on each date this class was held (YYYY-MM-DD → mark); newest 60 kept. */
  marks?: Record<string, ClassMark>;
  /** The Attendance tracker subject these marks count towards, once one has been marked. */
  attendanceId?: string | null;
}

export interface Models {
  subjects: Subject;
  topics: Topic;
  notes: Note;
  documents: DocumentRec;
  chunks: ChunkRec;
  decks: Deck;
  cards: Card;
  reviews: ReviewEvent;
  quizzes: Quiz;
  attempts: QuizAttempt;
  tasks: StudyTask;
  sessions: StudySession;
  evidence: Evidence;
  memory: MemoryItem;
  xp: XpRecord;
  conversations: Conversation;
  messages: Message;
  exams: ExamPlan;
  mocks: MockExam;
  mindmaps: MindMapRec;
  assignments: AssignmentRec;
  written: WrittenPractice;
  research: ResearchRec;
  presentations: PresentationRec;
  doubts: DoubtRec;
  lectures: LectureRec;
  dsa: DsaProgress;
  interviews: InterviewRec;
  resumes: ResumeRec;
  papers: PaperSetRec;
  attendance: AttendanceRec;
  semesters: SemesterRec;
  syllabi: SyllabusRec;
  timetable: TimetableRec;
}

export type CollectionName = keyof Models;

export const COLLECTIONS: CollectionName[] = [
  'subjects', 'topics', 'notes', 'documents', 'chunks', 'decks', 'cards', 'reviews', 'quizzes', 'attempts', 'tasks', 'sessions', 'evidence', 'memory', 'xp', 'conversations', 'messages', 'exams', 'mocks', 'mindmaps', 'assignments', 'written', 'research', 'presentations', 'doubts', 'lectures', 'dsa', 'interviews', 'resumes', 'papers', 'attendance', 'semesters', 'syllabi', 'timetable',
];

/** Append-only collections: synced as union-by-id, never edited. */
export const APPEND_ONLY: CollectionName[] = ['reviews', 'xp', 'evidence', 'sessions'];

export interface Profile {
  name: string;
  /** School (Class 8–12), JEE or NEET aspirant, or college; unset = college (profiles from before 2026-12-17). */
  stage?: 'school' | 'jee' | 'neet' | 'college';
  /** School class '8'…'12', or 'Dropper' for entrance aspirants after Class 12. */
  grade?: string;
  country: string;
  university: string;
  branch: string;
  year: string;
  semester: string;
  goals: string[];
  dailyMinutes: number;
  /** Study minutes a week for the weekly-goal reward; unset = five days of dailyMinutes. */
  weeklyGoalMinutes?: number | null;
  learningStyle: 'concise' | 'detailed' | 'stepwise' | 'examples';
  /** Language of AI answers: English (default when unset), Hindi in Devanagari, or Hinglish in Roman script. */
  aiLanguage?: 'en' | 'hi' | 'hinglish';
  onboarded: boolean;
  timeZone: string;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  reducedMotion: boolean;
  haptics: boolean;
  /** Learnivo Brain: off by default (opt-in) */
  memoryEnabled: boolean;
  remindersEnabled: boolean;
  /** Opt-in daily study nudge at a local time (ADR-163); `id` is the scheduled notification on this device. */
  dailyReminder?: { time: string; id: string | null } | null;
  /** Flashcard review asks the student to type the answer before showing it (ADR-167). */
  typeAnswers?: boolean;
  /**
   * Long-document reader (opt-in, default off): lets Google Gemini's free tier read whole documents and pasted text,
   * and step in when Groq is busy. Google may use that content; 18+ only. See services/longReader.ts.
   */
  geminiForDocs?: boolean;
  /** Has the student read the AI data disclosure? */
  aiDisclosureSeen: boolean;
  guestId: string;
  lastSyncAt: string | null;
  /** Ask before this device's offline work is added to an account at sign-in (default off: it is added automatically). */
  askBeforeAddingDeviceWork?: boolean;
  /** The running focus timer, kept here so it survives a reload. */
  focus?: FocusTimer | null;
  /** How the grades screen turns a CGPA into a percentage (universities differ). */
  percentRule?: 'x95' | 'minus075' | 'x10';
  /** Account that opted in, on this device, to sharing basic usage numbers with Learnivo's team (off by default; services/measure.ts). */
  measureFor?: string | null;
  /** Account whose shared numbers still have to be deleted from the server (switched off while offline). */
  measurePurgeFor?: string | null;
  /** Times the "something went wrong" screen showed today; sent only as part of the opt-in numbers. */
  errorsToday?: { day: string; count: number } | null;
}
