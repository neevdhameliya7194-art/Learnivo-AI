/**
 * Weibull life analysis of a complete sample: median ranks by Benard's formula, the straight line on
 * Weibull paper by least squares (rank on time), and from its shape and scale the reliability,
 * failure rate, mean life and B10 life. Deterministic, no AI.
 */
import { gammaOf } from './betagamma';

export const WEIBULL_LIMITS = { minItems: 3, maxItems: 20, maxTime: 1e7 } as const;

export interface WeibullInput {
  /** Times to failure, sorted. */
  times: number[];
  /** The time at which reliability is wanted, and the age already survived. */
  mission: number;
  age: number;
}

export interface WeibullPoint {
  t: number;
  /** Median rank, and the plotting position ln t against ln(−ln(1 − F)). */
  rank: number;
  x: number;
  y: number;
}

export interface WeibullResult {
  input: WeibullInput;
  points: WeibullPoint[];
  shape: number;
  scale: number;
  /** Intercept of the fitted line, and the square of the correlation. */
  intercept: number;
  r2: number;
  reliability: number;
  hazard: number;
  mean: number;
  b10: number;
  median: number;
  /** Chance of lasting the mission time more, having survived `age`. */
  conditional: number;
  phase: 'falling' | 'constant' | 'rising';
  lines: string[];
  answer: string;
}

export const showWeibull = (x: number): string => {
  if (x !== 0 && (Math.abs(x) < 1e-4 || Math.abs(x) >= 1e7)) return x.toExponential(2).replace('e+', ' × 10^').replace('e', ' × 10^').replaceAll('-', '−');
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

export function parseWeibull(f: { times: string; mission: string; age: string }): { values?: WeibullInput; error?: string } {
  const L = WEIBULL_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const parts = f.times.split(/[\s,;]+/).filter(Boolean);
  if (parts.length < L.minItems || parts.length > L.maxItems) return { error: `Type ${L.minItems} to ${L.maxItems} times to failure, separated by commas.` };
  const times = parts.map(num);
  const bad = times.findIndex((t) => !(t > 0 && t <= L.maxTime));
  if (bad >= 0) return { error: `"${parts[bad]!.slice(0, 12)}" is not a time above 0.` };
  times.sort((a, b) => a - b);
  if (times[0] === times.at(-1)) return { error: 'All the times are the same, so no line can be fitted. At least two must differ.' };
  const mission = num(f.mission);
  if (!(mission > 0 && mission <= L.maxTime)) return { error: 'The mission time must be above 0.' };
  const age = num(f.age);
  if (!(age >= 0 && age <= L.maxTime)) return { error: 'The age already survived must be 0 or more.' };
  return { values: { times, mission, age } };
}

export function weibullReliability(shape: number, scale: number, t: number): number {
  return Math.exp(-((t / scale) ** shape));
}

export function solveWeibull(input: WeibullInput): WeibullResult {
  const { times, mission, age } = input;
  const n = times.length;
  const points = times.map((t, i) => {
    const rank = (i + 1 - 0.3) / (n + 0.4);
    return { t, rank, x: Math.log(t), y: Math.log(-Math.log(1 - rank)) };
  });
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const sxy = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const syy = points.reduce((s, p) => s + (p.y - my) ** 2, 0);
  const shape = sxy / sxx;
  const intercept = my - shape * mx;
  const scale = Math.exp(-intercept / shape);
  const reliability = weibullReliability(shape, scale, mission);
  const hazard = (shape / scale) * (mission / scale) ** (shape - 1);
  const mean = scale * gammaOf(1 + 1 / shape);
  const b10 = scale * (-Math.log(0.9)) ** (1 / shape);
  const median = scale * Math.LN2 ** (1 / shape);
  const conditional = Math.exp((age / scale) ** shape - ((age + mission) / scale) ** shape);
  const phase = shape < 0.95 ? 'falling' : shape > 1.05 ? 'rising' : 'constant';
  const s = showWeibull;
  return {
    input,
    points,
    shape,
    scale,
    intercept,
    r2: (sxy * sxy) / (sxx * syy),
    reliability,
    hazard,
    mean,
    b10,
    median,
    conditional,
    phase,
    lines: [
      `Slope of the line: β = Σ(x − x̄)(y − ȳ) / Σ(x − x̄)² = ${s(sxy)} / ${s(sxx)} = ${s(shape)}.`,
      `The line meets y = 0 at ln η = x̄ − ȳ/β = ${s(mx)} − (${s(my)})/${s(shape)} = ${s(Math.log(scale))}, so η = ${s(scale)}. By then 63.2% have failed.`,
      `R(${s(mission)}) = e^−(${s(mission)}/${s(scale)})^${s(shape)} = ${s(reliability)}.`,
      `Failure rate at ${s(mission)}: (β/η)(t/η)^(β − 1) = ${s(hazard)} for each unit of time. It is ${phase === 'rising' ? 'rising, so parts wear out' : phase === 'falling' ? 'falling, so weak parts fail early' : 'nearly constant, so failures are random'}.`,
      `Mean life: η·Γ(1 + 1/β) = ${s(scale)} × ${s(mean / scale)} = ${s(mean)}. Half have failed by ${s(median)}.`,
      `B10 life, when 10% have failed: η(−ln 0.9)^(1/β) = ${s(b10)}.`,
      ...(age > 0 ? [`After surviving ${s(age)}: R(${s(age + mission)})/R(${s(age)}) = ${s(conditional)} chance of lasting ${s(mission)} more, against ${s(reliability)} for a new one.`] : []),
    ],
    answer: `β = ${s(shape)} and η = ${s(scale)}: ${phase === 'rising' ? 'wear-out' : phase === 'falling' ? 'early failures' : 'random failures'}. The chance of lasting ${s(mission)} is ${s(reliability * 100)}%, and 10% have failed by ${s(b10)}.`,
  };
}
