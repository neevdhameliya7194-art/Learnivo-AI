/**
 * Typed answers in flashcard review (ADR-167): compares what the student typed with the card's
 * answer and suggests a rating. Deterministic and offline; the student still chooses the rating.
 */
import type { Rating } from './srs';

export type AnswerMatch = 'exact' | 'close' | 'partial' | 'miss';

/** Lower case, no Markdown marks or punctuation, single spaces; keeps letters and digits in any script. */
export function normalizeAnswer(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[`*_~#>[\]()]/g, ' ')
    .replace(/[^\p{L}\p{N}\s.+\-/^=<>]/gu, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Edit distance where swapping two neighbouring letters ("netwrok") counts as one edit
 * (optimal string alignment), with an early exit once it must exceed `max`.
 */
export function boundedEditDistance(a: string, b: string, max = Infinity): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let prevMin = 0;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2]! + 1);
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    // A swap can reach back two rows, so stop only when both recent rows are past the limit.
    if (rowMin > max && prevMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
    prevMin = rowMin;
  }
  return Math.min(prev[b.length]!, max + 1);
}

const STOP = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'is', 'are', 'and', 'or', 'for', 'on', 'it', 'by', 'with', 'as', 'that', 'this']);
/** The digits and maths symbols of a normalised answer, in order. */
const symbols = (s: string) => s.replace(/[^\d+\-*/^=<>.]/g, '');
const words = (s: string) => s.split(' ').filter((w) => w && !STOP.has(w));

export interface TypedAnswerResult {
  match: AnswerMatch;
  /** Share of the answer's key words the student typed, 0–1. */
  coverage: number;
  suggested: Rating;
}

export function checkTypedAnswer(typed: string, answer: string): TypedAnswerResult {
  const t = normalizeAnswer(typed);
  const a = normalizeAnswer(answer);
  if (!t) return { match: 'miss', coverage: 0, suggested: 'again' };
  if (t === a) return { match: 'exact', coverage: 1, suggested: 'good' };
  // Numbers and maths symbols must match exactly: O(1) is not O(n), 1024 is not 1025.
  const symbolsMatch = symbols(t) === symbols(a);
  // Typo tolerance only for answers long enough that one letter is a typo, not a different word (ROM vs RAM).
  const allowed = Math.floor(a.length * 0.15);
  if (symbolsMatch && a.length >= 5 && a.length <= 60 && allowed >= 1 && boundedEditDistance(t, a, allowed) <= allowed) return { match: 'close', coverage: 1, suggested: 'good' };
  const key = [...new Set(words(a))];
  if (!key.length) return { match: 'miss', coverage: 0, suggested: 'again' };
  const typedWords = words(t);
  const fuzzy = (w: string, k: string) => k.length >= 5 && !/[\d+\-*/^=<>.]/.test(k) && boundedEditDistance(w, k, 1) <= 1;
  const hit = key.filter((k) => typedWords.some((w) => w === k || fuzzy(w, k))).length;
  const coverage = hit / key.length;
  if (coverage >= 0.8 && symbolsMatch) return { match: 'close', coverage, suggested: 'good' };
  if (coverage >= 0.8) return { match: 'partial', coverage, suggested: 'hard' };
  if (coverage >= 0.4) return { match: 'partial', coverage, suggested: 'hard' };
  return { match: 'miss', coverage, suggested: 'again' };
}
