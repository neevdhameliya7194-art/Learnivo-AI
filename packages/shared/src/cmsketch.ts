/**
 * Count-min sketch: d rows of w counters. Each word adds 1 to one counter in every row, chosen by
 * that row's hash. The estimate is the smallest of its counters, so it is never too low.
 * Deterministic, no AI.
 */

export const CMS_LIMITS = { minWidth: 2, maxWidth: 12, maxDepth: 4, maxWords: 40 } as const;

export interface CmsInput {
  width: number;
  depth: number;
  words: string[];
  query: string;
}

export interface CmsStep {
  word: string;
  /** Counter that goes up in each row. */
  cells: number[];
  table: number[][];
}

export interface CmsCount {
  word: string;
  real: number;
  estimate: number;
}

export interface CmsResult {
  input: CmsInput;
  steps: CmsStep[];
  table: number[][];
  queryCells: number[];
  queryValues: number[];
  estimate: number;
  real: number;
  counts: CmsCount[];
  /** e·N/w: the overcount stays below this with chance at least 1 − e^−d, for random hashes. */
  bound: number;
  confidence: number;
  answer: string;
}

export const CMS_EXAMPLES: { label: string; width: string; depth: string; words: string; query: string }[] = [
  { label: 'Tea stall', width: '5', depth: '2', words: 'tea coffee tea samosa tea juice coffee tea lassi vada', query: 'tea' },
  { label: 'Too narrow', width: '2', depth: '2', words: 'tea coffee tea samosa tea juice coffee tea lassi vada', query: 'vada' },
  { label: 'Never seen', width: '8', depth: '3', words: 'tea coffee tea samosa tea juice coffee tea lassi vada', query: 'milk' },
];

const CMS_A = [17, 101, 337, 733];
const CMS_B = [5, 71, 3, 29];

/** A number for a word: code = code × 31 + letter, kept below 10007. */
export function cmsCode(word: string): number {
  let code = 0;
  for (const ch of word) code = (code * 31 + ch.codePointAt(0)!) % 10007;
  return code;
}

export function cmsHash(word: string, row: number, width: number): number {
  return ((CMS_A[row]! * cmsCode(word) + CMS_B[row]!) % 10007) % width;
}

const cmsTimes = (n: number) => (n === 1 ? 'once' : `${n} times`);

export function parseCms(t: { width: string; depth: string; words: string; query: string }): { values?: CmsInput; error?: string } {
  const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const [width, depth] = [whole(t.width), whole(t.depth)];
  if (!(width >= CMS_LIMITS.minWidth && width <= CMS_LIMITS.maxWidth)) return { error: `Counters in a row: a whole number from ${CMS_LIMITS.minWidth} to ${CMS_LIMITS.maxWidth}.` };
  if (!(depth >= 1 && depth <= CMS_LIMITS.maxDepth)) return { error: `Rows: a whole number from 1 to ${CMS_LIMITS.maxDepth}.` };
  const split = (s: string) => s.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const words = split(t.words);
  if (!words.length) return { error: 'Type the words that arrive, such as tea coffee tea.' };
  if (words.length > CMS_LIMITS.maxWords) return { error: `Use at most ${CMS_LIMITS.maxWords} words.` };
  const asked = split(t.query);
  if (asked.length !== 1) return { error: 'Ask for exactly one word.' };
  const long = [...words, ...asked].find((x) => x.length > 12);
  if (long) return { error: `“${long.slice(0, 12)}…” is too long. Keep words to 12 characters.` };
  return { values: { width, depth, words, query: asked[0]! } };
}

export function solveCms(input: CmsInput): CmsResult {
  const { width, depth, words, query } = input;
  const cellsOf = (w: string) => Array.from({ length: depth }, (_, i) => cmsHash(w, i, width));
  const table = Array.from({ length: depth }, () => Array<number>(width).fill(0));
  const real = new Map<string, number>();
  const steps = words.map((word) => {
    const cells = cellsOf(word);
    cells.forEach((c, i) => table[i]![c]!++);
    real.set(word, (real.get(word) ?? 0) + 1);
    return { word, cells, table: table.map((row) => [...row]) };
  });
  const guess = (w: string) => Math.min(...cellsOf(w).map((c, i) => table[i]![c]!));
  const counts = [...real].map(([word, n]) => ({ word, real: n, estimate: guess(word) }));
  const queryCells = cellsOf(query);
  const estimate = guess(query);
  const truth = real.get(query) ?? 0;
  const end = estimate === truth ? 'That is exactly right.' : `It really came ${truth === 0 ? 'not at all' : cmsTimes(truth)}: other words share its counters.`;
  return {
    input,
    steps,
    table,
    queryCells,
    queryValues: queryCells.map((c, i) => table[i]![c]!),
    estimate,
    real: truth,
    counts,
    bound: (Math.E * words.length) / width,
    confidence: 1 - Math.exp(-depth),
    answer: `The sketch says “${query}” came ${estimate === 0 ? '0 times' : cmsTimes(estimate)}. ${end}`,
  };
}
