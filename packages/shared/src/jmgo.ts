/**
 * Software reliability growth from failure data: the Jelinski–Moranda model (N faults at the start,
 * each adding φ to the failure rate, so the i-th time between failures is exponential with rate
 * φ(N − i + 1)) and the Goel–Okumoto NHPP model (expected failures by time t m(t) = a(1 − e^(−bt))).
 * Both are fitted by maximum likelihood to the times between failures, with testing stopped at the
 * last failure. A finite estimate exists only when the data show reliability growth: for J–M when
 * Σ(i − 1)xᵢ / Σxᵢ > (n − 1)/2, for G–O when the mean failure time is below half the last one.
 * The one-variable likelihood equations are solved by bisection. Deterministic, no AI.
 */

export const JMGO_MODELS = ['jm', 'go'] as const;
export type JmgoModel = (typeof JMGO_MODELS)[number];
export const JMGO_LIMITS = { min: 3, max: 40, maxValue: 1e6 } as const;

export interface JmgoInput {
  model: JmgoModel;
  /** Times between successive failures x₁ … xₙ. */
  gaps: number[];
  /** Mission time for the reliability figure. */
  mission: number;
}

export interface JmgoResult {
  input: JmgoInput;
  n: number;
  /** Cumulative failure times t₁ … tₙ. */
  times: number[];
  total: number;
  /** The growth statistic and the threshold it must pass for a finite estimate. */
  stat: number;
  threshold: number;
  growth: boolean;
  /** J–M: N and φ. G–O: a and b. Null without growth. */
  N: number | null;
  phi: number | null;
  a: number | null;
  b: number | null;
  /** Expected faults still in the program. */
  remaining: number | null;
  /** Failure rate (intensity) now, at the last failure. */
  rate: number | null;
  /** J–M only: mean time to the next failure. */
  mttf: number | null;
  /** Probability of no failure in the mission time from now. */
  reliability: number | null;
  /** Expected time between failures (J–M) or expected failures by each failure time (G–O), for the picture. */
  fitted: number[];
  lines: string[];
  answer: string;
}

export const showJmgo = (x: number): string => {
  if (!Number.isFinite(x)) return '∞';
  if (Math.abs(x) < 5e-12) return '0';
  const s = Math.abs(x) >= 1e6 || Math.abs(x) < 1e-4 ? x.toExponential(3).replace(/\.?0+e/, 'e').replace('e', ' × 10^').replace('^+', '^') : String(Number(x.toPrecision(4)));
  return s.replace(/-/g, '−');
};

export function parseJmgo(model: JmgoModel, gapsText: string, missionText: string): { values?: JmgoInput; error?: string } {
  const parts = gapsText.split(/[\s,;]+/).filter(Boolean);
  if (parts.length < JMGO_LIMITS.min) return { error: `Type at least ${JMGO_LIMITS.min} times between failures, separated by spaces.` };
  if (parts.length > JMGO_LIMITS.max) return { error: `Use ${JMGO_LIMITS.max} times between failures or fewer.` };
  const gaps: number[] = [];
  for (const p of parts) {
    if (!/^(\d+\.?\d*|\.\d+)$/.test(p)) return { error: `"${p}" is not a time. Use positive numbers such as 7 or 12.5.` };
    const v = Number(p);
    if (v <= 0) return { error: 'Every time between failures must be more than 0.' };
    if (v > JMGO_LIMITS.maxValue) return { error: `${p} is too large. Use times up to 1,000,000.` };
    gaps.push(v);
  }
  const m = missionText.trim();
  if (!/^(\d+\.?\d*|\.\d+)$/.test(m) || Number(m) <= 0) return { error: 'The mission time must be a number more than 0.' };
  if (Number(m) > JMGO_LIMITS.maxValue) return { error: 'The mission time is too large. Use up to 1,000,000.' };
  return { values: { model, gaps, mission: Number(m) } };
}

/** Bisection on a function that is positive at lo and negative at hi. */
function bisect(f: (x: number) => number, lo: number, hi: number): number {
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
    if (hi - lo <= 1e-13 * Math.max(1, Math.abs(mid))) break;
  }
  return (lo + hi) / 2;
}

/** J–M log-likelihood, for checking. */
export function jmLogLik(gaps: readonly number[], N: number, phi: number): number {
  let s = 0;
  gaps.forEach((x, i) => {
    const rate = phi * (N - i);
    s += Math.log(rate) - rate * x;
  });
  return s;
}

/** G–O log-likelihood with testing stopped at the last failure, for checking. */
export function goLogLik(times: readonly number[], a: number, b: number): number {
  const T = times[times.length - 1]!;
  let s = 0;
  for (const t of times) s += Math.log(a * b) - b * t;
  return s - a * (1 - Math.exp(-b * T));
}

export function solveJmgo(input: JmgoInput): JmgoResult {
  const x = input.gaps;
  const n = x.length;
  const times: number[] = [];
  let acc = 0;
  for (const g of x) times.push((acc += g));
  const T = acc;
  const t = input.mission;
  const none = { N: null, phi: null, a: null, b: null, remaining: null, rate: null, mttf: null, reliability: null };
  const lines: string[] = [`n = ${n} failures; total testing time Σxᵢ = ${showJmgo(T)}.`];

  if (input.model === 'jm') {
    const weighted = x.reduce((s, v, i) => s + i * v, 0);
    const stat = weighted / T;
    const threshold = (n - 1) / 2;
    const growth = stat > threshold + 1e-12;
    lines.push(`Growth test: Σ(i − 1)xᵢ / Σxᵢ = ${showJmgo(weighted)}/${showJmgo(T)} = ${showJmgo(stat)}, which must exceed (n − 1)/2 = ${showJmgo(threshold)}.`);
    if (!growth) {
      const fitted = x.map(() => T / n);
      const answer = `No reliability growth: the times between failures do not lengthen enough (${showJmgo(stat)} ≤ ${showJmgo(threshold)}), so the Jelinski–Moranda estimate of N is infinite.`;
      return { input, n, times, total: T, stat, threshold, growth, ...none, fitted, lines: [...lines, 'Without growth the likelihood keeps rising as N grows, so there is no finite answer; test longer or check the data.'], answer };
    }
    const f = (N: number) => {
      let s = 0;
      for (let i = 1; i <= n; i++) s += 1 / (N - i + 1);
      return s - (n * T) / (N * T - weighted);
    };
    let hi = n;
    while (f(hi) > 0 && hi < 1e12) hi *= 2;
    const N = bisect(f, n - 1 + 1e-9, hi);
    const phi = n / (N * T - weighted);
    const remaining = N - n;
    const rate = phi * remaining;
    const mttf = 1 / rate;
    const reliability = Math.exp(-rate * t);
    const fitted = x.map((_, i) => 1 / (phi * (N - i)));
    lines.push(
      `Solve Σ 1/(N − i + 1) = n·Σxᵢ / (N·Σxᵢ − Σ(i − 1)xᵢ) for N: N = ${showJmgo(N)}.`,
      `φ = n / (N·Σxᵢ − Σ(i − 1)xᵢ) = ${n}/(${showJmgo(N)} × ${showJmgo(T)} − ${showJmgo(weighted)}) = ${showJmgo(phi)} per fault per unit time.`,
      `Faults left: N − n = ${showJmgo(remaining)}. Failure rate now: φ(N − n) = ${showJmgo(rate)}; expected time to the next failure 1/λ = ${showJmgo(mttf)}.`,
      `Reliability for a mission of ${showJmgo(t)}: R = e^(−λt) = ${showJmgo(reliability)}.`,
    );
    const answer = `About ${showJmgo(N)} faults at the start (N), so about ${showJmgo(remaining)} are left; the next failure is expected after ${showJmgo(mttf)} time units.`;
    return { input, n, times, total: T, stat, threshold, growth, N, phi, a: null, b: null, remaining, rate, mttf, reliability, fitted, lines, answer };
  }

  const sum = times.reduce((s, v) => s + v, 0);
  const stat = sum / n;
  const threshold = T / 2;
  const growth = stat < threshold - 1e-12 * T;
  lines.push(`Growth test: the mean failure time Σtᵢ/n = ${showJmgo(stat)} must be below half the last failure time, ${showJmgo(threshold)}.`);
  if (!growth) {
    const fitted = times.map((_, i) => i + 1);
    const answer = `No reliability growth: failures are not slowing down (mean failure time ${showJmgo(stat)} ≥ ${showJmgo(threshold)}), so the Goel–Okumoto estimate of a is infinite.`;
    return { input, n, times, total: T, stat, threshold, growth, ...none, fitted, lines: [...lines, 'Without growth the best fit is a straight line (b → 0, a → ∞), so there is no finite answer; test longer or check the data.'], answer };
  }
  const g = (b: number) => n / b - sum - (n * T) / Math.expm1(b * T);
  let hi = 1 / T;
  while (g(hi) > 0 && hi < 1e12) hi *= 2;
  const b = bisect(g, 1e-12 / T, hi);
  const a = n / -Math.expm1(-b * T);
  const remaining = a - n;
  const rate = a * b * Math.exp(-b * T);
  const reliability = Math.exp(-remaining * -Math.expm1(-b * t));
  const fitted = times.map((ti) => a * -Math.expm1(-b * ti));
  lines.push(
    `Solve n/b − Σtᵢ = n·T/(e^(bT) − 1), with T = ${showJmgo(T)}, for b: b = ${showJmgo(b)}.`,
    `a = n/(1 − e^(−bT)) = ${n}/(1 − e^(−${showJmgo(b)} × ${showJmgo(T)})) = ${showJmgo(a)} expected failures in all.`,
    `Faults left: a − n = ${showJmgo(remaining)}. Failure intensity now: λ(T) = ab·e^(−bT) = ${showJmgo(rate)}.`,
    `Reliability for a mission of ${showJmgo(t)}: R = e^(−[m(T + t) − m(T)]) = ${showJmgo(reliability)}.`,
  );
  const answer = `About ${showJmgo(a)} failures expected in all (a), so about ${showJmgo(remaining)} are still to come; the failure intensity is now ${showJmgo(rate)} per time unit.`;
  return { input, n, times, total: T, stat, threshold, growth, N: null, phi: null, a, b, remaining, rate, mttf: null, reliability, fitted, lines, answer };
}

/** The Naval Tactical Data System failures used by Jelinski–Moranda and Goel–Okumoto (days between failures). */
export const NTDS_GAPS = '9 12 11 4 7 2 5 8 5 7 1 6 1 9 4 1 3 3 6 1 11 33 7 91 2 1';
