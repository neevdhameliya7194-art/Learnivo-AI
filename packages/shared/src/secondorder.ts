/**
 * Step response of the standard second-order system
 *   G(s) = K·ωn² / (s² + 2ζωn·s + ωn²):
 * damping ratio and natural frequency from the coefficients, the poles, the kind of response,
 * and the time-domain specifications (rise time, peak time, overshoot, settling time).
 * Deterministic, no AI.
 */
import { showEng } from './torsion';

export type SecondMode = 'coeff' | 'zeta';
export type DampingKind = 'undamped' | 'underdamped' | 'critical' | 'overdamped';
export interface SecondInput {
  zeta: number;
  wn: number;
  /** DC gain: the final value for a unit step. */
  gain: number;
  /** How ζ and ωn were found, when the coefficients were typed. */
  from: string[];
}
export interface SecondLine {
  id: 'wd' | 'tr' | 'tp' | 'mp' | 'peak' | 'ts2' | 'ts5' | 'n' | 'tau';
  name: string;
  formula: string;
  value: number;
  text: string;
}
export interface SecondResult {
  input: SecondInput;
  kind: DampingKind;
  kindText: string;
  polesText: string;
  lines: SecondLine[];
  finalText: string;
  note: string;
}

const NUM = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;
const n = showEng;

export function parseSecond(mode: SecondMode, t: { a: string; b: string; c: string; zeta: string; wn: string; gain: string }): { input?: SecondInput; error?: string } {
  const num = (s: string) => (NUM.test(s.trim().replace('−', '-')) ? Number(s.trim().replace('−', '-')) : NaN);
  if (mode === 'coeff') {
    const [a, b, c] = [num(t.a), num(t.b), num(t.c)];
    if (Number.isNaN(a) || a < 0 || a > 1e6) return { error: 'Type the coefficient of s as a number that is 0 or more, like 4. (A negative value means an unstable system.)' };
    if (Number.isNaN(b) || b <= 0 || b > 1e9) return { error: 'Type the constant term of the denominator as a positive number, like 25.' };
    if (Number.isNaN(c) || c === 0 || Math.abs(c) > 1e9) return { error: 'Type the numerator as a number that is not 0, like 25.' };
    const wn = Math.sqrt(b);
    const zeta = a / (2 * wn);
    return {
      input: {
        zeta,
        wn,
        gain: c / b,
        from: [`Compare s² + ${a === 0 ? '' : `${n(a)}s + `}${n(b)} with s² + 2ζωn·s + ωn².`, `ωn² = ${n(b)}, so ωn = ${n(wn)} rad/s.`, `2ζωn = ${n(a)}, so ζ = ${n(a)}/(2 × ${n(wn)}) = ${n(zeta)}.`, `DC gain K = numerator/ωn² = ${n(c)}/${n(b)} = ${n(c / b)}.`],
      },
    };
  }
  const [zeta, wn] = [num(t.zeta), num(t.wn)];
  const gain = t.gain.trim() === '' ? 1 : num(t.gain);
  if (Number.isNaN(zeta) || zeta < 0 || zeta > 1000) return { error: 'Type the damping ratio ζ as a number that is 0 or more, like 0.5.' };
  if (Number.isNaN(wn) || wn <= 0 || wn > 1e6) return { error: 'Type the natural frequency ωn in rad/s as a positive number, like 5.' };
  if (Number.isNaN(gain) || gain === 0 || Math.abs(gain) > 1e6) return { error: 'Type the gain K as a number that is not 0, like 1, or leave it empty.' };
  return { input: { zeta, wn, gain, from: [] } };
}

export function solveSecond(input: SecondInput): SecondResult {
  const { zeta, wn, gain } = input;
  const line = (id: SecondLine['id'], name: string, formula: string, value: number, unit: string): SecondLine => ({ id, name, formula, value, text: `${n(value)}${unit}` });
  const finalText = `Final value for a unit step = K = ${n(gain)}`;
  const near1 = Math.abs(zeta - 1) < 1e-9;
  if (zeta < 1e-12) {
    return {
      input,
      kind: 'undamped',
      kindText: 'Undamped (ζ = 0)',
      polesText: `Poles on the imaginary axis: s = ±j${n(wn)}`,
      lines: [line('wd', 'Frequency of oscillation', 'ωn', wn, ' rad/s'), line('n', 'Period', `2π/ωn = 2π/${n(wn)}`, (2 * Math.PI) / wn, ' s')],
      finalText: `The output swings between 0 and ${n(2 * gain)} for ever, about the value ${n(gain)}`,
      note: 'With no damping the oscillation never dies away, so there is no settling time. The system is marginally stable.',
    };
  }
  if (zeta < 1 && !near1) {
    const root = Math.sqrt(1 - zeta * zeta);
    const wd = wn * root;
    const theta = Math.acos(zeta);
    const mp = Math.exp((-zeta * Math.PI) / root);
    const sigma = zeta * wn;
    return {
      input,
      kind: 'underdamped',
      kindText: 'Underdamped (0 < ζ < 1)',
      polesText: `Complex poles: s = −ζωn ± jωd = −${n(sigma)} ± j${n(wd)}`,
      lines: [
        line('wd', 'Damped frequency ωd', `ωn√(1 − ζ²) = ${n(wn)} × √(1 − ${n(zeta)}²)`, wd, ' rad/s'),
        line('tr', 'Rise time (0 to 100%)', `(π − θ)/ωd with θ = cos⁻¹ζ = ${n(theta)} rad: (π − ${n(theta)})/${n(wd)}`, (Math.PI - theta) / wd, ' s'),
        line('tp', 'Peak time', `π/ωd = π/${n(wd)}`, Math.PI / wd, ' s'),
        line('mp', 'Maximum overshoot', `e^(−ζπ/√(1 − ζ²)) × 100 = e^(−${n((zeta * Math.PI) / root)}) × 100`, mp * 100, '%'),
        line('peak', 'Peak value', `K(1 + Mp) = ${n(gain)} × (1 + ${n(mp)})`, gain * (1 + mp), ''),
        line('ts2', 'Settling time (2%)', `4/(ζωn) = 4/${n(sigma)}`, 4 / sigma, ' s'),
        line('ts5', 'Settling time (5%)', `3/(ζωn) = 3/${n(sigma)}`, 3 / sigma, ' s'),
      ],
      finalText,
      note: 'The overshoot depends only on ζ. The settling times use the usual approximation from the decaying envelope e^(−ζωn·t), with time constant 1/(ζωn).',
    };
  }
  if (near1) {
    return {
      input,
      kind: 'critical',
      kindText: 'Critically damped (ζ = 1)',
      polesText: `Two equal real poles: s = −${n(wn)}, −${n(wn)}`,
      lines: [line('tau', 'Time constant of each pole', `1/ωn = 1/${n(wn)}`, 1 / wn, ' s'), line('ts2', 'Settling time (2%)', `about 5.83/ωn = 5.83/${n(wn)}`, 5.8339 / wn, ' s'), line('ts5', 'Settling time (5%)', `about 4.74/ωn = 4.74/${n(wn)}`, 4.7439 / wn, ' s')],
      finalText,
      note: 'This is the fastest response with no overshoot: y(t) = K[1 − (1 + ωn·t)e^(−ωn·t)]. The settling times come from solving (1 + x)e^(−x) = 0.02 and 0.05.',
    };
  }
  const root = Math.sqrt(zeta * zeta - 1);
  const slow = wn * (zeta - root);
  const fast = wn * (zeta + root);
  return {
    input,
    kind: 'overdamped',
    kindText: 'Overdamped (ζ > 1)',
    polesText: `Two real poles: s = −ωn(ζ ∓ √(ζ² − 1)) = −${n(slow)}, −${n(fast)}`,
    lines: [
      line('tau', 'Time constant of the slow pole', `1/${n(slow)}`, 1 / slow, ' s'),
      line('ts2', 'Settling time (2%)', `about 4 × the slow time constant = 4/${n(slow)}`, 4 / slow, ' s'),
    ],
    finalText,
    note: `No overshoot and no oscillation. The slow pole at −${n(slow)} dominates${fast / slow >= 5 ? ' (the other is at least 5 times faster), so the system behaves almost like a first-order one' : '; the settling time is a rough estimate because the two poles are close'}.`,
  };
}

/** The unit-step response at time t, used for the plot table and for checking the formulas. */
export function stepResponse(input: SecondInput, t: number): number {
  const { zeta, wn, gain } = input;
  if (t <= 0) return 0;
  if (zeta < 1e-12) return gain * (1 - Math.cos(wn * t));
  if (Math.abs(zeta - 1) < 1e-9) return gain * (1 - (1 + wn * t) * Math.exp(-wn * t));
  if (zeta < 1) {
    const root = Math.sqrt(1 - zeta * zeta);
    const wd = wn * root;
    return gain * (1 - (Math.exp(-zeta * wn * t) / root) * Math.sin(wd * t + Math.acos(zeta)));
  }
  const root = Math.sqrt(zeta * zeta - 1);
  const s1 = wn * (zeta - root);
  const s2 = wn * (zeta + root);
  return gain * (1 - (s2 * Math.exp(-s1 * t) - s1 * Math.exp(-s2 * t)) / (s2 - s1));
}
