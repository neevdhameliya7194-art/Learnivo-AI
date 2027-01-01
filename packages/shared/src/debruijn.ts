/**
 * De Bruijn sequences: the shortest ring of symbols that contains every word of n letters exactly
 * once. Built letter by letter with the "largest letter first" rule, which walks an Euler circuit of
 * the De Bruijn graph, and a check of the student's own ring. Deterministic, no AI.
 */

export const DEBRUIJN_LIMITS = { minK: 2, maxK: 4, minN: 2, maxN: 6, maxWords: 64, maxOwn: 80 } as const;

export interface DebruijnInput {
  /** Number of different letters, 0 to k − 1. */
  k: number;
  /** Length of a word. */
  n: number;
  /** The student's own ring, or '' when none was typed. */
  own: string;
}

export interface DebruijnStep {
  /** The last n − 1 letters written: the point of the graph we stand on. */
  node: string;
  digit: string;
  /** The new word, which is also the edge walked. */
  word: string;
  /** Larger letters that were refused because their word had been used. */
  refused: string[];
  note: string;
}

export interface DebruijnCheck {
  length: number;
  missing: string[];
  repeated: string[];
  perfect: boolean;
  text: string;
}

export interface DebruijnResult {
  input: DebruijnInput;
  words: number;
  nodes: number;
  /** The ring, k^n letters. */
  ring: string;
  /** The ring opened out, so that every word can be read without wrapping round. */
  line: string;
  steps: DebruijnStep[];
  /** How many different rings exist, not counting turns of the same ring. */
  rings: number;
  /** Key presses if every word is typed on its own. */
  separate: number;
  check: DebruijnCheck | null;
  lines: string[];
  answer: string;
}

/** Whole numbers up to 15 digits in full, larger ones in powers of ten. */
export function showDebruijnCount(x: number): string {
  if (x < 1e15) return String(Math.round(x));
  const e = Math.floor(Math.log10(x));
  const up = [...String(e)].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]).join('');
  return `about ${Number((x / 10 ** e).toPrecision(4))} × 10${up}`;
}

/** Different rings for k letters and words of n: (k!)^(k^(n−1)) / k^n. */
export function countDebruijnRings(k: number, n: number): number {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return f ** (k ** (n - 1)) / k ** n;
}

export function parseDebruijn(f: { k: string; n: string; own: string }): { values?: DebruijnInput; error?: string } {
  const L = DEBRUIJN_LIMITS;
  const whole = (s: string) => (/^\d{1,3}$/.test(s.trim()) ? Number(s) : NaN);
  const k = whole(f.k);
  const n = whole(f.n);
  if (!(k >= L.minK && k <= L.maxK)) return { error: `The number of letters must be a whole number from ${L.minK} to ${L.maxK}.` };
  if (!(n >= L.minN && n <= L.maxN)) return { error: `The word length must be a whole number from ${L.minN} to ${L.maxN}.` };
  if (k ** n > L.maxWords) return { error: `${k} letters and words of ${n} make ${k ** n} words. This page draws up to ${L.maxWords}, so make one of them smaller.` };
  const own = f.own.replace(/[\s,]+/g, '');
  if (own) {
    const bad = [...own].find((ch) => !(ch >= '0' && ch < String(k)));
    if (bad) return { error: `"${bad}" is not one of the letters 0 to ${k - 1}.` };
    if (own.length < n) return { error: `Your ring needs at least ${n} letters, the length of one word.` };
    if (own.length > L.maxOwn) return { error: `Keep your ring to ${L.maxOwn} letters.` };
  }
  return { values: { k, n, own } };
}

/** Every word of n letters, in counting order. */
export const debruijnWords = (k: number, n: number): string[] => Array.from({ length: k ** n }, (_, i) => i.toString(k).padStart(n, '0'));

/** Reads every word round a ring and lists those missing or met more than once. */
export function checkDebruijnRing(ring: string, k: number, n: number): DebruijnCheck {
  const seen = new Map<string, number>();
  const round = ring + ring.slice(0, n - 1);
  for (let i = 0; i < ring.length; i++) {
    const w = round.slice(i, i + n);
    seen.set(w, (seen.get(w) ?? 0) + 1);
  }
  const all = debruijnWords(k, n);
  const missing = all.filter((w) => !seen.has(w));
  const repeated = all.filter((w) => (seen.get(w) ?? 0) > 1);
  const perfect = !missing.length && !repeated.length;
  const list = (xs: string[]) => (xs.length > 8 ? `${xs.slice(0, 8).join(', ')} and ${xs.length - 8} more` : xs.join(', '));
  const text = perfect
    ? `Your ring is a De Bruijn sequence: all ${all.length} words appear exactly once.`
    : `Your ring of ${ring.length} is not a De Bruijn sequence. ${missing.length ? `Missing: ${list(missing)}.` : 'No word is missing.'} ${repeated.length ? `Met more than once: ${list(repeated)}.` : 'No word is repeated.'}`;
  return { length: ring.length, missing, repeated, perfect, text };
}

export function solveDebruijn(input: DebruijnInput): DebruijnResult {
  const { k, n, own } = input;
  const words = k ** n;
  const nodes = k ** (n - 1);
  // Start on 00…0 and always write the largest letter whose word is new.
  let text = '0'.repeat(n - 1);
  const used = new Set<string>();
  const steps: DebruijnStep[] = [];
  while (used.size < words) {
    const node = text.slice(text.length - (n - 1));
    const refused: string[] = [];
    let d = k - 1;
    while (d >= 0 && used.has(node + d)) refused.push(node + d--);
    if (d < 0) break;
    const word = node + d;
    used.add(word);
    text += d;
    const no = refused.length ? `${refused.join(' and ')} ${refused.length === 1 ? 'is' : 'are'} already used, so write ${d}` : `Write ${d}, the largest letter`;
    steps.push({ node, digit: String(d), word, refused, note: `The last ${n - 1 === 1 ? 'letter is' : `${n - 1} letters are`} ${node}. ${no}. New word: ${word} (${used.size} of ${words}).` });
  }
  // The walk ends where it began, so the first n − 1 zeros are the same as the last ones.
  const ring = text.slice(0, words);
  const separate = n * words;
  const rings = countDebruijnRings(k, n);
  return {
    input,
    words,
    nodes,
    ring,
    line: text,
    steps,
    rings,
    separate,
    check: own ? checkDebruijnRing(own, k, n) : null,
    lines: [
      `Words: k^n = ${k}^${n} = ${words}. Each letter of the ring starts one word, so the ring needs ${words} letters.`,
      `Graph: k^(n−1) = ${nodes} points, one for each word of ${n - 1}, and ${words} arrows, one for each word of ${n}. Every point has ${k} arrows in and ${k} out, so an Euler circuit exists.`,
      `Opened out into a line, repeat the first ${n - 1} letter${n === 2 ? '' : 's'} at the end: ${words} + ${n - 1} = ${text.length} letters.`,
      `Different rings: (k!)^(k^(n−1)) / k^n = ${showDebruijnCount(rings)}.`,
    ],
    answer: `The ring ${ring} holds all ${words} words of ${n} letters, each exactly once. Typing it as a line takes ${text.length} key presses instead of ${separate}.`,
  };
}
