/**
 * Official NTA JEE (Main) Paper 1 papers (ADR-276).
 *
 * Learnivo does not copy NTA's papers. The bundled index (officialJeeData.ts) only says where each
 * question's pictures sit inside NTA's own PDF and what NTA's final answer key says. The app downloads
 * the PDF from NTA's server on the student's device, checks it is byte-for-byte the file that was
 * indexed (size and SHA-256), and cuts the original question pictures out of it.
 */
import { topicKeyOf } from './mastery';
import type { MockQuestion } from './mock';
import { OFFICIAL_PAPER_DATA, OFFICIAL_PAPER_LIST } from './officialJeeData';

/** A picture inside the official PDF: byte offset, byte length, width and height in pixels. */
export type OfficialImage = readonly [offset: number, length: number, width: number, height: number];

export interface OfficialSide {
  stem: OfficialImage[];
  /** Four entries for a multiple-choice question (pictures of each option); empty for a numerical one. */
  options: OfficialImage[][];
}

/** Where an official question's pictures are. Stored on the quiz question so any device can show it. */
export interface OfficialRef {
  paper: string;
  /** Question number in NTA's paper (1–75). */
  n: number;
  /** NTA's question ID, as printed in the paper and the answer key. */
  qid: string;
  en: OfficialSide;
  hi?: OfficialSide;
}

export type OfficialSubject = 'Mathematics' | 'Physics' | 'Chemistry';
export const OFFICIAL_SUBJECTS: readonly OfficialSubject[] = ['Mathematics', 'Physics', 'Chemistry'];

export interface OfficialPaperMeta {
  id: string;
  exam: 'jee';
  /** Exam date, YYYY-MM-DD (India). */
  date: string;
  shift: number;
  session: number;
  /** Paper name as NTA printed it. */
  ntaName: string;
  /** NTA's file: the only place the questions are downloaded from. */
  url: string;
  size: number;
  sha256: string;
  /** Questions in NTA's paper. */
  total: number;
  /** Questions Learnivo can show (pictures intact and an official answer). */
  usable: number;
  bySubject: Record<OfficialSubject, number>;
  hindi: boolean;
  key: { title: string; url: string };
}

export type OfficialAnswer =
  | { kind: 'options'; correct: number[] }
  | { kind: 'numeric'; values: number[] }
  | { kind: 'dropped' }
  | { kind: 'any-non-negative-integer' };

export interface OfficialQuestion {
  ref: OfficialRef;
  subject: OfficialSubject;
  section: 'A' | 'B';
  type: 'mcq' | 'numeric';
  answer: OfficialAnswer;
}

export const OFFICIAL_PAPERS: readonly OfficialPaperMeta[] = OFFICIAL_PAPER_LIST;
/** JEE Main Paper 1: 3 hours, 75 questions, +4 for a right answer, −1 for a wrong one. */
export const OFFICIAL_JEE_RULES = { minutes: 180, questions: 75, right: 4, wrong: 1 } as const;

export const officialPaper = (id: string): OfficialPaperMeta | undefined => OFFICIAL_PAPERS.find((p) => p.id === id);
/** A full timed paper needs every question; papers with gaps can still be practised by subject. */
export const isCompletePaper = (p: OfficialPaperMeta): boolean => p.usable === p.total && p.total === OFFICIAL_JEE_RULES.questions;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "2 April 2026 · Shift 1" */
export function officialPaperTitle(p: Pick<OfficialPaperMeta, 'date' | 'shift'>): string {
  const [y, m, d] = p.date.split('-').map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y} · Shift ${p.shift}`;
}

const SUBJECT_OF: Record<string, OfficialSubject> = { M: 'Mathematics', P: 'Physics', C: 'Chemistry' };

function decodeSide(s: string): OfficialSide {
  const parts = s.split('/');
  const imgs = (x: string): OfficialImage[] =>
    x
      ? x.split('+').map((im) => {
          const [o, l, w, h] = im.split('.').map((v) => parseInt(v, 36));
          return [o!, l!, w!, h!] as const;
        })
      : [];
  return { stem: imgs(parts[0] ?? ''), options: parts.slice(1).map(imgs) };
}

function decodeAnswer(a: string): OfficialAnswer {
  if (a === 'd') return { kind: 'dropped' };
  if (a === 'a') return { kind: 'any-non-negative-integer' };
  const nums = a.slice(1).split(',').map(Number);
  return a[0] === 'o' ? { kind: 'options', correct: nums } : { kind: 'numeric', values: nums };
}

const decoded = new Map<string, OfficialQuestion[]>();
/** The usable questions of a paper, in NTA's order. */
export function officialQuestionsOf(paperId: string): OfficialQuestion[] {
  const hit = decoded.get(paperId);
  if (hit) return hit;
  const raw = OFFICIAL_PAPER_DATA[paperId];
  if (!raw) return [];
  const qs = raw.split('\n').map((line): OfficialQuestion => {
    const [n, qid, subj, section, type, ans, en, hi] = line.split(';');
    return {
      ref: { paper: paperId, n: Number(n), qid: qid!, en: decodeSide(en!), ...(hi ? { hi: decodeSide(hi) } : {}) },
      subject: SUBJECT_OF[subj!]!,
      section: section === 'B' ? 'B' : 'A',
      type: type === 'n' ? 'numeric' : 'mcq',
      answer: decodeAnswer(ans!),
    };
  });
  decoded.set(paperId, qs);
  return qs;
}

/** "Official answer (NTA final key): C." and the like, for the explanation shown after answering. */
export function officialAnswerNote(q: OfficialQuestion): string {
  const letter = (i: number) => String.fromCharCode(65 + i);
  switch (q.answer.kind) {
    case 'options':
      return q.answer.correct.length > 1
        ? `NTA's final answer key accepts ${q.answer.correct.map(letter).join(' or ')}.`
        : `NTA's final answer key: ${letter(q.answer.correct[0]!)}.`;
    case 'numeric':
      return q.answer.values.length > 1 ? `NTA's final answer key accepts ${q.answer.values.join(' or ')}.` : `NTA's final answer key: ${q.answer.values[0]}.`;
    case 'dropped':
      return 'NTA dropped this question from the paper, so every candidate got full marks for it.';
    case 'any-non-negative-integer':
      return 'NTA’s final answer key accepts any whole number from 0 up, so every such answer gets full marks.';
  }
}

/**
 * An official question as an ordinary quiz / mock question. The prompt and option texts are
 * placeholders for search and screen readers; screens show the pictures from `official`.
 */
export function officialQuizQuestion(q: OfficialQuestion, paper: OfficialPaperMeta): MockQuestion {
  const where = `JEE Main ${officialPaperTitle(paper)}, question ${q.ref.n} (${q.subject})`;
  const base = {
    id: `nta-${q.ref.qid}`,
    prompt: `Official NTA paper: ${where}. The question is shown as a picture from NTA's paper.`,
    explanation: `${officialAnswerNote(q)} NTA publishes answers only, not worked solutions.`,
    official: q.ref,
    topicKey: topicKeyOf(q.subject, 'JEE Main official papers'),
    topicLabel: `${q.subject} · Official papers`,
    sourceQuizId: '',
  };
  const a = q.answer;
  if (q.type === 'mcq') {
    const correct = a.kind === 'options' ? a.correct : [0];
    return { ...base, options: ['Option A', 'Option B', 'Option C', 'Option D'], answerIndex: correct[0]!, ...(correct.length > 1 ? { alsoAccept: correct.slice(1) } : {}), ...(a.kind === 'dropped' ? { dropped: true } : {}) };
  }
  const values = a.kind === 'numeric' ? a.values : [0];
  return {
    ...base,
    kind: 'numeric',
    options: [],
    answerIndex: -1,
    answerValue: values[0]!,
    tolerance: 0,
    ...(values.length > 1 ? { alsoAccept: values.slice(1) } : {}),
    ...(a.kind === 'dropped' ? { dropped: true } : {}),
    ...(a.kind === 'any-non-negative-integer' ? { acceptAny: 'non-negative-integer' as const } : {}),
  };
}

/** Questions for a full paper (every subject) or one subject, in NTA's order. */
export function officialPaperQuestions(paperId: string, subject?: OfficialSubject): MockQuestion[] {
  const paper = officialPaper(paperId);
  if (!paper) return [];
  return officialQuestionsOf(paperId)
    .filter((q) => !subject || q.subject === subject)
    .map((q) => officialQuizQuestion(q, paper));
}

/** True when the downloaded bytes are the file that was indexed. */
export function officialFileMatches(paper: Pick<OfficialPaperMeta, 'size' | 'sha256'>, size: number, sha256Hex: string): boolean {
  return size === paper.size && sha256Hex.toLowerCase() === paper.sha256;
}

/** Every picture lies inside the file and starts and ends like a JPEG. */
export function officialImageValid(bytes: Uint8Array, img: OfficialImage): boolean {
  const [o, l] = img;
  if (!(o >= 0 && l > 4 && o + l <= bytes.length)) return false;
  return bytes[o] === 0xff && bytes[o + 1] === 0xd8 && bytes[o + l - 2] === 0xff && bytes[o + l - 1] === 0xd9;
}
