/**
 * Water hammer: the pressure rise when a valve at the end of a long pipe is closed.
 *   Pressure wave speed:  c = √( (K/ρ) / (1 + K D / (E t)) )   (rigid pipe: c = √(K/ρ))
 *   The wave reaches the reservoir and comes back as relief after the round trip 2L/c.
 *   Rapid closure (closing time t_c ≤ 2L/c):  Δp = ρ c V   (Joukowsky)
 *   Gradual closure (t_c > 2L/c), the water column slowing uniformly:  Δp = ρ L V / t_c
 * Hoop stress in the pipe wall from the surge alone: σ = Δp D / (2t). Water, ρ = 1000 kg/m³. Deterministic, no AI.
 */

export type HammerPipe = 'rigid' | 'elastic';

export interface WaterHammerInput {
  pipe: HammerPipe;
  /** Flow velocity before closure, m/s. */
  v: number;
  /** Pipe length from the reservoir to the valve, m. */
  l: number;
  /** Pipe diameter, mm, and wall thickness, mm. */
  d: number;
  t: number;
  /** Young's modulus of the pipe wall, GPa (used for an elastic pipe). */
  e: number;
  /** Bulk modulus of the water, GPa. */
  k: number;
  /** Valve closing time, s (0 = instantaneous). */
  tc: number;
}

export interface WaterHammerResult {
  input: WaterHammerInput;
  /** Wave speed, m/s, and the speed in a rigid pipe, m/s. */
  c: number;
  cRigid: number;
  /** Round-trip time 2L/c, s. */
  critical: number;
  rapid: boolean;
  /** Pressure rise, Pa; the Joukowsky rise ρcV, Pa; head rise, m of water. */
  dp: number;
  joukowsky: number;
  head: number;
  /** Hoop stress from the surge, Pa. */
  stress: number;
  lines: string[];
  answer: string;
}

export const RHO_HAMMER = 1000;
export const G_HAMMER = 9.81;
const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showHammer = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseWaterHammer(pipe: HammerPipe, v: string, l: string, d: string, t: string, e: string, k: string, tc: string): { values?: WaterHammerInput; error?: string } {
  const a = num(v, 'the flow velocity V (m/s)', 0.01, 20);
  if (a.error) return { error: a.error };
  const b = num(l, 'the pipe length L (m)', 1, 100000);
  if (b.error) return { error: b.error };
  const c = num(d, 'the pipe diameter D (mm)', 10, 5000);
  if (c.error) return { error: c.error };
  const w = num(t, 'the wall thickness t (mm)', 0.5, 200);
  if (w.error) return { error: w.error };
  if (w.value! > c.value! / 10) return { error: 'Keep the wall thin: t at most a tenth of D, so the hoop stress Δp D/(2t) holds.' };
  const m = num(e, "the pipe's Young's modulus E (GPa)", 0.5, 400);
  if (m.error) return { error: m.error };
  const q = num(k, 'the bulk modulus of water K (GPa)', 0.1, 5);
  if (q.error) return { error: q.error };
  const s = num(tc, 'the closing time t_c (s)', 0, 1000);
  if (s.error) return { error: s.error };
  return { values: { pipe, v: a.value!, l: b.value!, d: c.value!, t: w.value!, e: m.value!, k: q.value!, tc: s.value! } };
}

/** Pressure rise (Pa) for a closing time tc (s), with wave speed c. */
export function hammerRise(input: WaterHammerInput, c: number, tc: number): number {
  const critical = (2 * input.l) / c;
  if (tc <= critical) return RHO_HAMMER * c * input.v;
  return (RHO_HAMMER * input.l * input.v) / tc;
}

export function solveWaterHammer(input: WaterHammerInput): WaterHammerResult {
  const { pipe, v, l, d, t, e, k, tc } = input;
  const K = k * 1e9;
  const E = e * 1e9;
  const D = d / 1000;
  const th = t / 1000;
  const cRigid = Math.sqrt(K / RHO_HAMMER);
  const ratio = pipe === 'elastic' ? (K * D) / (E * th) : 0;
  const c = Math.sqrt(K / RHO_HAMMER / (1 + ratio));
  const critical = (2 * l) / c;
  const rapid = tc <= critical;
  const joukowsky = RHO_HAMMER * c * v;
  const dp = hammerRise(input, c, tc);
  const head = dp / (RHO_HAMMER * G_HAMMER);
  const stress = (dp * D) / (2 * th);
  const lines: string[] = [];
  if (pipe === 'rigid') lines.push(`Rigid pipe: c = √(K/ρ) = √(${s4(k)} × 10⁹ / 1000) = ${s4(c)} m/s`);
  else
    lines.push(
      `Elastic pipe: KD/(Et) = ${s4(k)} GPa × ${s4(D)} m / (${s4(e)} GPa × ${s4(th)} m) = ${s4(ratio)}, so c = √(K/ρ ÷ (1 + ${s4(ratio)})) = ${s4(c)} m/s, ${s4((1 - c / cRigid) * 100)}% slower than in a rigid pipe (${s4(cRigid)} m/s)`,
    );
  lines.push(`Round trip of the wave 2L/c = 2 × ${s4(l)} / ${s4(c)} = ${s4(critical)} s`);
  if (rapid) {
    lines.push(`Closing time ${s4(tc)} s ≤ ${s4(critical)} s: rapid closure, the relief wave comes back too late to help`);
    lines.push(`Δp = ρ c V = 1000 × ${s4(c)} × ${s4(v)} = ${s4(dp / 1e6)} MPa`);
  } else {
    lines.push(`Closing time ${s4(tc)} s > ${s4(critical)} s: gradual closure, the water column slows almost as one body`);
    lines.push(`Δp = ρ L V / t_c = 1000 × ${s4(l)} × ${s4(v)} / ${s4(tc)} = ${s4(dp / 1e6)} MPa, ${s4((dp / joukowsky) * 100)}% of the sudden-closure rise ρcV = ${s4(joukowsky / 1e6)} MPa`);
  }
  lines.push(`Head rise Δp/(ρg) = ${s4(head)} m of water`);
  lines.push(`Extra hoop stress in the wall σ = Δp D/(2t) = ${s4(dp / 1e6)} MPa × ${s4(D)} / (2 × ${s4(th)}) = ${s4(stress / 1e6)} MPa`);
  const closing = tc === 0 ? 'Shutting the valve instantly' : `Closing in ${s4(tc)} s`;
  const answer = rapid
    ? `${closing} is rapid (2L/c = ${s4(critical)} s): the pressure jumps by ρcV = ${s4(dp / 1e6)} MPa, a head of ${s4(head)} m of water.`
    : `${closing} is gradual (2L/c = ${s4(critical)} s): the pressure rises by ρLV/t = ${s4(dp / 1e6)} MPa, a head of ${s4(head)} m of water.`;
  return { input, c, cRigid, critical, rapid, dp, joukowsky, head, stress, lines, answer };
}
