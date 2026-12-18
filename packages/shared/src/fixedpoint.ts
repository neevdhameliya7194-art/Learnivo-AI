/**
 * Fixed-point iteration for x = g(x): x₁ = g(x₀), x₂ = g(x₁), … until two iterates differ by less
 * than the tolerance. Near a root x* the error is multiplied by about g′(x*) each step, so the
 * method converges when |g′(x*)| < 1 (linearly, faster when g′(x*) = 0) and is repelled when
 * |g′(x*)| > 1. The run also reports divergence, values where g is undefined, and iterates that
 * settle into a 2-cycle instead of a point, plus Aitken's Δ² estimate from the first three
 * iterates. The cobweb diagram (y = g(x), y = x and the staircase or spiral) is built here too.
 * Deterministic, no AI.
 */
import { differentiate, evalExpr, parseExpr, type Expr } from './mathlab';

export const FIXEDPT_LIMITS = { maxIter: 50, maxStart: 1000, minTol: 1e-10, maxTol: 1, blowUp: 1e6, plotPoints: 161, cobwebSteps: 20 } as const;

export interface FixedPointInput {
  /** g(x) as typed (already checked to parse). */
  g: string;
  x0: number;
  tol: number;
  maxIter: number;
}

export interface FixedPointRow {
  /** n, counting from 0. */
  n: number;
  x: number;
  /** g(xₙ) = xₙ₊₁ (NaN when g is undefined there). */
  gx: number;
  /** |xₙ₊₁ − xₙ|. */
  change: number;
  /** change ÷ the previous change (undefined for the first row). */
  ratio?: number;
}

export type FixedPointOutcome = 'converged' | 'diverged' | 'undefined' | 'cycle' | 'slow';

export interface FixedPointResult {
  input: FixedPointInput;
  rows: FixedPointRow[];
  outcome: FixedPointOutcome;
  /** The last iterate (the fixed point when converged). */
  last: number;
  iterations: number;
  /** g′ at the last iterate and at x₀ (NaN when undefined). */
  dgLast: number;
  dgStart: number;
  /** Both values of a 2-cycle. */
  cycle?: [number, number];
  /** Aitken's Δ² from x₀, x₁, x₂ (undefined when the denominator is 0 or a value is missing). */
  aitken?: number;
  /** The cobweb: points (x, y), starting on y = x at x₀. */
  cobweb: { x: number; y: number }[];
  plot: { lo: number; hi: number; segments: { x: number; y: number }[][] };
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (!Number.isFinite(x) ? 'undefined' : Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
/** Six significant figures, for the iteration table. */
export const fixedPt6 = (x: number) => (!Number.isFinite(x) ? 'undefined' : Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(6))).replace('-', '−'));

function num(text: string, what: string): { v?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what}, as a number.` };
  return { v };
}

export function parseFixedPoint(gText: string, x0Text: string, tolText: string, maxText: string): { values?: FixedPointInput; error?: string } {
  if (!gText.trim()) return { error: 'Enter g(x), the right-hand side of x = g(x), such as cos(x).' };
  const p = parseExpr(gText);
  if (!p.expr) return { error: p.error };
  const x0 = num(x0Text, 'x₀, the starting value');
  if (x0.error) return { error: x0.error };
  if (Math.abs(x0.v!) > FIXEDPT_LIMITS.maxStart) return { error: `Keep x₀ between −${FIXEDPT_LIMITS.maxStart} and ${FIXEDPT_LIMITS.maxStart}.` };
  const tol = num(tolText, 'the tolerance');
  if (tol.error) return { error: tol.error };
  if (!(tol.v! >= FIXEDPT_LIMITS.minTol && tol.v! <= FIXEDPT_LIMITS.maxTol)) return { error: 'Keep the tolerance between 0.0000000001 and 1.' };
  const m = num(maxText, 'the most iterations');
  if (m.error) return { error: m.error };
  if (!Number.isInteger(m.v!) || m.v! < 1 || m.v! > FIXEDPT_LIMITS.maxIter) return { error: `The most iterations must be a whole number from 1 to ${FIXEDPT_LIMITS.maxIter}.` };
  return { values: { g: gText.trim(), x0: x0.v!, tol: tol.v!, maxIter: m.v! } };
}

/** Runs x ← g(x) from x0. Exported for tests and practice. */
export function iterateFixedPoint(g: Expr, x0: number, tol: number, maxIter: number): { rows: FixedPointRow[]; outcome: FixedPointOutcome } {
  const rows: FixedPointRow[] = [];
  let x = x0;
  for (let n = 0; n < maxIter; n++) {
    const gx = evalExpr(g, x);
    if (!Number.isFinite(gx)) {
      rows.push({ n, x, gx: NaN, change: NaN });
      return { rows, outcome: Number.isNaN(gx) ? 'undefined' : 'diverged' };
    }
    const change = Math.abs(gx - x);
    const prev = rows[rows.length - 1];
    rows.push({ n, x, gx, change, ratio: prev && prev.change > 0 ? change / prev.change : undefined });
    if (change < tol) return { rows, outcome: 'converged' };
    if (Math.abs(gx) > FIXEDPT_LIMITS.blowUp) return { rows, outcome: 'diverged' };
    x = gx;
  }
  const k = rows.length;
  // Two iterates apart that agree, with neighbours that do not: a 2-cycle.
  if (k >= 4) {
    const a = rows[k - 1]!;
    const b = rows[k - 2]!;
    if (Math.abs(a.gx - b.x) < tol && Math.abs(b.gx - rows[k - 3]!.x) < tol && a.change >= tol) return { rows, outcome: 'cycle' };
  }
  return { rows, outcome: 'slow' };
}

export function solveFixedPoint(input: FixedPointInput): FixedPointResult {
  const g = parseExpr(input.g).expr!;
  const dg = differentiate(g);
  const { x0, tol, maxIter } = input;
  const { rows, outcome } = iterateFixedPoint(g, x0, tol, maxIter);
  const lastRow = rows[rows.length - 1]!;
  const last = Number.isFinite(lastRow.gx) ? lastRow.gx : lastRow.x;
  const iterations = Number.isFinite(lastRow.gx) ? rows.length : rows.length - 1;
  const dgLast = evalExpr(dg, last);
  const dgStart = evalExpr(dg, x0);
  const cycle: [number, number] | undefined = outcome === 'cycle' ? ([lastRow.x, lastRow.gx].sort((p, q) => p - q) as [number, number]) : undefined;

  let aitken: number | undefined;
  if (rows.length >= 2 && Number.isFinite(rows[1]!.gx)) {
    const [a, b, c] = [rows[0]!.x, rows[0]!.gx, rows[1]!.gx];
    const den = c - 2 * b + a;
    if (Math.abs(den) > 1e-14 * Math.max(1, Math.abs(a), Math.abs(b), Math.abs(c))) aitken = a - ((b - a) * (b - a)) / den;
  }

  // Cobweb: (x0, x0) → (x0, g(x0)) → (g(x0), g(x0)) → …
  const cobweb: { x: number; y: number }[] = [{ x: x0, y: x0 }];
  for (const r of rows.slice(0, FIXEDPT_LIMITS.cobwebSteps)) {
    if (!Number.isFinite(r.gx)) break;
    cobweb.push({ x: r.x, y: r.gx }, { x: r.gx, y: r.gx });
  }
  // Window: every cobweb point that is not huge, padded; the same range on both axes so y = x is the diagonal.
  const xsSeen = cobweb.map((p) => p.x).filter((v) => Math.abs(v - x0) <= 50 * Math.max(1, Math.abs(x0)));
  let lo = Math.min(...xsSeen);
  let hi = Math.max(...xsSeen);
  if (hi - lo < 1e-6) {
    lo -= 1;
    hi += 1;
  }
  const pad = 0.25 * (hi - lo);
  lo -= pad;
  hi += pad;
  const segments: { x: number; y: number }[][] = [];
  let cur: { x: number; y: number }[] = [];
  for (let i = 0; i < FIXEDPT_LIMITS.plotPoints; i++) {
    const x = lo + ((hi - lo) * i) / (FIXEDPT_LIMITS.plotPoints - 1);
    const y = evalExpr(g, x);
    if (Number.isFinite(y) && y >= lo - (hi - lo) && y <= hi + (hi - lo)) cur.push({ x, y });
    else if (cur.length) {
      segments.push(cur);
      cur = [];
    }
  }
  if (cur.length) segments.push(cur);

  const X0 = s4(x0);
  const lines = [`Rewrite f(x) = 0 as x = g(x) with g(x) = ${input.g.replace(/-/g, '−')}, then repeat xₙ₊₁ = g(xₙ) from x₀ = ${X0}.`];
  lines.push(Number.isFinite(dgStart) ? `g′(x₀) = ${s4(dgStart)}: ${Math.abs(dgStart) < 1 ? 'below 1 in size, a good sign near the start' : 'not below 1 in size, so the start is not promising'}.` : 'g′(x₀) is undefined.');
  if (rows.length >= 1 && Number.isFinite(rows[0]!.gx)) lines.push(`x₁ = g(${X0}) = ${fixedPt6(rows[0]!.gx)}${rows.length >= 2 && Number.isFinite(rows[1]!.gx) ? `, x₂ = g(x₁) = ${fixedPt6(rows[1]!.gx)}` : ''}.`);
  if (aitken !== undefined) lines.push(`Aitken’s Δ² from x₀, x₁, x₂: x₀ − (x₁ − x₀)²/(x₂ − 2x₁ + x₀) = ${s4(aitken)}.`);

  let answer: string;
  const N = iterations;
  if (outcome === 'converged') {
    const rate = Math.abs(dgLast);
    lines.push(`After ${N} iteration${N === 1 ? '' : 's'} |x${sub(N)} − x${sub(N - 1)}| = ${s4(lastRow.change)} < ${s4(tol)}, so stop: x* ≈ ${s4(last)}.`);
    lines.push(`g′(x*) = ${s4(dgLast)}. ${rate < 0.05 ? 'It is close to 0, so the error shrinks faster than linearly.' : rate < 1 ? `Each error is about ${s4(rate)} times the one before (linear convergence)${dgLast < 0 ? ', changing sign each step: the cobweb spirals in' : ': the cobweb is a staircase'}.` : 'Its size is not below 1, so this fixed point is only reached slowly or by luck.'}`);
    answer = `x = g(x) converges to x* = ${s4(last)} after ${N} iteration${N === 1 ? '' : 's'}; g′(x*) = ${s4(dgLast)}${rate < 0.05 ? ', so the error shrinks faster than linearly.' : rate < 1 ? `, so each error is about ${s4(rate)} times the last.` : '.'}`;
  } else if (outcome === 'diverged') {
    lines.push(`The iterates run away: x${sub(N)} = ${s4(last)} after ${N} iteration${N === 1 ? '' : 's'}.`);
    lines.push('Rearrange f(x) = 0 differently so that |g′(x)| < 1 near the root.');
    answer = `Diverges: after ${N} iteration${N === 1 ? '' : 's'} x = ${s4(last)}. g′(x₀) = ${s4(dgStart)}; rearrange so that |g′(x)| < 1 near the root.`;
  } else if (outcome === 'undefined') {
    lines.push(`g(x) is undefined at x${sub(N)} = ${s4(lastRow.x)} (for example a square root or log of a negative number).`);
    answer = N === 0 ? `Stops at once: g(x) is undefined at x₀ = ${X0}. Try another x₀ or another rearrangement.` : `Stops: g(x) is undefined at x = ${s4(lastRow.x)} after ${N} iteration${N === 1 ? '' : 's'}. Try another x₀ or another rearrangement.`;
  } else if (outcome === 'cycle') {
    lines.push(`After ${N} iterations the values jump between ${s4(cycle![0])} and ${s4(cycle![1])}: a 2-cycle, not a fixed point.`);
    answer = `Does not converge: after ${N} iterations the iterates jump between ${s4(cycle![0])} and ${s4(cycle![1])} (a 2-cycle). g′ is too steep at the fixed point.`;
  } else {
    lines.push(`After ${N} iterations the last change, ${s4(lastRow.change)}, is still not below ${s4(tol)}.`);
    answer = `Not converged after ${N} iterations: x = ${s4(last)}, and the last change ${s4(lastRow.change)} is still above ${s4(tol)}.`;
  }
  return { input, rows, outcome, last, iterations, dgLast, dgStart, cycle, aitken, cobweb, plot: { lo, hi, segments }, lines, answer };
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
function sub(n: number): string {
  return String(n)
    .split('')
    .map((d) => SUB[Number(d)])
    .join('');
}
