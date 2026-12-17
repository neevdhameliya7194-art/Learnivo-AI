/**
 * CBSE board prep, Class 8–12: chapter practice saved as ordinary quizzes, and a board-style practice
 * paper (Section A MCQs in the mock-exam player, Section B short answers marked by the student against a
 * model answer). Questions are original, in NCERT style; nothing here is an official CBSE paper.
 *
 * The paper in progress is kept on this device only (storage meta, wiped on sign-out like the rest of
 * local data). The paper itself is rebuilt from its seed, so only answers and ticks are stored.
 */
import { useSyncExternalStore } from 'react';
import { BOARD_SUBJECT_NAMES, boardChapter, type BoardClass, type BoardSubject } from '@learnivo/shared/src/board';
import { boardPaper, boardMockQuestions, boardSet, boardShortScore, type BoardPaper } from '@learnivo/shared/src/boardPractice';
import { topicKeyOf } from '@learnivo/shared';
import { storage } from '@/storage/backend';
import { getState, live } from '@/stores/db';
import type { MockExam } from '@/types/models';
import { createWritten } from '@/services/assignment';

/** Topic name all board practice quizzes of a class share, so the page can list them. */
export const boardTopic = (cls: BoardClass) => `Class ${cls} board practice`;

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export function startBoardPractice(opts: { cls: BoardClass; subject: BoardSubject; chapters: string[]; count: number; seed?: number }): string {
  const questions = boardSet({ chapters: opts.chapters, count: opts.count, seed: opts.seed ?? newSeed() }).map(({ chapter, source: _s, ...q }) => {
    // Each answer counts for its own chapter in Knowledge DNA, the same topics a board paper uses.
    const ch = boardChapter(chapter);
    return ch ? { ...q, topicKey: topicKeyOf(BOARD_SUBJECT_NAMES[ch.subject], ch.name) } : q;
  });
  if (!questions.length) throw new Error('No questions for those chapters yet. Pick another chapter.');
  const names = opts.chapters.map((id) => boardChapter(id)?.name ?? id);
  const list = names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ');
  const title = `Class ${opts.cls} ${BOARD_SUBJECT_NAMES[opts.subject]} · ${list}`;
  return getState().create('quizzes', { title, subjectId: null, topicName: boardTopic(opts.cls), questions, origin: 'offline', sourceDocId: null }).id;
}

// ---------- Links ----------

export const NCERT_TEXTBOOKS = 'https://ncert.nic.in/textbook.php';

/** A YouTube search (not a particular video), so the student picks a teacher they like. */
export function videoSearchUrl(cls: BoardClass, chapterName: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`Class ${cls} ${chapterName} NCERT explained`)}`;
}

/** CBSE Academic pages checked on 2026-12-17. CBSE publishes sample papers for Classes 10 and 12 only. */
export function officialPapers(cls: BoardClass): { label: string; url: string }[] {
  const archive = { label: 'Past sample papers and marking schemes (CBSE archive)', url: 'https://cbseacademic.nic.in/sqp_archive.html' };
  if (cls === 10) return [{ label: 'Class 10 sample papers and marking schemes 2026-27 (CBSE)', url: 'https://cbseacademic.nic.in/SQP_CLASSX_2026-27.html' }, archive];
  if (cls === 12) return [{ label: 'Class 12 sample papers and marking schemes 2026-27 (CBSE)', url: 'https://cbseacademic.nic.in/SQP_CLASSXII_2026-27.html' }, archive];
  return [{ label: 'CBSE Academic (curriculum and notices)', url: 'https://cbseacademic.nic.in/' }, archive];
}

// ---------- Board-style paper in progress ----------

export interface BoardPaperState {
  cls: BoardClass;
  subject: BoardSubject;
  seed: number;
  startedAt: string;
  /** When the paper's suggested time runs out (a guide: nothing is locked when it passes). */
  endsAt: string;
  /** The Section A mock, once started. */
  mockId: string | null;
  /** Section B: typed answer, whether the model answer is shown, and the ticked marking points. */
  answers: string[];
  revealed: boolean[];
  ticks: boolean[][];
  finishedAt: string | null;
}

const KEY = 'board-paper';
let current: BoardPaperState | null = null;
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function isState(x: unknown): x is BoardPaperState {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<BoardPaperState>;
  return typeof s.cls === 'number' && typeof s.subject === 'string' && typeof s.seed === 'number' && Array.isArray(s.answers) && Array.isArray(s.ticks) && Array.isArray(s.revealed);
}

function load(): Promise<void> {
  loading ??= (async () => {
    try {
      const raw = await storage.getMeta(KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      // An earlier tap (before loading finished) wins over what was stored.
      if (!current && isState(parsed)) current = parsed;
    } catch {
      // Unreadable: the student simply starts a new paper.
    }
    loaded = true;
    emit();
  })();
  return loading;
}

function save(next: BoardPaperState | null): void {
  current = next;
  emit();
  void storage.setMeta(KEY, next ? JSON.stringify(next) : '').catch(() => undefined);
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  void load();
  return () => listeners.delete(l);
}

/** The paper in progress (null when none) and whether the saved one has been read yet. */
export function useBoardPaper(): { state: BoardPaperState | null; ready: boolean } {
  const state = useSyncExternalStore(subscribe, () => current, () => current);
  const ready = useSyncExternalStore(subscribe, () => loaded, () => loaded);
  return { state, ready };
}

export const paperOf = (s: Pick<BoardPaperState, 'cls' | 'subject' | 'seed'>): BoardPaper => boardPaper(s.cls, s.subject, s.seed);

/** Starts a new paper, replacing any earlier one (its Section A mock stays in your mock history). */
export function startBoardPaper(cls: BoardClass, subject: BoardSubject, now = new Date(), seed = newSeed()): BoardPaperState {
  const paper = boardPaper(cls, subject, seed);
  const n = paper.shorts.length;
  const state: BoardPaperState = {
    cls,
    subject,
    seed,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + paper.minutes * 60_000).toISOString(),
    mockId: null,
    answers: Array.from({ length: n }, () => ''),
    revealed: Array.from({ length: n }, () => false),
    ticks: paper.shorts.map((s) => s.points.map(() => false)),
    finishedAt: null,
  };
  save(state);
  return state;
}

export function updateBoardPaper(patch: Partial<BoardPaperState>): void {
  if (current) save({ ...current, ...patch });
}

export function clearBoardPaper(): void {
  save(null);
}

/**
 * Section A as a timed mock (1 mark each, no negative marking, as in CBSE papers). Returns the paper's
 * own mock if it exists, or throws when a different mock is still running (only one runs at a time).
 */
export function startBoardMock(state: BoardPaperState, now = new Date()): MockExam {
  const mocks = getState().data.mocks;
  const own = state.mockId ? mocks[state.mockId] : undefined;
  if (own && !own.deletedAt) return own;
  const running = live(mocks).find((m) => m.status === 'active');
  if (running) throw new Error(`Finish or submit your other mock first: ${running.title}`);
  const paper = paperOf(state);
  const a = paper.sections.find((s) => s.id === 'A')!;
  const questions = boardMockQuestions(paper);
  const mock = getState().create('mocks', {
    title: `${paper.title} · Section A`,
    kind: 'quiz',
    cutoff: 50,
    quizIds: [],
    questions,
    minutes: a.minutes,
    negative: 0,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + a.minutes * 60_000).toISOString(),
    answers: questions.map(() => null),
    flagged: questions.map(() => false),
    status: 'active',
    submittedAt: null,
    autoSubmitted: false,
    result: null,
  });
  updateBoardPaper({ mockId: mock.id });
  return mock;
}

/** Marks so far: Section A from the submitted mock, Section B from the ticked marking points. */
export function boardPaperScore(state: BoardPaperState, mock: MockExam | undefined): { a: number | null; b: number; total: number; max: number } {
  const paper = paperOf(state);
  const a = mock?.status === 'submitted' && mock.result ? mock.result.marks : null;
  const b = paper.shorts.reduce((sum, s, i) => sum + (state.revealed[i] ? boardShortScore(s, state.ticks[i] ?? []) : 0), 0);
  return { a, b, total: (a ?? 0) + b, max: paper.totalMarks };
}

/** Copies one short answer into Written-answer practice (AI marking when online), returning its id. */
export function sendToWritten(prompt: string, marks: number, points: readonly string[], answer: string): string {
  const w = createWritten({ question: prompt, maxMarks: marks, keyPointsText: points.join('\n') });
  if (answer.trim()) getState().update('written', w.id, { answer });
  return w.id;
}
