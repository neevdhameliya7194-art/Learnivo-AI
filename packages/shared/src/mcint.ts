/**
 * Area under a curve by chance (Monte Carlo). n random points fall into the box [a, b] × [0, top].
 * Hit or miss: box area × share of points under the curve. Mean value: (b − a) × mean of f at the same
 * x values. The standard error comes from the sample, s/√n; estimate ± 1.96 of it covers the true value
 * in about 95 of 100 runs. Random numbers: xₖ₊₁ = 16807·xₖ mod (2³¹ − 1), so a seed always gives the
 * same points. Deterministic, no AI.
 */

export type McCurve = 'circle' | 'square' | 'sine' | 'bell';
export type McMethod = 'hit' | 'mean';

export interface McCurveInfo {
  id: McCurve;
  name: string;
  formula: string;
  a: number;
  b: number;
  top: number;
  exact: number;
  f: (x: number) => number;
}

export const MC_CURVES: McCurveInfo[] = [
  { id: 'circle', name: 'Quarter circle (π)', formula: '4·√(1 − x²)', a: 0, b: 1, top: 4, exact: Math.PI, f: (x) => 4 * Math.sqrt(Math.max(0, 1 - x * x)) },
  { id: 'square', name: 'x²', formula: 'x²', a: 0, b: 3, top: 9, exact: 9, f: (x) => x * x },
  { id: 'sine', name: 'sin x', formula: 'sin x', a: 0, b: Math.PI, top: 1, exact: 2, f: (x) => Math.sin(x) },
  { id: 'bell', name: 'Bell curve', formula: 'e^(−x²)', a: 0, b: 2, top: 1, exact: 0.8820813907624217, f: (x) => Math.exp(-x * x) },
];

export interface McInput {
  curve: McCurve;
  n: number;
  seed: number;
}

export interface McEstimate {
  value: number;
  /** Standard error from the sample. */
  se: number;
  low: number;
  high: number;
  covers: boolean;
}

export interface McResult {
  input: McInput;
  points: { x: number; y: number; hit: boolean }[];
  hits: number;
  hit: McEstimate;
  mean: McEstimate;
  /** Estimates after the first k points, for the k in `at`. */
  at: number[];
  runHit: McEstimate[];
  runMean: McEstimate[];
  answer: string;
}

export const showMc = (v: number, digits = 4): string => String(Number(v.toPrecision(digits)) + 0).replace('-', '−');

function estimate(sum: number, squares: number, n: number, scale: number, exact: number): McEstimate {
  const m = sum / n;
  // Sample variance with n − 1; rounding must not make it negative.
  const s = Math.sqrt(Math.max(0, (squares - n * m * m) / (n - 1)));
  const value = scale * m;
  const se = (scale * s) / Math.sqrt(n);
  const [low, high] = [value - 1.96 * se, value + 1.96 * se];
  return { value, se, low, high, covers: low <= exact && exact <= high };
}

export function solveMc(input: McInput): McResult {
  const k = MC_CURVES.find((c) => c.id === input.curve)!;
  const { n } = input;
  let state = input.seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const at = [...new Set(Array.from({ length: 41 }, (_, i) => Math.round(10 * (n / 10) ** (i / 40))))];
  const want = new Set(at);
  const points: McResult['points'] = [];
  const runHit: McEstimate[] = [];
  const runMean: McEstimate[] = [];
  const box = (k.b - k.a) * k.top;
  let hits = 0;
  let sum = 0;
  let squares = 0;
  for (let i = 1; i <= n; i++) {
    const x = k.a + (k.b - k.a) * next();
    const y = k.top * next();
    const v = k.f(x);
    const hit = y <= v;
    if (hit) hits++;
    sum += v;
    squares += v * v;
    points.push({ x, y, hit });
    if (want.has(i)) {
      runHit.push(estimate(hits, hits, i, box, k.exact));
      runMean.push(estimate(sum, squares, i, k.b - k.a, k.exact));
    }
  }
  const hit = runHit.at(-1)!;
  const mean = runMean.at(-1)!;
  const answer = `${hits} of ${n} points are under the curve: area ≈ ${showMc(hit.value)}. The mean value method gives ${showMc(mean.value)}; exact is ${showMc(k.exact)}.`;
  return { input, points, hits, hit, mean, at, runHit, runMean, answer };
}

/** Points needed so that 1.96 standard errors are at most `margin`, if one point has the deviation s. */
export const mcNeeded = (s: number, margin: number): number => Math.ceil(((1.96 * s) / margin) ** 2 - 1e-9);

export function parseMc(t: { curve: McCurve; n: string; seed: string }): { values?: McInput; error?: string } {
  const num = (s: string) => (/^\d{1,9}$/.test(s.trim()) ? Number(s) : NaN);
  const n = num(t.n);
  if (!(n >= 10 && n <= 5000)) return { error: 'The number of points must be 10 to 5000.' };
  const seed = num(t.seed);
  if (!(seed >= 1)) return { error: 'The seed must be a whole number from 1 to 999999999.' };
  return { values: { curve: t.curve, n, seed } };
}
