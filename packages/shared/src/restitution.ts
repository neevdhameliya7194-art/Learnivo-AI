/**
 * Direct central impact of two bodies on one line.
 *   momentum: m1 u1 + m2 u2 = m1 v1 + m2 v2      restitution: v2 − v1 = e (u1 − u2)
 *   compression ends at the common velocity V = (m1 u1 + m2 u2) / (m1 + m2)
 *   impulse to V: Jc = m (u1 − u2) with m = m1 m2 / (m1 + m2);  the spring-back adds e·Jc
 *   energy lost: ½ m (1 − e²)(u1 − u2)²
 * Body 1 is on the left; velocities to the right are positive. Deterministic, no AI.
 */

export interface HitFields {
  m1: string;
  u1: string;
  m2: string;
  u2: string;
  e: string;
}

export interface HitInput {
  m1: number;
  u1: number;
  m2: number;
  u2: number;
  e: number;
}

export interface HitPhase {
  name: string;
  v1: number;
  v2: number;
  note: string;
}

export interface HitResult {
  input: HitInput;
  /** The velocity both have when they are pressed together most. */
  common: number;
  v1: number;
  v2: number;
  /** Impulse on body 2, to the right (N·s). */
  impulse: number;
  before: number;
  after: number;
  lost: number;
  phases: HitPhase[];
  answer: string;
}

export function showHit(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const num = (t: string) => (/^[-−]?\d*\.?\d+$/.test(t.trim()) ? Number(t.trim().replace('−', '-')) : NaN);

export function parseHit(f: HitFields): { values?: HitInput; error?: string } {
  const [m1, u1, m2, u2, e] = [num(f.m1), num(f.u1), num(f.m2), num(f.u2), num(f.e)];
  if (!(m1 >= 0.001 && m1 <= 100000) || !(m2 >= 0.001 && m2 <= 100000)) return { error: 'Each mass must be 0.001 to 100000 kg.' };
  if (!(Math.abs(u1) <= 1000) || !(Math.abs(u2) <= 1000)) return { error: 'Each velocity must be a number from −1000 to 1000 m/s.' };
  if (!(e >= 0 && e <= 1)) return { error: 'The coefficient of restitution e must be 0 to 1.' };
  if (u1 <= u2) return { error: 'Body 1 is on the left, so it only catches body 2 if u1 is larger than u2.' };
  return { values: { m1, u1, m2, u2, e } };
}

export function solveHit(input: HitInput): HitResult {
  const { m1, u1, m2, u2, e } = input;
  const s = showHit;
  const total = m1 + m2;
  const common = (m1 * u1 + m2 * u2) / total;
  const close = u1 - u2;
  const reduced = (m1 * m2) / total;
  const v1 = common - (e * m2 * close) / total;
  const v2 = common + (e * m1 * close) / total;
  const impulse = reduced * (1 + e) * close;
  const energy = (a: number, b: number) => (m1 * a * a + m2 * b * b) / 2;
  const before = energy(u1, u2);
  const lost = (reduced * (1 - e * e) * close * close) / 2;
  const after = before - lost;
  const way = (v: number) => (Math.abs(v) < 1e-9 ? 'at rest' : v > 0 ? `${s(v)} m/s to the right` : `${s(-v)} m/s to the left`);
  const phases: HitPhase[] = [
    { name: 'Before', v1: u1, v2: u2, note: `Before: they come closer at ${s(u1)} − ${u2 < 0 ? `(${s(u2)})` : s(u2)} = ${s(close)} m/s. Momentum: ${s(m1 * u1 + m2 * u2)} kg·m/s.` },
    { name: 'Pressed together', v1: common, v2: common, note: `Pressed together most: for a moment both have the same velocity, ${s(m1 * u1 + m2 * u2)} ÷ ${s(total)} = ${s(common)} m/s. The impulse so far is ${s(reduced * close)} N·s.` },
    { name: 'After', v1, v2, note: e === 0 ? `After: e = 0, so nothing springs back. They move on together at ${s(common)} m/s.` : `After: they part at e × ${s(close)} = ${s(e * close)} m/s. Springing back adds ${s(e * reduced * close)} N·s, so the whole impulse is ${s(impulse)} N·s.` },
  ];
  const energyText = lost < 1e-9 * before ? `No kinetic energy is lost (${s(before)} J).` : `${s(lost)} J of ${s(before)} J kinetic energy ${lost === 1 ? 'is' : 'are'} lost, ${s((lost / before) * 100)}%.`;
  const answer = e === 0 ? `After the impact both move together: ${way(common)}. ${energyText}` : `After the impact body 1: ${way(v1)}; body 2: ${way(v2)}. ${energyText}`;
  return { input, common, v1, v2, impulse, before, after, lost, phases, answer };
}
