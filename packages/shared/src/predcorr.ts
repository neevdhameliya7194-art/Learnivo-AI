/**
 * Predictor–corrector methods for y′ = f(x, y): four-step methods that need y₀…y₃ to start.
 * The three starting values after y₀ come from fourth-order Runge–Kutta.
 *   Adams–Bashforth predictor: yₙ₊₁ = yₙ + h/24 · (55fₙ − 59fₙ₋₁ + 37fₙ₋₂ − 9fₙ₋₃)
 *   Adams–Moulton corrector:   yₙ₊₁ = yₙ + h/24 · (9fₙ₊₁ + 19fₙ − 5fₙ₋₁ + fₙ₋₂)
 *   Milne predictor:           yₙ₊₁ = yₙ₋₃ + 4h/3 · (2fₙ − fₙ₋₁ + 2fₙ₋₂)
 *   Milne corrector (Simpson): yₙ₊₁ = yₙ₋₁ + h/3 · (fₙ₋₁ + 4fₙ + fₙ₊₁)
 * Error of the corrected value, estimated from the gap: Adams 19/270 · |c − p|, Milne |c − p| / 29.
 * Deterministic, no AI.
 */
import { evalExpr, parseExpr, showExpr, type Expr } from './mathlab';

export const PREDCORR_LIMITS = { minSteps: 4, maxSteps: 30, maxCorrections: 5, maxH: 10 } as const;

export type PredCorrMethod = 'adams' | 'milne';
export const PREDCORR_INFO: Record<PredCorrMethod, { name: string; predictor: string; corrector: string; errorFactor: number; errorText: string }> = {
  adams: {
    name: 'Adams–Bashforth–Moulton',
    predictor: 'yₙ₊₁ = yₙ + h/24 · (55fₙ − 59fₙ₋₁ + 37fₙ₋₂ − 9fₙ₋₃)',
    corrector: 'yₙ₊₁ = yₙ + h/24 · (9fₙ₊₁ + 19fₙ − 5fₙ₋₁ + fₙ₋₂)',
    errorFactor: 19 / 270,
    errorText: '19/270 · |corrected − predicted|',
  },
  milne: {
    name: 'Milne',
    predictor: 'yₙ₊₁ = yₙ₋₃ + 4h/3 · (2fₙ − fₙ₋₁ + 2fₙ₋₂)',
    corrector: 'yₙ₊₁ = yₙ₋₁ + h/3 · (fₙ₋₁ + 4fₙ + fₙ₊₁)',
    errorFactor: 1 / 29,
    errorText: '|corrected − predicted| / 29',
  },
};

export interface PredCorrInput {
  f: Expr;
  /** Exact solution y(x), when known, to show the true error. */
  exact?: Expr;
  method: PredCorrMethod;
  x0: number;
  y0: number;
  h: number;
  /** Number of steps of h from x₀ (at least 4). */
  steps: number;
  /** How many times the corrector is applied at each step. */
  corrections: number;
}

export interface PredCorrRow {
  n: number;
  x: number;
  /** How this value was found. */
  how: 'given' | 'rk4' | 'pc';
  /** Predicted value (predictor–corrector rows only). */
  predicted?: number;
  /** Each corrected value in turn. */
  corrected: number[];
  y: number;
  /** f(xₙ, yₙ) at the final y. */
  slope: number;
  /** Estimated error of the corrected value. */
  estimate?: number;
  /** Exact y(xₙ) and the true error, when an exact solution was given. */
  exact?: number;
  error?: number;
}

export interface PredCorrResult {
  input: PredCorrInput;
  rows: PredCorrRow[];
  /** Final x and y. */
  x: number;
  y: number;
  /** Largest estimated error over the predictor–corrector steps. */
  maxEstimate: number;
  /** Largest true error, when an exact solution was given. */
  maxError?: number;
  answer: string;
}

/** Six decimal places, the way these tables are usually written, with a real minus sign. */
export function fmtPredCorr(v: number): string {
  if (!Number.isFinite(v)) return v > 0 ? '∞' : v < 0 ? '−∞' : 'undefined';
  const r = Math.round(v * 1e6) / 1e6;
  return (Object.is(r, -0) ? '0' : String(r)).replace('-', '−');
}

/** A small error in scientific form, such as 6.3 × 10⁻⁷. */
export function fmtPredCorrError(v: number): string {
  if (v === 0) return '0';
  if (Math.abs(v) >= 1e-3) return String(Number(v.toPrecision(2))).replace('-', '−');
  const exp = Math.floor(Math.log10(Math.abs(v)));
  const mant = Number((v / 10 ** exp).toPrecision(2));
  const sup = String(exp).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]!);
  return `${String(mant).replace('-', '−')} × 10${sup}`;
}

/** The predictor for yₙ₊₁ from the last four y and f values (oldest first). */
export function predictNext(method: PredCorrMethod, h: number, ys: readonly number[], fs: readonly number[]): number {
  const [f3, f2, f1, f0] = fs.slice(-4) as [number, number, number, number];
  if (method === 'adams') return ys[ys.length - 1]! + (h / 24) * (55 * f0 - 59 * f1 + 37 * f2 - 9 * f3);
  return ys[ys.length - 4]! + ((4 * h) / 3) * (2 * f0 - f1 + 2 * f2);
}

/** The corrector for yₙ₊₁ given the slope there, fNext, and the last values (oldest first). */
export function correctNext(method: PredCorrMethod, h: number, ys: readonly number[], fs: readonly number[], fNext: number): number {
  const [f2, f1, f0] = fs.slice(-3) as [number, number, number];
  if (method === 'adams') return ys[ys.length - 1]! + (h / 24) * (9 * fNext + 19 * f0 - 5 * f1 + f2);
  return ys[ys.length - 2]! + (h / 3) * (f1 + 4 * f0 + fNext);
}

function num(t: string): number | null {
  const v = t.trim().replace(/−/g, '-');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
}

export function parsePredCorr(
  fText: string,
  exactText: string,
  method: PredCorrMethod,
  x0Text: string,
  y0Text: string,
  hText: string,
  stepsText: string,
  corrText: string,
): { values?: PredCorrInput; error?: string } {
  const lim = PREDCORR_LIMITS;
  if (!fText.trim()) return { error: 'Write f(x, y), the right-hand side of y′ = f(x, y), for example x + y.' };
  const f = parseExpr(fText, true);
  if (f.error || !f.expr) return { error: `f(x, y): ${f.error}` };
  let exact: Expr | undefined;
  if (exactText.trim()) {
    const e = parseExpr(exactText, false);
    if (e.error || !e.expr) return { error: `Exact solution: ${e.error} Leave it empty if you do not know it.` };
    exact = e.expr;
  }
  const x0 = num(x0Text);
  if (x0 === null) return { error: 'x₀ is a number, such as 0.' };
  const y0 = num(y0Text);
  if (y0 === null) return { error: 'y₀ is a number, such as 1.' };
  const h = num(hText);
  if (h === null || h <= 0 || h > lim.maxH) return { error: `The step h is a number more than 0 and at most ${lim.maxH}.` };
  const steps = num(stepsText);
  if (steps === null || !Number.isInteger(steps) || steps < lim.minSteps || steps > lim.maxSteps)
    return { error: `The number of steps is a whole number from ${lim.minSteps} to ${lim.maxSteps}: three starting steps and at least one predict-and-correct step.` };
  const corrections = num(corrText);
  if (corrections === null || !Number.isInteger(corrections) || corrections < 1 || corrections > lim.maxCorrections) return { error: `Apply the corrector 1 to ${lim.maxCorrections} times at each step.` };
  return { values: { f: f.expr, exact, method, x0, y0, h, steps, corrections } };
}

export function solvePredCorr(input: PredCorrInput): PredCorrResult | { error: string } {
  const { f, exact, method, x0, y0, h, steps, corrections } = input;
  const F = (x: number, y: number) => evalExpr(f, x, y);
  const info = PREDCORR_INFO[method];
  const xs: number[] = [x0];
  const ys: number[] = [y0];
  const fs: number[] = [F(x0, y0)];
  const rows: PredCorrRow[] = [];
  const withExact = (row: PredCorrRow): PredCorrRow => {
    if (!exact) return row;
    const e = evalExpr(exact, row.x, 0);
    return { ...row, exact: e, error: row.y - e };
  };
  const bad = (x: number, y: number) => ({ error: `f(x, y) is not defined near x = ${fmtPredCorr(x)}, y = ${fmtPredCorr(y)}, so the method cannot go on.` });
  if (!Number.isFinite(fs[0]!)) return bad(x0, y0);
  rows.push(withExact({ n: 0, x: x0, how: 'given', corrected: [], y: y0, slope: fs[0]! }));
  for (let i = 1; i <= 3; i++) {
    const x = xs[i - 1]!;
    const y = ys[i - 1]!;
    const k1 = h * F(x, y);
    const k2 = h * F(x + h / 2, y + k1 / 2);
    const k3 = h * F(x + h / 2, y + k2 / 2);
    const k4 = h * F(x + h, y + k3);
    const next = y + (k1 + 2 * k2 + 2 * k3 + k4) / 6;
    const xn = x0 + i * h;
    const s = F(xn, next);
    if (!Number.isFinite(next) || !Number.isFinite(s)) return bad(x, y);
    xs.push(xn);
    ys.push(next);
    fs.push(s);
    rows.push(withExact({ n: i, x: xn, how: 'rk4', corrected: [], y: next, slope: s }));
  }
  let maxEstimate = 0;
  for (let i = 4; i <= steps; i++) {
    const xn = x0 + i * h;
    const p = predictNext(method, h, ys, fs);
    const corrected: number[] = [];
    let y = p;
    for (let c = 0; c < corrections; c++) {
      y = correctNext(method, h, ys, fs, F(xn, y));
      corrected.push(y);
    }
    const s = F(xn, y);
    if (!Number.isFinite(p) || !Number.isFinite(y) || !Number.isFinite(s)) return bad(xs[i - 1]!, ys[i - 1]!);
    const estimate = info.errorFactor * Math.abs(corrected[0]! - p);
    maxEstimate = Math.max(maxEstimate, estimate);
    xs.push(xn);
    ys.push(y);
    fs.push(s);
    rows.push(withExact({ n: i, x: xn, how: 'pc', predicted: p, corrected, y, slope: s, estimate }));
  }
  const last = rows[rows.length - 1]!;
  const maxError = exact ? Math.max(...rows.map((r) => Math.abs(r.error ?? 0))) : undefined;
  const fx = fmtPredCorr;
  const corr = corrections === 1 ? 'corrected once' : `corrected ${corrections} times`;
  const answer =
    `${info.name} for y′ = ${showExpr(f).replace(/-/g, '−')}, y(${fx(x0)}) = ${fx(y0)}, h = ${fx(h)}: y₁, y₂, y₃ by Runge–Kutta, then ${steps - 3} predict-and-correct step${steps - 3 === 1 ? '' : 's'}. ` +
    `y(${fx(last.x)}) ≈ ${fx(last.y)} (predicted ${fx(last.predicted!)}, ${corr}; estimated error ${fmtPredCorrError(last.estimate!)}).` +
    (exact ? ` Exact ${fx(last.exact!)}, so the true error is ${fmtPredCorrError(last.error!)}.` : '');
  return { input, rows, x: last.x, y: last.y, maxEstimate, maxError, answer };
}
