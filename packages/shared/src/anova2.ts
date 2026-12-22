import { fQuantileUpper, fUpper, type AnovaAlpha } from './anova';

/**
 * Two-way analysis of variance with one observation per cell (a randomised block design): the total
 * variation splits into rows, columns and error, and each factor is tested against the error mean
 * square. Deterministic, no AI.
 */

export const ANOVA2_LIMITS = { min: 2, max: 8, maxValue: 1e6 } as const;

export interface Anova2Input {
  /** data[row][column]. */
  data: number[][];
  alpha: AnovaAlpha;
}

export interface Anova2Factor {
  name: 'Rows' | 'Columns';
  ss: number;
  df: number;
  ms: number;
  f: number;
  critical: number;
  p: number;
  reject: boolean;
}

export interface Anova2Result {
  input: Anova2Input;
  rowMeans: number[];
  columnMeans: number[];
  grand: number;
  sst: number;
  sse: number;
  dfe: number;
  mse: number;
  rows: Anova2Factor;
  columns: Anova2Factor;
  /** F for the columns if the rows were ignored, as in one-way ANOVA. */
  oneWayF: number;
  oneWayP: number;
  lines: string[];
  answer: string;
}

export const showAnova2 = (x: number): string => {
  const v = Number(x.toPrecision(4));
  return (Math.abs(x) < 1e-10 ? '0' : String(v)).replace('-', '−');
};
const showP = (p: number) => (p < 0.0001 ? 'below 0.0001' : p.toFixed(4));

export function parseAnova2(text: string, alpha: AnovaAlpha): { values?: Anova2Input; error?: string } {
  const L = ANOVA2_LIMITS;
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < L.min || lines.length > L.max) return { error: `Type ${L.min} to ${L.max} rows, one on each line.` };
  const data: number[][] = [];
  for (let i = 0; i < lines.length; i++) {
    const words = lines[i]!.split(/[\s,]+/).filter(Boolean);
    const bad = words.find((w) => !Number.isFinite(Number(w.replace(/−/g, '-'))) || Math.abs(Number(w.replace(/−/g, '-'))) > L.maxValue);
    if (bad !== undefined) return { error: `Row ${i + 1}: "${bad}" is not a number this lab can use.` };
    data.push(words.map((w) => Number(w.replace(/−/g, '-'))));
  }
  const c = data[0]!.length;
  if (c < L.min || c > L.max) return { error: `Each row needs ${L.min} to ${L.max} numbers.` };
  const uneven = data.findIndex((r) => r.length !== c);
  if (uneven >= 0) return { error: `Row ${uneven + 1} has ${data[uneven]!.length} number${data[uneven]!.length === 1 ? '' : 's'} but row 1 has ${c}. Every cell needs one value.` };
  const values = { data, alpha };
  const s = split(data);
  if (s.sse <= 1e-10 * Math.max(1, s.sst)) return { error: 'The rows and columns explain the values exactly, so the error is 0 and F cannot be worked out.' };
  return { values };
}

function split(data: readonly (readonly number[])[]) {
  const r = data.length;
  const c = data[0]!.length;
  const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const rowMeans = data.map(mean);
  const columnMeans = Array.from({ length: c }, (_, j) => mean(data.map((x) => x[j]!)));
  const grand = mean(rowMeans);
  const sst = data.flat().reduce((a, x) => a + (x - grand) ** 2, 0);
  const ssr = c * rowMeans.reduce((a, m) => a + (m - grand) ** 2, 0);
  const ssc = r * columnMeans.reduce((a, m) => a + (m - grand) ** 2, 0);
  const sse = data.reduce((a, row, i) => a + row.reduce((b, x, j) => b + (x - rowMeans[i]! - columnMeans[j]! + grand) ** 2, 0), 0);
  return { r, c, rowMeans, columnMeans, grand, sst, ssr, ssc, sse };
}

export function solveAnova2(input: Anova2Input): Anova2Result {
  const { r, c, rowMeans, columnMeans, grand, sst, ssr, ssc, sse } = split(input.data);
  const { alpha } = input;
  const dfe = (r - 1) * (c - 1);
  const mse = sse / dfe;
  const factor = (name: 'Rows' | 'Columns', ss: number, df: number): Anova2Factor => {
    const ms = ss / df;
    const f = ms / mse;
    const critical = fQuantileUpper(alpha, df, dfe);
    return { name, ss, df, ms, f, critical, p: fUpper(f, df, dfe), reject: f > critical };
  };
  const rows = factor('Rows', ssr, r - 1);
  const columns = factor('Columns', ssc, c - 1);
  const dfw = c * (r - 1);
  const oneWayF = columns.ms / ((ssr + sse) / dfw);
  const oneWayP = fUpper(oneWayF, c - 1, dfw);
  const s = showAnova2;
  const total = input.data.flat().reduce((a, b) => a + b, 0);
  const cf = (total * total) / (r * c);
  const pct = `${alpha * 100}%`;
  const verdict = (x: Anova2Factor) => `${x.name}: F(${x.df}, ${dfe}) = ${s(x.ms)}/${s(mse)} = ${s(x.f)}, critical value ${s(x.critical)}, p ${x.p < 0.0001 ? showP(x.p) : `= ${showP(x.p)}`}: ${x.reject ? 'the means differ' : 'no significant difference'}.`;
  return {
    input,
    rowMeans,
    columnMeans,
    grand,
    sst,
    sse,
    dfe,
    mse,
    rows,
    columns,
    oneWayF,
    oneWayP,
    lines: [
      `Grand total G = ${s(total)}, correction factor G²/N = ${s(total)}²/${r * c} = ${s(cf)}.`,
      `Total SS = Σx² − G²/N = ${s(sst)}.`,
      `Rows SS = Σ(row total)²/${c} − G²/N = ${s(ssr)}. Columns SS = Σ(column total)²/${r} − G²/N = ${s(ssc)}.`,
      `Error SS = total − rows − columns = ${s(sst)} − ${s(ssr)} − ${s(ssc)} = ${s(sse)}, with (${r} − 1)(${c} − 1) = ${dfe} degree${dfe === 1 ? '' : 's'} of freedom.`,
      verdict(rows),
      verdict(columns),
      `If the rows were ignored (one-way ANOVA), F for the columns would be ${s(oneWayF)} with p ${oneWayP < 0.0001 ? showP(oneWayP) : `= ${showP(oneWayP)}`}, because the row differences would count as error.`,
    ],
    answer: `At the ${pct} level, ${
      rows.reject && columns.reject
        ? 'both the row means and the column means differ'
        : rows.reject
          ? 'the row means differ, but the column means do not differ significantly'
          : columns.reject
            ? 'the column means differ, but the row means do not differ significantly'
            : 'neither the rows nor the columns differ significantly'
    }.`,
  };
}
