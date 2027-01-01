/**
 * Describing functions: limit cycles of a loop with one nonlinear element and the plant
 * G(s) = K / (s(1 + T₁s)(1 + T₂s)), input 0, unity feedback. N(X) is the gain of the element for the
 * fundamental of a sine with amplitude X; a limit cycle is expected where N(X)·G(jω) = −1. These elements give
 * no phase shift, so ω = 1/√(T₁T₂), where |G| = K·T₁T₂/(T₁ + T₂). The loop is also simulated step by step,
 * because the method is an approximation. Deterministic, no AI.
 */

export type DfKind = 'relay' | 'dead' | 'sat';

export interface DescFnInput {
  kind: DfKind;
  /** Output level ±M. */
  m: number;
  /** Dead zone ±d, or the linear range ±d of the saturation (slope M/d). Not used by the ideal relay. */
  d: number;
  k: number;
  t1: number;
  t2: number;
  /** Output at t = 0, with the rest of the loop at 0. */
  start: number;
}

export interface DfCycle {
  x: number;
  stable: boolean;
}

export interface DescFnResult {
  input: DescFnInput;
  w: number;
  gain: number;
  cycles: DfCycle[];
  /** Output of the simulated loop over 20 periods of w. */
  wave: { t: number; y: number }[];
  /** Largest |y| in the last three periods, and the measured angular frequency if it still swings. */
  simX: number;
  simW: number | null;
  /** Where the simulated output has come to rest, if it has. */
  rest: number | null;
  answer: string;
}

export const DESCFN_PERIODS = 20;
export const showDf = (v: number, digits = 4): string => String(Number((Math.abs(v) < 1e-12 ? 0 : v).toPrecision(digits)) + 0).replace('-', '−');

export function dfGain(kind: DfKind, m: number, d: number, x: number): number {
  if (kind === 'relay') return (4 * m) / (Math.PI * x);
  if (x <= d) return kind === 'dead' ? 0 : m / d;
  const s = d / x;
  const root = Math.sqrt(1 - s * s);
  return kind === 'dead' ? ((4 * m) / (Math.PI * x)) * root : (m / d) * (2 / Math.PI) * (Math.asin(s) + s * root);
}

/** What the element puts out for the input e. */
export function dfElement(kind: DfKind, m: number, d: number, e: number): number {
  if (kind === 'sat') return Math.max(-m, Math.min(m, (m / d) * e));
  return Math.abs(e) <= (kind === 'dead' ? d : 0) ? 0 : m * Math.sign(e);
}

export function solveDf(input: DescFnInput): DescFnResult {
  const { kind, m, d, k, t1, t2 } = input;
  const w = 1 / Math.sqrt(t1 * t2);
  const gain = (k * t1 * t2) / (t1 + t2);
  const cycles: DfCycle[] = [];
  if (kind === 'relay') cycles.push({ x: (4 * m * gain) / Math.PI, stable: true });
  else if (kind === 'dead') {
    // (4M|G|/πd)²·u(1 − u) = 1 with u = (d/X)²
    const a = (4 * m * gain) / (Math.PI * d);
    if (a > 2) {
      const root = Math.sqrt(1 - 4 / (a * a));
      cycles.push({ x: d / Math.sqrt((1 + root) / 2), stable: false }, { x: d / Math.sqrt((1 - root) / 2), stable: true });
    }
  } else if ((m / d) * gain > 1) {
    let [lo, hi] = [d, d * 2];
    while (dfGain(kind, m, d, hi) * gain > 1) hi *= 2;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (dfGain(kind, m, d, mid) * gain > 1) lo = mid;
      else hi = mid;
    }
    cycles.push({ x: (lo + hi) / 2, stable: true });
  }

  const period = (2 * Math.PI) / w;
  // Fine enough for the period and for the fastest part of the plant.
  const per = Math.min(4000, Math.max(400, Math.ceil((10 * period) / Math.min(t1, t2))));
  const dt = period / per;
  const slope = ([a, b, y]: number[]) => [(k * dfElement(kind, m, d, -y!) - a!) / t1, (a! - b!) / t2, b!];
  let v = [0, 0, input.start];
  const wave = [{ t: 0, y: input.start }];
  const ups: number[] = [];
  let simX = 0;
  let [low, high] = [Infinity, -Infinity];
  const total = DESCFN_PERIODS * per;
  const skip = Math.floor(per / 40);
  for (let i = 1; i <= total; i++) {
    const add = (s: number[], f: number) => v.map((q, j) => q + f * s[j]!);
    const s1 = slope(v);
    const s2 = slope(add(s1, dt / 2));
    const s3 = slope(add(s2, dt / 2));
    const s4 = slope(add(s3, dt));
    const next = v.map((q, j) => q + (dt / 6) * (s1[j]! + 2 * s2[j]! + 2 * s3[j]! + s4[j]!));
    if (v[2]! < 0 && next[2]! >= 0) ups.push((i - 1 - v[2]! / (next[2]! - v[2]!)) * dt);
    v = next;
    if (i > total - 3 * per) {
      simX = Math.max(simX, Math.abs(v[2]!));
      [low, high] = [Math.min(low, v[2]!), Math.max(high, v[2]!)];
    }
    if (i % skip === 0) wave.push({ t: i * dt, y: v[2]! });
  }
  const late = ups.filter((t) => t > (DESCFN_PERIODS - 5) * period);
  const simW = late.length > 1 ? (2 * Math.PI * (late.length - 1)) / (late.at(-1)! - late[0]!) : null;

  const rest = high - low < 0.002 * Math.abs(input.start) ? v[2]! : null;

  const steady = cycles.find((c) => c.stable);
  const weak = cycles.find((c) => !c.stable);
  const answer = steady
    ? `The loop is expected to swing for ever with amplitude ${showDf(steady.x)} at ${showDf(w)} rad/s.${weak ? ` Swings smaller than ${showDf(weak.x)} die out.` : ''}`
    : 'No limit cycle is expected: swings die out.';
  return { input, w, gain, cycles, wave, simX, simW, rest, answer };
}

/** Real and imaginary part of G(jω). */
export function dfPlant(i: Pick<DescFnInput, 'k' | 't1' | 't2'>, w: number): { re: number; im: number } {
  const den = (1 + (w * i.t1) ** 2) * (1 + (w * i.t2) ** 2);
  return { re: (-i.k * (i.t1 + i.t2)) / den, im: (-i.k * (1 - w * w * i.t1 * i.t2)) / (w * den) };
}

export function parseDf(t: { kind: DfKind; m: string; d: string; k: string; t1: string; t2: string; start: string }): { values?: DescFnInput; error?: string } {
  const num = (s: string) => (/^[-−]?(\d{1,5}(\.\d{1,5})?|\.\d{1,5})$/.test(s.trim()) ? Number(s.trim().replace('−', '-')) : NaN);
  const v = { m: num(t.m), d: t.kind === 'relay' ? 0 : num(t.d), k: num(t.k), t1: num(t.t1), t2: num(t.t2), start: num(t.start) };
  if (!(v.m >= 0.01 && v.m <= 1000)) return { error: 'The output level M must be 0.01 to 1000.' };
  if (t.kind !== 'relay' && !(v.d >= 0.001 && v.d <= 1000)) return { error: `The ${t.kind === 'dead' ? 'dead zone' : 'linear range'} must be 0.001 to 1000.` };
  if (!(v.k >= 0.01 && v.k <= 1000)) return { error: 'The gain K must be 0.01 to 1000.' };
  if (!(v.t1 >= 0.001 && v.t1 <= 100 && v.t2 >= 0.001 && v.t2 <= 100)) return { error: 'The time constants must be 0.001 to 100 s.' };
  if (Math.max(v.t1, v.t2) > 100 * Math.min(v.t1, v.t2)) return { error: 'One time constant may be at most 100 times the other.' };
  if (!(Math.abs(v.start) <= 10000) || v.start === 0) return { error: 'The start value must not be 0 and lie between −10000 and 10000.' };
  return { values: { kind: t.kind, ...v } };
}
