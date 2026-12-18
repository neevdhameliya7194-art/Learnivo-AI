/**
 * Boyer–Moore string matching: the pattern is compared right to left, and on a mismatch it jumps
 * ahead by a precomputed shift:
 *  - bad character: line the mismatched text character up with its last occurrence in the
 *    pattern (shift = j − last[c], at least 1; a character not in the pattern skips past it);
 *  - good suffix (strong rule): line the suffix that already matched up with its rightmost other
 *    copy in the pattern that is preceded by a different character, or with the longest prefix
 *    that is also a suffix of it;
 *  - full Boyer–Moore takes the larger of the two shifts;
 *  - Horspool always uses the bad-character shift of the text character under the pattern's last
 *    position, whichever character mismatched.
 * Shifts count from 0. Deterministic, no AI.
 */

export const BOYERMOORE_LIMITS = { maxText: 40, maxPattern: 10 } as const;

export type BoyerMooreMode = 'full' | 'bad' | 'horspool';

export const BOYERMOORE_MODES: { id: BoyerMooreMode; label: string }[] = [
  { id: 'full', label: 'Bad character + good suffix' },
  { id: 'bad', label: 'Bad character only' },
  { id: 'horspool', label: 'Horspool' },
];

export const BOYERMOORE_EXAMPLES = [
  { label: 'HERE IS A SIMPLE EXAMPLE', text: 'HERE IS A SIMPLE EXAMPLE', pattern: 'EXAMPLE', mode: 'full' as BoyerMooreMode },
  { label: 'Good suffix pays off', text: 'GCATCGCAGAGAGTATACAGTACG', pattern: 'GCAGAGAG', mode: 'full' as BoyerMooreMode },
  { label: 'Bad character only', text: 'TRUSTHARDTOOTHBRUSHES', pattern: 'TOOTH', mode: 'bad' as BoyerMooreMode },
  { label: 'Horspool, abracadabra', text: 'abracadabra', pattern: 'abra', mode: 'horspool' as BoyerMooreMode },
] as const;

export interface BoyerMooreInput {
  text: string;
  pattern: string;
  mode: BoyerMooreMode;
}

export interface BoyerMooreAlignment {
  shift: number;
  /** Pattern index of the mismatch, or −1 when every character matched. */
  mismatchAt: number;
  /** The text character at the mismatch (or under the last position, for Horspool). */
  badChar: string;
  comparisons: number;
  match: boolean;
  /** The shifts each rule allows; null when the mode does not use that rule. */
  badShift: number | null;
  goodShift: number | null;
  /** How far the pattern then moves. */
  move: number;
  note: string;
}

export interface BoyerMooreResult {
  input: BoyerMooreInput;
  n: number;
  m: number;
  /** Last index of each pattern character (Horspool: in the pattern without its last character). */
  lastTable: { ch: string; last: number }[];
  /** Horspool: shift for each character that has one, and m for every other. */
  horspoolTable: { ch: string; shift: number }[];
  /** Strong good-suffix shift for a mismatch at each pattern index 0 … m − 1. */
  goodSuffix: number[];
  /** Shift after a full match (the pattern's smallest period). */
  matchShift: number;
  alignments: BoyerMooreAlignment[];
  matches: number[];
  comparisons: number;
  naiveComparisons: number;
  answer: string;
}

const show = (ch: string) => (ch === ' ' ? '␣' : ch);
const list = (xs: number[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const plural = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;

export function parseBoyerMoore(text: string, pattern: string, mode: BoyerMooreMode): { values?: BoyerMooreInput; error?: string } {
  const L = BOYERMOORE_LIMITS;
  if (!text) return { error: 'Type the text to search.' };
  if (!pattern) return { error: 'Type the pattern to find.' };
  if (text.length > L.maxText) return { error: `Keep the text to ${L.maxText} characters or fewer.` };
  if (pattern.length > L.maxPattern) return { error: `Keep the pattern to ${L.maxPattern} characters or fewer.` };
  if (pattern.length > text.length) return { error: 'The pattern is longer than the text, so it cannot occur.' };
  for (const [name, s] of [['text', text], ['pattern', pattern]] as const) {
    const bad = [...s].find((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) > 126);
    if (bad !== undefined) return { error: `"${bad}" in the ${name} is not allowed: use only printable ASCII characters.` };
  }
  return { values: { text, pattern, mode } };
}

/** Strong good-suffix shift for a mismatch at index j (j = −1 means the whole pattern matched). */
export function boyerMooreGoodShift(p: string, j: number): number {
  const m = p.length;
  for (let k = 1; k < m; k++) {
    let ok = true;
    for (let i = j + 1; i < m && ok; i++) if (i - k >= 0 && p[i - k] !== p[i]) ok = false;
    if (ok && j >= 0 && j - k >= 0 && p[j - k] === p[j]) ok = false;
    if (ok) return k;
  }
  return m;
}

export function solveBoyerMoore(input: BoyerMooreInput): BoyerMooreResult {
  const { text, pattern: p, mode } = input;
  const n = text.length;
  const m = p.length;
  const last = new Map<string, number>();
  for (let i = 0; i < m; i++) last.set(p[i]!, i);
  const lastBefore = new Map<string, number>();
  for (let i = 0; i < m - 1; i++) lastBefore.set(p[i]!, i);
  const goodSuffix = Array.from({ length: m }, (_, j) => boyerMooreGoodShift(p, j));
  const matchShift = boyerMooreGoodShift(p, -1);
  const horspool = (ch: string) => (lastBefore.has(ch) ? m - 1 - lastBefore.get(ch)! : m);

  const alignments: BoyerMooreAlignment[] = [];
  let s = 0;
  while (s + m <= n) {
    let j = m - 1;
    let cmp = 0;
    while (j >= 0) {
      cmp++;
      if (text[s + j] !== p[j]) break;
      j--;
    }
    const match = j < 0;
    let badShift: number | null = null;
    let goodShift: number | null = null;
    let move: number;
    let badChar: string;
    let note: string;
    const where = `Shift ${s}: ${plural(cmp, 'comparison')} from the right`;
    if (mode === 'horspool') {
      badChar = text[s + m - 1]!;
      badShift = horspool(badChar);
      move = badShift;
      const why = lastBefore.has(badChar) ? `its last place in the pattern before the end is ${lastBefore.get(badChar)}, so shift m − 1 − ${lastBefore.get(badChar)} = ${badShift}` : `it is not in the pattern before the end, so shift m = ${m}`;
      note = `${where}${match ? ', a full match' : `, mismatch at pattern index ${j}`}. Horspool looks at the text character under the last position, ${show(badChar)}: ${why}.`;
    } else if (match) {
      badChar = '';
      if (mode === 'full') {
        goodShift = matchShift;
        move = matchShift;
        note = `${where}: all ${m} characters match. Shift by the pattern's smallest period, ${matchShift}, to look for the next match.`;
      } else {
        move = 1;
        note = `${where}: all ${m} characters match. With only the bad-character rule there is no mismatch to use, so shift by 1.`;
      }
    } else {
      badChar = text[s + j]!;
      const l = last.has(badChar) ? last.get(badChar)! : -1;
      badShift = Math.max(1, j - l);
      const bcWhy = l < 0 ? `${show(badChar)} is not in the pattern, so jump past it: ${j} − (−1) = ${j + 1}` : l > j ? `the last ${show(badChar)} in the pattern (index ${l}) is to the right of the mismatch, so the rule gives only 1` : `the last ${show(badChar)} in the pattern is at index ${l}: ${j} − ${l} = ${badShift}`;
      if (mode === 'full') {
        goodShift = goodSuffix[j]!;
        move = Math.max(badShift, goodShift);
        const matched = m - 1 - j;
        const gsWhy = matched === 0 ? `no suffix has matched yet, so the good-suffix shift is ${goodShift}` : `the matched suffix ${p.slice(j + 1)} gives a good-suffix shift of ${goodShift}`;
        note = `${where}, mismatch at pattern index ${j} (text ${show(badChar)}, pattern ${show(p[j]!)}). Bad character: ${bcWhy}. Good suffix: ${gsWhy}. Shift by the larger, ${move}.`;
      } else {
        move = badShift;
        note = `${where}, mismatch at pattern index ${j} (text ${show(badChar)}, pattern ${show(p[j]!)}). Bad character: ${bcWhy}. Shift by ${move}.`;
      }
    }
    alignments.push({ shift: s, mismatchAt: j, badChar, comparisons: cmp, match, badShift, goodShift, move, note });
    s += move;
  }

  let naiveComparisons = 0;
  for (let t = 0; t + m <= n; t++)
    for (let i = 0; i < m; i++) {
      naiveComparisons++;
      if (text[t + i] !== p[i]) break;
    }

  const matches = alignments.filter((a) => a.match).map((a) => a.shift);
  const comparisons = alignments.reduce((a, b) => a + b.comparisons, 0);
  const name = mode === 'full' ? 'Boyer–Moore' : mode === 'bad' ? 'Boyer–Moore with only the bad-character rule' : 'Horspool';
  const where = matches.length ? `${p} occurs at shift${matches.length === 1 ? '' : 's'} ${list(matches)}` : `${p} does not occur in the text`;
  const answer = `${where}. ${name} tried ${plural(alignments.length, 'alignment')} of the ${n - m + 1} possible and made ${plural(comparisons, 'character comparison')}; the naive method makes ${naiveComparisons}.`;

  const chars = [...new Set(p)];
  return {
    input,
    n,
    m,
    lastTable: chars.map((ch) => ({ ch, last: last.get(ch)! })),
    horspoolTable: chars.filter((ch) => lastBefore.has(ch)).map((ch) => ({ ch, shift: horspool(ch) })),
    goodSuffix,
    matchShift,
    alignments,
    matches,
    comparisons,
    naiveComparisons,
    answer,
  };
}
