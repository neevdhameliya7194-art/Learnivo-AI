/**
 * Overfitting and k-fold cross-validation with polynomial regression.
 * Fit y = c0 + c1·x + … + cd·x^d by least squares for every degree d = 0 … D. The training error
 * is the mean squared error on all the points; the k-fold cross-validation error puts point i
 * (in the order typed) in fold i mod k, fits on the other folds, predicts the held-out fold and
 * averages the squared errors over all n points. k = n is leave-one-out. The degree with the
 * lowest cross-validation error is the one to pick (ties go to the simpler model).
 * Deterministic, no AI.
 */

export const OVERFIT_LIMITS = { minPoints: 4, maxPoints: 20, maxDegree: 6 } as const;

export interface OverfitPoint {
  x: number;
  y: number;
}

export interface OverfitInput {
  points: OverfitPoint[];
  maxDegree: number;
  folds: number;
}

export interface OverfitFold {
  /** Indices (0-based) of the points held out in this fold. */
  held: number[];
  /** Predictions for those points from the model fitted on the other folds. */
  preds: number[];
  sse: number;
}

export interface OverfitDegree {
  degree: number;
  /** Coefficients c0 … cd of the fit to all the points. */
  coeffs: number[];
  train: number;
  cv: number;
  folds: OverfitFold[];
}

export interface OverfitResult {
  input: OverfitInput;
  degrees: OverfitDegree[];
  best: number;
  looLabel: string;
  answer: string;
}

/** 4 significant figures with a proper minus sign. */
export function showOverfit(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) < 1e-9) return '0';
  const t = Number(v.toPrecision(4));
  const s = Math.abs(t) >= 1e6 || Math.abs(t) < 1e-4 ? t.toExponential(3).replace(/\.?0+e/, 'e') : String(t);
  return s.replace(/-/g, '−');
}

export function parseOverfit(pointsText: string, degreeText: string, foldsText: string): { values?: OverfitInput; error?: string } {
  const lines = pointsText
    .replace(/−/g, '-')
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  const points: OverfitPoint[] = [];
  for (const l of lines) {
    const parts = l.split(/[\s,]+/).filter(Boolean);
    if (parts.length !== 2) return { error: `"${l}" should be two numbers: x then y.` };
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { error: `"${l}" should be two numbers: x then y.` };
    if (Math.abs(x) > 1000 || Math.abs(y) > 1e6) return { error: 'Keep x between −1000 and 1000 and y between −1000000 and 1000000.' };
    points.push({ x, y });
  }
  if (points.length < OVERFIT_LIMITS.minPoints) return { error: `Type at least ${OVERFIT_LIMITS.minPoints} points, one per line: x then y.` };
  if (points.length > OVERFIT_LIMITS.maxPoints) return { error: `Use at most ${OVERFIT_LIMITS.maxPoints} points.` };
  const maxDegree = Number(degreeText.trim());
  if (!Number.isInteger(maxDegree) || maxDegree < 1 || maxDegree > OVERFIT_LIMITS.maxDegree) return { error: `The highest degree is a whole number from 1 to ${OVERFIT_LIMITS.maxDegree}.` };
  const n = points.length;
  const folds = Number(foldsText.trim());
  if (!Number.isInteger(folds) || folds < 2 || folds > n) return { error: `The number of folds is a whole number from 2 to ${n} (the number of points; ${n} is leave-one-out).` };
  // Every training set (all folds but one) needs at least D + 1 different x values.
  for (let f = 0; f < folds; f++) {
    const xs = new Set(points.filter((_, i) => i % folds !== f).map((p) => p.x));
    if (xs.size < maxDegree + 1) {
      return { error: `Degree ${maxDegree} needs at least ${maxDegree + 1} different x values in every training set, but leaving out fold ${f + 1} leaves ${xs.size}. Lower the degree, add points or use more folds.` };
    }
  }
  return { values: { points, maxDegree, folds } };
}

/** Least-squares polynomial of degree d, coefficients c0 … cd in the original x. */
export function polyFitOverfit(points: OverfitPoint[], d: number): number[] {
  const xs = points.map((p) => p.x);
  const mid = (Math.max(...xs) + Math.min(...xs)) / 2;
  const scale = (Math.max(...xs) - Math.min(...xs)) / 2 || 1;
  const m = d + 1;
  // Normal equations in t = (x − mid)/scale, which keeps them well conditioned.
  const A = Array.from({ length: m }, () => new Array<number>(m + 1).fill(0));
  for (const p of points) {
    const t = (p.x - mid) / scale;
    const pw = Array.from({ length: m }, (_, k) => t ** k);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) A[i]![j]! += pw[i]! * pw[j]!;
      A[i]![m]! += pw[i]! * p.y;
    }
  }
  for (let col = 0; col < m; col++) {
    let piv = col;
    for (let r = col + 1; r < m; r++) if (Math.abs(A[r]![col]!) > Math.abs(A[piv]![col]!)) piv = r;
    [A[col], A[piv]] = [A[piv]!, A[col]!];
    const pv = A[col]![col]!;
    for (let r = 0; r < m; r++) {
      if (r === col) continue;
      const f = A[r]![col]! / pv;
      for (let c = col; c <= m; c++) A[r]![c]! -= f * A[col]![c]!;
    }
  }
  const b = A.map((row, i) => row[m]! / row[i]!);
  // Expand Σ b_k ((x − mid)/scale)^k into powers of x.
  const out = new Array<number>(m).fill(0);
  for (let k = 0; k < m; k++) {
    for (let j = 0; j <= k; j++) {
      out[j]! += b[k]! * binom(k, j) * (-mid) ** (k - j) / scale ** k;
    }
  }
  return out;
}

function binom(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

export function evalOverfit(coeffs: number[], x: number): number {
  let y = 0;
  for (let k = coeffs.length - 1; k >= 0; k--) y = y * x + coeffs[k]!;
  return y;
}

/** The polynomial as text, highest power first, such as "y = 0.5x² − 3x + 2". */
export function showPolyOverfit(coeffs: number[]): string {
  const sup = ['', '', '²', '³', '⁴', '⁵', '⁶'];
  const terms: string[] = [];
  for (let k = coeffs.length - 1; k >= 0; k--) {
    const c = Number(coeffs[k]!.toPrecision(4));
    if (Math.abs(c) < 1e-9 && coeffs.length > 1) continue;
    const mag = showOverfit(Math.abs(c));
    const body = k === 0 ? mag : `${mag === '1' ? '' : mag}x${sup[k]}`;
    terms.push(terms.length === 0 ? (c < 0 ? `−${body}` : body) : `${c < 0 ? '−' : '+'} ${body}`);
  }
  return `y = ${terms.length ? terms.join(' ') : '0'}`;
}

export function solveOverfit(input: OverfitInput): OverfitResult {
  const { points, maxDegree, folds: k } = input;
  const n = points.length;
  const degrees: OverfitDegree[] = [];
  for (let d = 0; d <= maxDegree; d++) {
    const coeffs = polyFitOverfit(points, d);
    const train = points.reduce((s, p) => s + (p.y - evalOverfit(coeffs, p.x)) ** 2, 0) / n;
    const folds: OverfitFold[] = [];
    let total = 0;
    for (let f = 0; f < k; f++) {
      const held = points.map((_, i) => i).filter((i) => i % k === f);
      const fit = polyFitOverfit(
        points.filter((_, i) => i % k !== f),
        d,
      );
      const preds = held.map((i) => evalOverfit(fit, points[i]!.x));
      const sse = held.reduce((s, i, j) => s + (points[i]!.y - preds[j]!) ** 2, 0);
      total += sse;
      folds.push({ held, preds, sse });
    }
    degrees.push({ degree: d, coeffs, train, cv: total / n, folds });
  }
  let best = 0;
  for (const g of degrees) if (g.cv < degrees[best]!.cv * (1 - 1e-9)) best = g.degree;
  const looLabel = k === n ? 'leave-one-out' : `${k}-fold`;
  const top = degrees[maxDegree]!;
  const tail =
    best === maxDegree
      ? ` Training error falls from ${showOverfit(degrees[0]!.train)} at degree 0 to ${showOverfit(top.train)}; no sign of overfitting up to degree ${maxDegree}.`
      : ` Training error keeps falling to ${showOverfit(top.train)} at degree ${maxDegree}, but cross-validation error rises to ${showOverfit(top.cv)}: higher degrees overfit.`;
  const answer = `Pick degree ${best}: its ${looLabel} cross-validation error ${showOverfit(degrees[best]!.cv)} is the lowest.${tail}`;
  return { input, degrees, best, looLabel, answer };
}

/** Leave-one-out error of the mean model (degree 0), by the shortcut (n ÷ (n − 1))² × the variance. */
export function looMeanOverfit(ys: number[]): number {
  const n = ys.length;
  const mean = ys.reduce((s, v) => s + v, 0) / n;
  return ys.reduce((s, v) => s + ((n / (n - 1)) * (v - mean)) ** 2, 0) / n;
}
