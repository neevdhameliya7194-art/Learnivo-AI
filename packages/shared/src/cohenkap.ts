/**
 * Cohen's kappa for two raters who put the same items into the same categories.
 *   po = Σ n_ii / n,   pe = Σ (row total · column total) / n²,   κ = (po − pe) / (1 − pe)
 * With weights, w_ij is the cost of a disagreement between categories i and j (|i − j| or its
 * square) and κ_w = 1 − Σ w·observed / Σ w·expected. The interval uses the simple large-sample
 * error √(po(1 − po) / (n(1 − pe)²)). Deterministic, no AI.
 */

export const COHENKAP_LIMITS = { size: [2, 5], count: 9999 } as const;
export type KappaWeight = 'none' | 'linear' | 'square';

export interface CohenKapInput {
  /** table[i][j]: items that judge A put in category i and judge B in category j. */
  table: number[][];
  weight: KappaWeight;
}

export interface CohenKapFields {
  table: string;
  weight: KappaWeight;
}

export interface CohenKapResult {
  input: CohenKapInput;
  n: number;
  rows: number[];
  cols: number[];
  /** Counts that luck alone would give. */
  expected: number[][];
  /** Shares of the items. */
  po: number;
  pe: number;
  /** Plain kappa, and the one asked for. */
  plain: number;
  kappa: number;
  /** Interval of the plain kappa, 95%. */
  error: number;
  low: number;
  high: number;
  /** The largest plain kappa that these totals allow. */
  most: number;
  word: string;
  answer: string;
}

export const COHENKAP_EXAMPLES: { label: string; fields: CohenKapFields }[] = [
  { label: 'Two doctors', fields: { table: '20 5\n10 15', weight: 'none' } },
  { label: '91% but poor', fields: { table: '90 4\n5 1', weight: 'none' } },
  { label: 'Grades A, B, C', fields: { table: '18 6 1\n5 20 7\n1 4 18', weight: 'linear' } },
];

export function fmtCohenKap(v: number): string {
  return String(Number(v.toPrecision(4)) + 0).replace('-', '−');
}

/** The words of Landis and Koch (1977). */
export function kappaWord(k: number): string {
  return k < 0 ? 'worse than luck' : k <= 0.2 ? 'slight' : k <= 0.4 ? 'fair' : k <= 0.6 ? 'moderate' : k <= 0.8 ? 'substantial' : 'almost perfect';
}

export function parseCohenKap(f: CohenKapFields): { values?: CohenKapInput; error?: string } {
  const lines = f.table.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  const [lo, hi] = COHENKAP_LIMITS.size;
  if (lines.length < lo || lines.length > hi) return { error: `Type ${lo} to ${hi} rows, one on each line.` };
  const table: number[][] = [];
  for (const [i, l] of lines.entries()) {
    const words = l.split(/[\s,]+/).filter(Boolean);
    const bad = words.find((w) => !/^\d{1,4}$/.test(w));
    if (bad) return { error: `Row ${i + 1}: "${bad}" is not a whole number from 0 to ${COHENKAP_LIMITS.count}.` };
    if (words.length !== lines.length) return { error: `Row ${i + 1} has ${words.length} number${words.length === 1 ? '' : 's'}. The table must be square, so it needs ${lines.length}.` };
    table.push(words.map(Number));
  }
  const n = table.flat().reduce((a, b) => a + b, 0);
  if (!n) return { error: 'All counts are 0. Put in at least one item.' };
  const single = table.some((row, i) => row[i] === n);
  if (single) return { error: 'Both judges used one category only, so kappa is 0 divided by 0.' };
  return { values: { table, weight: f.weight } };
}

export function solveCohenKap(input: CohenKapInput): CohenKapResult {
  const { table, weight } = input;
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const rows = table.map(sum);
  const cols = table.map((_, j) => sum(table.map((r) => r[j]!)));
  const n = sum(rows);
  const expected = rows.map((a) => cols.map((b) => (a * b) / n));
  const po = sum(table.map((r, i) => r[i]!)) / n;
  const pe = sum(expected.map((r, i) => r[i]!)) / n;
  const plain = (po - pe) / (1 - pe);
  const cost = (i: number, j: number) => (weight === 'none' ? Number(i !== j) : weight === 'linear' ? Math.abs(i - j) : (i - j) ** 2);
  const total = (m: number[][]) => sum(m.map((r, i) => sum(r.map((v, j) => v * cost(i, j)))));
  const kappa = weight === 'none' ? plain : 1 - total(table) / total(expected);
  const error = Math.sqrt((po * (1 - po)) / n) / (1 - pe);
  const most = (sum(rows.map((a, i) => Math.min(a, cols[i]!))) / n - pe) / (1 - pe);
  const word = kappaWord(kappa);
  const f = fmtCohenKap;
  const name = weight === 'none' ? 'kappa' : 'weighted kappa';
  const answer = `The judges agree on ${f(100 * po)} % of the items, and luck alone would give ${f(100 * pe)} %. So ${name} is ${f(kappa)}: ${word}${kappa < 0 ? '' : ' agreement'}.`;
  return { input, n, rows, cols, expected, po, pe, plain, kappa, error, low: Math.max(-1, plain - 1.96 * error), high: Math.min(1, plain + 1.96 * error), most, word, answer };
}
