/**
 * IIR filter design by the bilinear transform: an analog H(s) of order 1 or 2 becomes a digital H(z)
 * by s = (2/T)·(1 − z⁻¹)/(1 + z⁻¹).
 *   Each term c·s^k of an order-N polynomial becomes c·K^k·(1 − z⁻¹)^k·(1 + z⁻¹)^(N−k) with K = 2/T.
 *   An s-plane pole or zero p maps to z = (1 + p·T/2)/(1 − p·T/2); zeros at s = ∞ go to z = −1.
 *   The jΩ axis maps onto the unit circle with ω = 2·arctan(Ω·T/2) (frequency warping), so to land a
 *   digital edge at ω the analog design must use the prewarped Ω = (2/T)·tan(ω/2).
 * Deterministic, no AI.
 */
import { zRootsText, type ZRoot } from './ztrans';

export interface BilinearInput {
  /** Analog numerator and denominator, highest power of s first, padded to the order N + 1 terms. */
  num: number[];
  den: number[];
  /** Sampling period, s. */
  t: number;
  /** Analog frequency to check, rad/s. */
  omega: number;
}

export interface BilinearResult {
  input: BilinearInput;
  order: number;
  k: number;
  /** Digital coefficients of powers of z⁻¹, divided by a0. */
  b: number[];
  a: number[];
  sPoles: ZRoot[];
  zPoles: ZRoot[];
  zZeros: ZRoot[];
  stable: boolean;
  /** Digital frequency of the check frequency, rad/sample, and the naive Ω·T. */
  w: number;
  naive: number;
  /** |H| of the analog filter at Ω and of the digital filter at ω. */
  magA: number;
  magD: number;
  /** Prewarped analog frequency that would land at ω = Ω·T. */
  prewarp: number;
  hz: string;
  equation: string;
  /** Analog response at Ω = (2/T)·tan(ω/2) and digital response at ω, from 0 to nearly π. */
  curve: { w: number; analogNaive: number; digital: number }[];
  lines: string[];
  answer: string;
}

export const BILINEAR_EXAMPLES = [
  { label: '2/((s+1)(s+2)), T = 1 s', num: '2', den: '1 3 2', t: '1', omega: '1' },
  { label: 'First-order low-pass', num: '1000', den: '1 1000', t: '0.000125', omega: '1000' },
  { label: 'Second-order, ζ = 0.5', num: '100', den: '1 10 100', t: '0.1', omega: '10' },
];

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showBilinear = s4;

function list(text: string, which: string): { values?: number[]; error?: string } {
  const parts = text.replace(/[−–]/g, '-').replace(/[[\]{}()]/g, ' ').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: `Type the ${which} coefficients, highest power of s first, such as 1 3 2 for s² + 3s + 2.` };
  const values: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isFinite(v) || Math.abs(v) > 1e9) return { error: `${which[0]!.toUpperCase()}${which.slice(1)}: “${p}” is not a number.` };
    values.push(v);
  }
  while (values.length > 1 && values[0] === 0) values.shift();
  return { values };
}

function one(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace('−', '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${s4(lo)} and ${s4(hi)}.` };
  return { value: v };
}

/** Product of two polynomials in z⁻¹ (coefficient lists, lowest power first). */
const mul = (p: number[], q: number[]) => {
  const out = Array<number>(p.length + q.length - 1).fill(0);
  p.forEach((x, i) => q.forEach((y, j) => (out[i + j]! += x * y)));
  return out;
};
const pow = (p: number[], n: number) => Array.from({ length: n }).reduce<number[]>((acc) => mul(acc, p), [1]);

/** Σ c_k s^k (c highest power first, length N + 1) with s = K(1 − z⁻¹)/(1 + z⁻¹), times (1 + z⁻¹)^N. */
function substitute(c: number[], n: number, k: number): number[] {
  const out = Array<number>(n + 1).fill(0);
  c.forEach((coef, i) => {
    const power = n - i;
    const poly = mul(pow([1, -1], power), pow([1, 1], n - power)).map((v) => v * coef * k ** power);
    poly.forEach((v, j) => (out[j]! += v));
  });
  return out;
}

/** Roots of a polynomial of degree 1 or 2 (highest power first). */
function roots(c: number[]): ZRoot[] {
  if (c.length === 2) return [{ re: -c[1]! / c[0]!, im: 0 }];
  if (c.length !== 3) return [];
  const [a, b, d] = c as [number, number, number];
  const disc = b * b - 4 * a * d;
  if (disc >= 0) {
    const r = Math.sqrt(disc);
    return [
      { re: (-b + r) / (2 * a), im: 0 },
      { re: (-b - r) / (2 * a), im: 0 },
    ];
  }
  const im = Math.sqrt(-disc) / (2 * Math.abs(a));
  return [
    { re: -b / (2 * a), im },
    { re: -b / (2 * a), im: -im },
  ];
}

/** z = (1 + pT/2)/(1 − pT/2) in complex arithmetic. */
function mapRoot(p: ZRoot, t: number): ZRoot {
  const nr = 1 + (p.re * t) / 2;
  const ni = (p.im * t) / 2;
  const dr = 1 - (p.re * t) / 2;
  const di = -(p.im * t) / 2;
  const d = dr * dr + di * di;
  const re = (nr * dr + ni * di) / d;
  const im = (ni * dr - nr * di) / d;
  return { re: Math.abs(re) < 1e-12 ? 0 : re, im: Math.abs(im) < 1e-9 ? 0 : im };
}

/** |Σ c_k (jΩ)^k| for c highest power first. */
function magS(c: number[], omega: number): number {
  let re = 0;
  let im = 0;
  const n = c.length - 1;
  c.forEach((v, i) => {
    const p = n - i;
    const m = v * omega ** p;
    // j^p cycles 1, j, −1, −j.
    if (p % 4 === 0) re += m;
    else if (p % 4 === 1) im += m;
    else if (p % 4 === 2) re -= m;
    else im -= m;
  });
  return Math.hypot(re, im);
}

/** |Σ c_k e^(−jωk)| for c lowest power of z⁻¹ first. */
function magZ(c: number[], w: number): number {
  let re = 0;
  let im = 0;
  c.forEach((v, k) => {
    re += v * Math.cos(w * k);
    im -= v * Math.sin(w * k);
  });
  return Math.hypot(re, im);
}

const zpoly = (c: number[]) => {
  let out = '';
  c.forEach((v, k) => {
    if (Math.abs(v) < 5e-10) return;
    const mag = s4(Math.abs(v));
    const body = k === 0 ? mag : `${mag === '1' ? '' : mag}z⁻${k === 1 ? '¹' : '²'}`;
    out += out === '' ? `${v < 0 ? '−' : ''}${body}` : ` ${v < 0 ? '−' : '+'} ${body}`;
  });
  return out || '0';
};

export function parseBilinear(numText: string, denText: string, tText: string, omegaText: string): { values?: BilinearInput; error?: string } {
  const num = list(numText, 'numerator');
  if (!num.values) return { error: num.error };
  const den = list(denText, 'denominator');
  if (!den.values) return { error: den.error };
  if (num.values.every((v) => v === 0)) return { error: 'The numerator needs at least one coefficient that is not 0.' };
  const n = den.values.length - 1;
  if (n < 1 || n > 2) return { error: 'Give a denominator of order 1 or 2, such as 1 1000 for s + 1000 or 1 3 2 for s² + 3s + 2.' };
  if (num.values.length - 1 > n) return { error: 'The numerator order cannot be higher than the denominator order (the filter must be proper).' };
  const t = one(tText, 'the sampling period T (s)', 1e-6, 100);
  if (t.error) return { error: t.error };
  const omega = one(omegaText, 'the check frequency Ω (rad/s)', 0, 1e9);
  if (omega.error) return { error: omega.error };
  const padded = [...Array<number>(n + 1 - num.values.length).fill(0), ...num.values];
  const a0 = substitute(den.values, n, 2 / t.value!)[0]!;
  if (Math.abs(a0) < 1e-9 * Math.max(...den.values.map(Math.abs)) * Math.max(1, (2 / t.value!) ** n))
    return { error: `H(s) has a pole at s = 2/T = ${s4(2 / t.value!)}, which the bilinear transform sends to z = ∞. Change T.` };
  return { values: { num: padded, den: den.values, t: t.value!, omega: omega.value! } };
}

export function solveBilinear(input: BilinearInput): BilinearResult {
  const { num, den, t, omega } = input;
  const order = den.length - 1;
  const k = 2 / t;
  const rawB = substitute(num, order, k);
  const rawA = substitute(den, order, k);
  const a0 = rawA[0]!;
  const b = rawB.map((v) => v / a0);
  const a = rawA.map((v) => v / a0);
  const sPoles = roots(den);
  const zPoles = sPoles.map((p) => mapRoot(p, t));
  const trimmed = [...num];
  while (trimmed.length > 1 && trimmed[0] === 0) trimmed.shift();
  const sZeros = roots(trimmed);
  const zZeros = [...sZeros.map((p) => mapRoot(p, t)), ...Array.from({ length: order - (trimmed.length - 1) }, () => ({ re: -1, im: 0 }))];
  const maxPole = Math.max(...zPoles.map((p) => Math.hypot(p.re, p.im)));
  const stable = maxPole < 1 - 1e-9;
  const w = 2 * Math.atan((omega * t) / 2);
  const naive = omega * t;
  const magA = magS(num, omega) / magS(den, omega);
  const magD = magZ(b, w) / magZ(a, w);
  const prewarp = naive < Math.PI ? k * Math.tan(naive / 2) : Number.NaN;
  const curve = Array.from({ length: 61 }, (_, i) => {
    const wi = (Math.PI * 0.98 * i) / 60;
    return { w: wi, analogNaive: magS(num, wi / t) / magS(den, wi / t), digital: magZ(b, wi) / magZ(a, wi) };
  });
  const hz = `H(z) = (${zpoly(b)}) / (${zpoly(a)})`;
  let rhs = '';
  b.forEach((c, i) => {
    if (Math.abs(c) < 5e-10) return;
    const body = `${s4(Math.abs(c))}·x[n${i ? `−${i}` : ''}]`;
    rhs += rhs === '' ? `${c < 0 ? '−' : ''}${body}` : ` ${c < 0 ? '−' : '+'} ${body}`;
  });
  a.slice(1).forEach((c, i) => {
    if (Math.abs(c) < 5e-10) return;
    const body = `${s4(Math.abs(c))}·y[n−${i + 1}]`;
    rhs += ` ${-c < 0 ? '−' : '+'} ${body}`;
  });
  const equation = `y[n] = ${rhs || '0'}`;
  const pi = (x: number) => `${s4(x)} rad/sample (${s4(x / Math.PI)}π)`;
  const lines = [
    `K = 2/T = 2 ÷ ${s4(t)} = ${s4(k)}; substitute s = K·(1 − z⁻¹)/(1 + z⁻¹) and multiply top and bottom by (1 + z⁻¹)${order === 2 ? '²' : ''}`,
    `Before dividing by a0 = ${s4(a0)}: numerator ${zpoly(rawB)}, denominator ${zpoly(rawA)}`,
    hz,
    `Difference equation: ${equation}`,
    `s-plane poles ${zRootsText(sPoles).join(', ')} map by z = (1 + sT/2)/(1 − sT/2) to ${zRootsText(zPoles).join(', ')}; largest |z| = ${s4(maxPole)}, so ${stable ? 'stable' : 'not stable'}`,
    `Zeros: ${zZeros.length ? zRootsText(zZeros).join(', ') : 'none'}${zZeros.some((z) => z.re === -1 && z.im === 0) ? ' (each zero at s = ∞ goes to z = −1)' : ''}`,
    `Warping: Ω = ${s4(omega)} rad/s lands at ω = 2·arctan(ΩT/2) = ${pi(w)}, not ΩT = ${pi(naive)}; |H| there is ${s4(magA)} in both filters`,
    Number.isFinite(prewarp) ? `To put a digital edge at ω = ΩT = ${s4(naive)}, design the analog filter at the prewarped Ω = (2/T)·tan(ω/2) = ${s4(prewarp)} rad/s` : `ΩT = ${s4(naive)} is beyond π, above half the sampling rate, so it has no digital frequency`,
  ];
  const answer = `${hz}. ${stable ? 'Every pole is inside the unit circle, so the digital filter is stable' : 'A pole is on or outside the unit circle, so the digital filter is not stable (nor is the analog one)'}.`;
  return { input, order, k, b, a, sPoles, zPoles, zZeros, stable, w, naive, magA, magD, prewarp, hz, equation, curve, lines, answer };
}
