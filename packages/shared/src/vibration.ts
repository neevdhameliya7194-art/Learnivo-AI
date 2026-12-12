/**
 * Free vibration of a single-degree-of-freedom spring–mass–damper: m x″ + c x′ + k x = 0.
 * Natural frequency, critical damping, damping ratio, damped frequency, logarithmic decrement
 * and the exact response x(t) for undamped, under-, critically and over-damped systems.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export interface VibInput {
  /** kg */
  m: number;
  /** N/m */
  k: number;
  /** N·s/m */
  c: number;
  /** initial displacement, mm */
  x0: number;
  /** initial velocity, mm/s */
  v0: number;
}

export type VibCase = 'undamped' | 'underdamped' | 'critically damped' | 'overdamped';

export interface VibResult {
  input: VibInput;
  wn: number;
  fn: number;
  /** undamped natural period, s */
  tn: number;
  cc: number;
  zeta: number;
  kind: VibCase;
  /** damped natural frequency (rad/s), only when 0 < ζ < 1 or ζ = 0 */
  wd: number | null;
  /** damped period, s */
  td: number | null;
  /** logarithmic decrement, only when ζ < 1 */
  delta: number | null;
  /** ratio of successive peaks x_n / x_(n+1) */
  ratio: number | null;
  /** amplitude of the envelope at t = 0 (mm), for ζ < 1 */
  amp: number | null;
  /** time for the envelope to fall to 2 % (4/(ζωn)), when ζ > 0 */
  settle: number | null;
  /** plot window, s */
  tEnd: number;
  /** [t, x] samples */
  curve: [number, number][];
  steps: string[];
  answer: string;
}

export function parseVibration(m: string, k: string, c: string, x0: string, v0: string): { values?: VibInput; error?: string } {
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace('−', '-')));
  const v = { m: n(m), k: n(k), c: n(c), x0: n(x0), v0: n(v0) };
  if (!Number.isFinite(v.m) || v.m <= 0 || v.m > 1e5) return { error: 'The mass must be a number above 0 and up to 100 000 kg.' };
  if (!Number.isFinite(v.k) || v.k <= 0 || v.k > 1e9) return { error: 'The stiffness must be a number above 0 and up to 10⁹ N/m.' };
  if (!Number.isFinite(v.c) || v.c < 0 || v.c > 1e9) return { error: 'The damping coefficient must be 0 or more (N·s/m).' };
  if (!Number.isFinite(v.x0) || !Number.isFinite(v.v0) || Math.abs(v.x0) > 1e6 || Math.abs(v.v0) > 1e9) return { error: 'Type the starting displacement (mm) and velocity (mm/s) as numbers.' };
  if (v.x0 === 0 && v.v0 === 0) return { error: 'With no starting displacement and no starting velocity the mass never moves. Give it one of them.' };
  return { values: v };
}

/** x(t) in mm for the given system. */
export function vibrationAt(input: VibInput, t: number): number {
  const { m, k, c, x0, v0 } = input;
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  if (Math.abs(zeta - 1) < 1e-9) return (x0 + (v0 + wn * x0) * t) * Math.exp(-wn * t);
  if (zeta < 1) {
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    return Math.exp(-zeta * wn * t) * (x0 * Math.cos(wd * t) + ((v0 + zeta * wn * x0) / wd) * Math.sin(wd * t));
  }
  const root = wn * Math.sqrt(zeta * zeta - 1);
  const s1 = -zeta * wn + root;
  const s2 = -zeta * wn - root;
  const a = (v0 - s2 * x0) / (s1 - s2);
  return a * Math.exp(s1 * t) + (x0 - a) * Math.exp(s2 * t);
}

export function solveVibration(input: VibInput): VibResult {
  const { m, k, c, x0, v0 } = input;
  const wn = Math.sqrt(k / m);
  const fn = wn / (2 * Math.PI);
  const tn = 1 / fn;
  const cc = 2 * Math.sqrt(k * m);
  const zeta = c / cc;
  const kind: VibCase = c === 0 ? 'undamped' : Math.abs(zeta - 1) < 1e-9 ? 'critically damped' : zeta < 1 ? 'underdamped' : 'overdamped';
  const steps = [
    `ωn = √(k/m) = √(${sig4(k)} ÷ ${sig4(m)}) = ${sig4(wn)} rad/s, so fn = ωn/2π = ${sig4(fn)} Hz and the natural period is ${sig4(tn)} s.`,
    `Critical damping cc = 2√(km) = 2√(${sig4(k)} × ${sig4(m)}) = ${sig4(cc)} N·s/m.`,
    `Damping ratio ζ = c/cc = ${sig4(c)} ÷ ${sig4(cc)} = ${sig4(zeta)}: ${kind}.`,
  ];
  let wd: number | null = null;
  let td: number | null = null;
  let delta: number | null = null;
  let ratio: number | null = null;
  let amp: number | null = null;
  if (zeta < 1 && kind !== 'critically damped') {
    wd = wn * Math.sqrt(1 - zeta * zeta);
    td = (2 * Math.PI) / wd;
    delta = (2 * Math.PI * zeta) / Math.sqrt(1 - zeta * zeta);
    ratio = Math.exp(delta);
    amp = Math.hypot(x0, (v0 + zeta * wn * x0) / wd);
    steps.push(`ωd = ωn√(1 − ζ²) = ${sig4(wd)} rad/s, damped period τd = 2π/ωd = ${sig4(td)} s.`);
    steps.push(
      kind === 'undamped'
        ? `No damping, so the mass swings for ever with amplitude √(x₀² + (v₀/ωn)²) = ${sig4(amp)} mm.`
        : `Logarithmic decrement δ = 2πζ/√(1 − ζ²) = ${sig4(delta)}, so each peak is e^δ = ${sig4(ratio)} times the next. Starting amplitude ${sig4(amp)} mm.`,
    );
  } else if (kind === 'critically damped') {
    steps.push(`ζ = 1: x(t) = (x₀ + (v₀ + ωn x₀)t)e^(−ωn t). The mass returns without oscillating, as fast as any non-oscillating system can.`);
  } else {
    const root = Math.sqrt(zeta * zeta - 1);
    steps.push(`ζ > 1: the roots s = ωn(−ζ ± √(ζ² − 1)) are ${sig4(wn * (-zeta + root))} and ${sig4(wn * (-zeta - root))} per second, both real, so the mass creeps back without oscillating.`);
  }
  const settle = zeta > 0 ? 4 / (zeta * wn) : null;
  if (settle !== null && kind === 'underdamped') steps.push(`The envelope falls to 2 % of its start after about 4/(ζωn) = ${sig4(settle)} s.`);

  let tEnd: number;
  if (kind === 'undamped') tEnd = 4 * tn;
  else if (kind === 'underdamped') tEnd = Math.min(8 * td!, Math.max(1.2 * settle!, 2 * td!));
  else {
    const slow = kind === 'critically damped' ? wn : wn * (zeta - Math.sqrt(zeta * zeta - 1));
    tEnd = Math.min(6 / slow, 40 * tn);
  }
  const curve: [number, number][] = Array.from({ length: 241 }, (_, i) => {
    const t = (tEnd * i) / 240;
    return [t, vibrationAt(input, t)];
  });
  const answer =
    kind === 'undamped'
      ? `Undamped: it oscillates for ever at ωn = ${sig4(wn)} rad/s (${sig4(fn)} Hz) with amplitude ${sig4(amp!)} mm.`
      : kind === 'underdamped'
        ? `Underdamped (ζ = ${sig4(zeta)}): ωn = ${sig4(wn)} rad/s, ωd = ${sig4(wd!)} rad/s and the logarithmic decrement is ${sig4(delta!)}.`
        : `${kind === 'overdamped' ? 'Overdamped' : 'Critically damped'} (ζ = ${sig4(zeta)}): no oscillation; ωn = ${sig4(wn)} rad/s and cc = ${sig4(cc)} N·s/m.`;
  return { input, wn, fn, tn, cc, zeta, kind, wd, td, delta, ratio, amp, settle, tEnd, curve, steps, answer };
}
