import type { EvidenceEvent, ExamTopicInput, QuizQuestion, Rating, SrsState, TutorMode, XpEvent as SharedXpEvent } from '@learnivo/shared';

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

export interface Topic extends Base {
  subjectId: string;
  name: string;
  prerequisiteIds: string[];
}

export interface Note extends Base {
  title: string;
  body: string;
  subjectId?: string | null;
  topicName?: string | null;
  origin: Origin;
  provider?: string | null;
  source?: { documentId: string; pages: number[] } | null;
}

export interface DocumentRec extends Base {
  title: string;
  fileName?: string | null;
  kind: 'pdf' | 'text';
  pageCount: number;
  charCount: number;
  hash: string;
  scanned: boolean;
  subjectId?: string | null;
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
  answers: (number | null)[];
  correct: number;
  total: number;
  percent: number;
  at: string;
  durationSec: number;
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
}

export interface StudySession extends Base {
  kind: 'tutor' | 'review' | 'quiz' | 'notes' | 'task' | 'code' | 'document';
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

export interface ExamPlan extends Base {
  title: string;
  examDate: string;
  dailyMinutes: number;
  topics: ExamTopicInput[];
  subjectId?: string | null;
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
}

export type CollectionName = keyof Models;

export const COLLECTIONS: CollectionName[] = [
  'subjects', 'topics', 'notes', 'documents', 'chunks', 'decks', 'cards', 'reviews', 'quizzes', 'attempts', 'tasks', 'sessions', 'evidence', 'memory', 'xp', 'conversations', 'messages', 'exams',
];

/** Append-only collections: synced as union-by-id, never edited. */
export const APPEND_ONLY: CollectionName[] = ['reviews', 'xp', 'evidence', 'sessions'];

export interface Profile {
  name: string;
  country: string;
  university: string;
  branch: string;
  year: string;
  semester: string;
  goals: string[];
  dailyMinutes: number;
  learningStyle: 'concise' | 'detailed' | 'stepwise' | 'examples';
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
  /** Has the student read the AI data disclosure? */
  aiDisclosureSeen: boolean;
  guestId: string;
  lastSyncAt: string | null;
}
