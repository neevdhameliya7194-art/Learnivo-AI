import { fQuantileUpper, fUpper, type AnovaAlpha } from './anova';

/**
 * Latin square design: every treatment (letter) stands once in each row and once in each column,
 * so two nuisance factors are removed from the error at once. Analysis of variance with F tests.
 * Deterministic, no AI.
 */

export const LATIN_LIMITS = { min: 3, max: 6, maxValue: 1e6 } as const;

export interface LatinInput {
  /** Treatment number (0 = A) of each cell. */
  letters: number[][];
  values: number[][];
  alpha: AnovaAlpha;
}

export interface LatinFactor {
  name: 'Rows' | 'Columns' | 'Treatments';
  totals: number[];
  ss: number;
  ms: number;
  f: number;
  p: number;
  reject: boolean;
}

export interface LatinResult {
  input: LatinInput;
  n: number;
  rows: LatinFactor;
  columns: LatinFactor;
  treatments: LatinFactor;
  /** Mean of each treatment. */
  means: number[];
  sst: number;
  sse: number;
  dfe: number;
  mse: number;
  critical: number;
  /** F for the treatments if rows and columns had been ignored. */
  plainF: number;
  plainP: number;
  lines: string[];
  answer: string;
}

export const showLatin = (x: number): string => (Math.abs(x) < 1e-9 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
const s4 = showLatin;
/** The correction factor is large and subtracted, so it needs more digits. */
const s7 = (x: number) => String(Number(x.toPrecision(7)));
const showP = (p: number) => (p < 0.0001 ? 'p < 0.0001' : `p = ${s4(p)}`);
export const latinLetter = (i: number): string => 'ABCDEF'[i]!;

export function parseLatin(text: string, alpha: AnovaAlpha): { values?: LatinInput; error?: string } {
  const L = LATIN_LIMITS;
  const rows = text.split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
  const n = rows.length;
  if (n < L.min || n > L.max) return { error: `Type ${L.min} to ${L.max} rows, one on each line; there ${n === 1 ? 'is' : 'are'} ${n}.` };
  const letters: number[][] = [];
  const values: number[][] = [];
  const all = 'ABCDEF'.slice(0, n);
  for (const [i, row] of rows.entries()) {
    const cells = row.replace(/−/g, '-').split(/[\s,]+/).filter(Boolean);
    if (cells.length !== n) return { error: `Row ${i + 1} has ${cells.length} cell${cells.length === 1 ? '' : 's'}, but a square with ${n} rows needs ${n}.` };
    const [ls, vs]: [number[], number[]] = [[], []];
    for (const cell of cells) {
      const m = /^([A-Za-z])[:=]?(-?(?:\d+\.?\d*|\.\d+))$/.exec(cell);
      const letter = m ? all.indexOf(m[1]!.toUpperCase()) : -1;
      if (!m || letter < 0 || Math.abs(Number(m[2])) > L.maxValue) return { error: `Row ${i + 1}: "${cell}" is not readable. Write a letter from A to ${all[n - 1]} and the result together, such as A12.` };
      if (ls.includes(letter)) return { error: `Row ${i + 1} has ${all[letter]} twice. Every letter must stand once in each row.` };
      ls.push(letter);
      vs.push(Number(m[2]));
    }
    letters.push(ls);
    values.push(vs);
  }
  for (let j = 0; j < n; j++) {
    const column = letters.map((r) => r[j]!);
    const twice = column.find((x, i) => column.indexOf(x) !== i);
    if (twice !== undefined) return { error: `Column ${j + 1} has ${all[twice]} twice. Every letter must stand once in each column.` };
  }
  const s = split(letters, values);
  if (s.sse <= 1e-10 * Math.max(1, s.sst)) return { error: 'Rows, columns and treatments explain the values exactly, so the error is 0 and F cannot be worked out.' };
  return { values: { letters, values, alpha } };
}

function split(letters: readonly (readonly number[])[], values: readonly (readonly number[])[]) {
  const n = values.length;
  const add = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
  const idx = Array.from({ length: n }, (_, i) => i);
  const rowT = values.map(add);
  const colT = idx.map((j) => add(values.map((r) => r[j]!)));
  const treT = idx.map((t) => add(values.map((r, i) => r[letters[i]!.indexOf(t)]!)));
  const grand = add(rowT);
  const mean = grand / (n * n);
  // Around the mean instead of the correction factor, which loses digits for large values.
  const ss = (totals: number[]) => n * add(totals.map((t) => (t / n - mean) ** 2));
  const sst = add(values.flat().map((x) => (x - mean) ** 2));
  const sse = add(values.flatMap((r, i) => r.map((x, j) => (x - rowT[i]! / n - colT[j]! / n - treT[letters[i]![j]!]! / n + 2 * mean) ** 2)));
  return { n, rowT, colT, treT, grand, sst, ssr: ss(rowT), ssc: ss(colT), sstr: ss(treT), sse };
}

export function solveLatin(input: LatinInput): LatinResult {
  const { alpha } = input;
  const { n, rowT, colT, treT, grand, sst, ssr, ssc, sstr, sse } = split(input.letters, input.values);
  const df = n - 1;
  const dfe = (n - 1) * (n - 2);
  const mse = sse / dfe;
  const critical = fQuantileUpper(alpha, df, dfe);
  const factor = (name: LatinFactor['name'], totals: number[], ss: number): LatinFactor => {
    const f = ss / df / mse;
    return { name, totals, ss, ms: ss / df, f, p: fUpper(f, df, dfe), reject: f > critical };
  };
  const rows = factor('Rows', rowT, ssr);
  const columns = factor('Columns', colT, ssc);
  const treatments = factor('Treatments', treT, sstr);
  const dfPlain = n * n - n;
  const plainF = treatments.ms / ((sst - sstr) / dfPlain);
  const plainP = fUpper(plainF, df, dfPlain);
  const means = treT.map((t) => t / n);
  const cf = (grand * grand) / (n * n);
  const verdict = (x: LatinFactor) => `${x.name}: F(${df}, ${dfe}) = ${s4(x.ms)} ÷ ${s4(mse)} = ${s4(x.f)}, ${showP(x.p)}: ${x.reject ? 'the means differ' : 'no significant difference'}.`;
  const order = means.map((_, i) => i).sort((a, b) => means[b]! - means[a]! || a - b);
  return {
    input,
    n,
    rows,
    columns,
    treatments,
    means,
    sst,
    sse,
    dfe,
    mse,
    critical,
    plainF,
    plainP,
    lines: [
      `Grand total G = ${s7(grand)}, correction factor G² ÷ ${n * n} = ${s7(cf)}. Total SS = Σx² − ${s7(cf)} = ${s4(sst)}.`,
      `Totals of the treatments: ${treT.map((t, i) => `${latinLetter(i)} ${s4(t)}`).join(', ')}. Treatment SS = Σ(total)² ÷ ${n} − ${s7(cf)} = ${s4(sstr)}.`,
      `In the same way, rows SS = ${s4(ssr)} and columns SS = ${s4(ssc)}.`,
      `Error SS = ${s4(sst)} − ${s4(ssr)} − ${s4(ssc)} − ${s4(sstr)} = ${s4(sse)}, with (${n} − 1)(${n} − 2) = ${dfe} degrees of freedom.`,
      verdict(treatments),
      verdict(rows),
      verdict(columns),
      `Critical value at the ${alpha * 100}% level: F(${df}, ${dfe}) = ${s4(critical)}.`,
      `If rows and columns were ignored, F for the treatments would be ${s4(plainF)} with ${showP(plainP)}, because their differences would count as error.`,
    ],
    answer: `At the ${alpha * 100}% level the treatments ${treatments.reject ? 'differ' : 'do not differ significantly'}: F = ${s4(treatments.f)}, ${showP(treatments.p)}. Highest mean: ${latinLetter(order[0]!)} with ${s4(means[order[0]!]!)}.`,
  };
}
