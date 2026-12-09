/**
 * Steady-state error of a unity-feedback control system from its open-loop transfer function
 * G(s) = N(s)/D(s): system type, the position, velocity and acceleration error constants and
 * the error for step, ramp and parabolic inputs, with a closed-loop stability check.
 * Deterministic, no AI.
 */
import { polyRoots, showPoly } from './signals';

export interface SsInput {
  /** Numerator coefficients, highest power first. */
  num: number[];
  /** Denominator coefficients, highest power first. */
  den: number[];
  /** Size of the test input. */
  amplitude: number;
}

export interface SsResult {
  input: SsInput;
  /** Poles at the origin left after cancelling common factors of s. */
  type: number;
  /** Infinity is a real value here. */
  kp: number;
  kv: number;
  ka: number;
  stepError: number;
  rampError: number;
  parabolaError: number;
  stable: boolean;
  answer: string;
  lines: { id: 'g' | 'type' | 'kp' | 'kv' | 'ka' | 'step' | 'ramp' | 'parabola' | 'stable'; text: string }[];
}

/** Four significant figures; ∞ for an unbounded value. */
export const showSs = (x: number): string => {
  if (x === Infinity) return '∞';
  if (x === -Infinity) return '−∞';
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

function parsePoly(text: string, name: string, example: string): { coeffs?: number[]; error?: string } {
  const parts = text.replace(/[−–]/g, '-').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: `Type the ${name} coefficients from the highest power down, such as ${example}.` };
  if (parts.length > 8) return { error: `${name.charAt(0).toUpperCase() + name.slice(1)}: use a polynomial of degree 7 or less.` };
  const coeffs: number[] = [];
  for (const p of parts) {
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(p)) return { error: `${name.charAt(0).toUpperCase() + name.slice(1)}: "${p}" is not a number.` };
    const v = Number(p);
    if (Math.abs(v) > 1e6) return { error: `${name.charAt(0).toUpperCase() + name.slice(1)}: coefficients must be between −1,000,000 and 1,000,000.` };
    coeffs.push(v);
  }
  if (coeffs.every((c) => c === 0)) return { error: `The ${name} cannot be 0.` };
  if (coeffs.length > 1 && coeffs[0] === 0) return { error: `${name.charAt(0).toUpperCase() + name.slice(1)}: the first coefficient (the highest power) cannot be 0.` };
  return { coeffs };
}

export function parseSs(numText: string, denText: string, amplitudeText: string): { values?: SsInput; error?: string } {
  const num = parsePoly(numText, 'numerator', '10 for a gain of 10');
  if (num.error) return { error: num.error };
  const den = parsePoly(denText, 'denominator', '1 2 0 for s² + 2s');
  if (den.error) return { error: den.error };
  const a = amplitudeText.trim().replace(/,/g, '');
  if (a === '') return { error: 'Type the size of the input (1 for a unit input).' };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(a)) return { error: `Input size: "${a}" is not a positive number.` };
  const amplitude = Number(a);
  if (amplitude <= 0) return { error: 'Input size must be more than 0.' };
  if (amplitude > 1e6) return { error: 'Input size is too large: use 1,000,000 or less.' };
  return { values: { num: num.coeffs!, den: den.coeffs!, amplitude } };
}

const trailingZeros = (c: readonly number[]) => {
  let n = 0;
  while (n < c.length - 1 && c[c.length - 1 - n] === 0) n++;
  return n;
};

const addPolys = (a: readonly number[], b: readonly number[]) => {
  const n = Math.max(a.length, b.length);
  const out = new Array<number>(n).fill(0);
  a.forEach((v, i) => (out[n - a.length + i]! += v));
  b.forEach((v, i) => (out[n - b.length + i]! += v));
  return out;
};

export function solveSs(input: SsInput): SsResult {
  const { num, den, amplitude } = input;
  const n = showSs;
  const cancel = Math.min(trailingZeros(num), trailingZeros(den));
  const numR = cancel ? num.slice(0, num.length - cancel) : num;
  const denR = cancel ? den.slice(0, den.length - cancel) : den;
  const type = trailingZeros(denR);
  const zerosAtOrigin = trailingZeros(numR);
  const n0 = numR[numR.length - 1]!;
  const d0 = denR[denR.length - 1 - type]!;
  // Gain left when the poles at the origin are taken out: the value of sᵗʸᵖᵉ·G(s) at s = 0.
  const gain = zerosAtOrigin ? 0 : n0 / d0;
  const constant = (order: number) => (zerosAtOrigin ? 0 : type > order ? (gain < 0 ? -Infinity : Infinity) : type === order ? gain : 0);
  const kp = constant(0);
  const kv = constant(1);
  const ka = constant(2);
  const over = (k: number) => (k === 0 ? Infinity : Math.abs(k) === Infinity ? 0 : amplitude / k);
  const stepError = Math.abs(kp) === Infinity ? 0 : 1 + kp === 0 ? Infinity : amplitude / (1 + kp);
  const rampError = over(kv);
  const parabolaError = over(ka);

  const characteristic = addPolys(numR, denR);
  let lead = 0;
  while (lead < characteristic.length - 1 && characteristic[lead] === 0) lead++;
  const closed = characteristic.slice(lead);
  const stable = closed.length > 1 ? polyRoots(closed).every((r) => r.re < -1e-9) : false;

  const frac = `${n(n0)}/${n(d0)}`;
  const value = (k: number, order: number) => (Math.abs(k) === Infinity || k === 0 || type !== order ? n(k) : Math.abs(d0 - 1) < 1e-12 ? n(k) : `${frac} = ${n(k)}`);
  const grows = ' (the error keeps growing)';
  const lines: SsResult['lines'] = [
    { id: 'g', text: `Open loop: G(s) = (${showPoly(num)})/(${showPoly(den)}), with unity feedback${cancel ? `; ${cancel === 1 ? 's cancels' : `s${cancel === 2 ? '²' : `^${cancel}`} cancels`} top and bottom` : ''}` },
    { id: 'type', text: `Poles of G(s) at the origin: ${type}, so this is a type ${type} system.` },
    { id: 'kp', text: `Position constant: Kp = lim(s→0) G(s) = ${value(kp, 0)}` },
    { id: 'kv', text: `Velocity constant: Kv = lim(s→0) s·G(s) = ${value(kv, 1)}` },
    { id: 'ka', text: `Acceleration constant: Ka = lim(s→0) s²·G(s) = ${value(ka, 2)}` },
    { id: 'step', text: `Step input of size ${n(amplitude)}: e(ss) = A/(1 + Kp) = ${Math.abs(kp) === Infinity ? '0' : stepError === Infinity ? '∞' : `${n(amplitude)}/(1 + ${kp < 0 ? `(${n(kp)})` : n(kp)}) = ${n(stepError)}`}` },
    { id: 'ramp', text: `Ramp input of slope ${n(amplitude)}: e(ss) = A/Kv = ${rampError === Infinity ? `∞${grows}` : rampError === 0 ? '0' : `${n(amplitude)}/${n(kv)} = ${n(rampError)}`}` },
    { id: 'parabola', text: `Parabolic input At²/2 with A = ${n(amplitude)}: e(ss) = A/Ka = ${parabolaError === Infinity ? `∞${grows}` : parabolaError === 0 ? '0' : `${n(amplitude)}/${n(ka)} = ${n(parabolaError)}`}` },
    {
      id: 'stable',
      text: stable
        ? `Closed loop: ${showPoly(closed)} = 0 has every root in the left half-plane, so the system is stable and these errors are reached.`
        : `Closed loop: ${showPoly(closed)} = 0 has a root on or to the right of the imaginary axis, so the system is not stable. The output never settles and the errors above do not apply.`,
    },
  ];
  return {
    input,
    type,
    kp,
    kv,
    ka,
    stepError,
    rampError,
    parabolaError,
    stable,
    answer: stable ? `Type ${type}: Kp = ${n(kp)}, Kv = ${n(kv)}, Ka = ${n(ka)}` : `Type ${type}, but the closed loop is not stable`,
    lines,
  };
}
