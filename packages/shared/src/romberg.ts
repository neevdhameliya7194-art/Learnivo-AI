/**
 * Romberg integration: Richardson extrapolation of the trapezoidal rule.
 *   R(i, 0) = trapezoidal rule with 2^i strips (each row reuses the previous row's points)
 *   R(i, j) = R(i, j−1) + (R(i, j−1) − R(i−1, j−1)) / (4^j − 1)
 * R(1, 1) is Simpson's rule with 2 strips and R(2, 2) is Boole's rule with 4.
 * The change between the last two diagonal values is given as an error estimate, not a bound.
 * f(x) is read with the safe expression parser in mathlab (no eval). Deterministic, no AI.
 */
import { evalExpr, parseExpr, type Expr } from './mathlab';

export const ROMBERG_LIMITS = { maxLevels: 6, maxAbsLimit: 1000 } as const;

export interface RombergInput {
  f: string;
  a: number;
  b: number;
  levels: number;
}

export interface RombergResult {
  input: RombergInput;
  /** table[i][j] for j ≤ i. */
  table: number[][];
  /** Strip width at each row, h_i = (b − a)/2^i. */
  h: number[];
  best: number;
  /** |R(k, k) − R(k, k − 1)|, a rough error estimate. */
  estimate: number;
  evaluations: number;
  /** The formula with numbers for every extrapolated entry, row by row. */
  lines: string[];
  answer: string;
}

/** Numbers shown to 6 decimal places, since Romberg's point is accuracy; "−" for negatives. */
export const romFix = (v: number) => {
  const s = (Math.round(v * 1e6) / 1e6).toFixed(6);
  return /^-0\.0+$/.test(s) ? s.slice(1) : s.replace('-', '−');
};

const sig = (v: number) => {
  if (v === 0) return '0';
  const s = Number(v.toPrecision(4)).toString();
  return s.replace('-', '−');
};

function readLimit(text: string, which: string): { v?: number; error?: string } {
  const t = text.trim();
  if (!t) return { error: `Type the ${which} limit, such as 0, 1 or pi/2.` };
  const p = parseExpr(t);
  if (!p.expr) return { error: `The ${which} limit is not a number: ${p.error}` };
  const v = evalExpr(p.expr, Number.NaN);
  if (!Number.isFinite(v)) return { error: `The ${which} limit must be a number (it cannot use x).` };
  if (Math.abs(v) > ROMBERG_LIMITS.maxAbsLimit) return { error: `Keep the limits between −${ROMBERG_LIMITS.maxAbsLimit} and ${ROMBERG_LIMITS.maxAbsLimit}.` };
  return { v };
}

export function parseRomberg(fText: string, aText: string, bText: string, levelsText: string): { values?: RombergInput; error?: string } {
  const p = parseExpr(fText);
  if (!p.expr) return { error: p.error };
  const a = readLimit(aText, 'lower');
  if (a.error) return { error: a.error };
  const b = readLimit(bText, 'upper');
  if (b.error) return { error: b.error };
  if (!(a.v! < b.v!)) return { error: 'The lower limit must be less than the upper limit.' };
  const levels = Number(levelsText.trim());
  if (!levelsText.trim() || !Number.isInteger(levels) || levels < 1 || levels > ROMBERG_LIMITS.maxLevels) return { error: `Use 1 to ${ROMBERG_LIMITS.maxLevels} levels of halving (a whole number).` };
  const f = p.expr as Expr;
  const n = 2 ** levels;
  for (let k = 0; k <= n; k++) {
    const x = a.v! + ((b.v! - a.v!) * k) / n;
    if (!Number.isFinite(evalExpr(f, x))) return { error: `f(x) is not a finite number at x = ${sig(x)}. Pick limits where the function is defined, or fewer levels.` };
  }
  return { values: { f: fText.trim(), a: a.v!, b: b.v!, levels } };
}

export function solveRomberg(input: RombergInput): RombergResult {
  const f = parseExpr(input.f).expr!;
  const { a, b, levels } = input;
  const F = (x: number) => evalExpr(f, x);
  const table: number[][] = [];
  const h: number[] = [];
  const lines: string[] = [];
  const fa = F(a);
  const fb = F(b);
  h.push(b - a);
  table.push([((b - a) / 2) * (fa + fb)]);
  lines.push(`R(0,0) = (b − a)/2 · (f(a) + f(b)) = ${sig(b - a)}/2 · (${romFix(fa)} + ${romFix(fb)}) = ${romFix(table[0]![0]!)}`);
  for (let i = 1; i <= levels; i++) {
    const hi = (b - a) / 2 ** i;
    h.push(hi);
    let mid = 0;
    for (let k = 1; k < 2 ** i; k += 2) mid += F(a + k * hi);
    const t0 = table[i - 1]![0]! / 2 + hi * mid;
    const row = [t0];
    lines.push(`R(${i},0) = R(${i - 1},0)/2 + h·(sum of the ${2 ** (i - 1)} new midpoints) = ${romFix(table[i - 1]![0]!)}/2 + ${sig(hi)} × ${romFix(mid)} = ${romFix(t0)}`);
    for (let j = 1; j <= i; j++) {
      const prev = row[j - 1]!;
      const up = table[i - 1]![j - 1]!;
      const v = prev + (prev - up) / (4 ** j - 1);
      row.push(v);
      lines.push(`R(${i},${j}) = R(${i},${j - 1}) + (R(${i},${j - 1}) − R(${i - 1},${j - 1}))/${4 ** j - 1} = ${romFix(prev)} + (${romFix(prev)} − ${romFix(up)})/${4 ** j - 1} = ${romFix(v)}`);
    }
    table.push(row);
  }
  const best = table[levels]![levels]!;
  const estimate = Math.abs(best - table[levels]![levels - 1]!);
  const evaluations = 2 ** levels + 1;
  const answer = `∫ f(x) dx from ${sig(a)} to ${sig(b)} ≈ ${romFix(best)} (Romberg R(${levels},${levels}) from ${evaluations} function values; the trapezoidal rule with the same ${2 ** levels} strips gives ${romFix(table[levels]![0]!)}).`;
  return { input, table, h, best, estimate, evaluations, lines, answer };
}
