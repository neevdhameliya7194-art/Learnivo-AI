/**
 * IIR filter design by impulse invariance: sample the analog impulse response, h[n] = T·hₐ(nT)
 * (or hₐ(nT) in books that leave out the factor T), for a strictly proper H(s) of order 1 or 2.
 *   Partial fractions H(s) = Σ A_k/(s − p_k) give hₐ(t) = Σ A_k·e^(p_k t), so each term becomes
 *   T·A_k/(1 − e^(p_k T)·z⁻¹). A repeated pole adds B/(s − p)² → B·t·e^(pt) → T·B·T·e^(pT)z⁻¹/(1 − e^(pT)z⁻¹)².
 *   Poles map by z = e^(sT), so a stable analog filter gives a stable digital one; frequencies map
 *   linearly, ω = ΩT, with no warping, but the spectrum repeats every 2π/T and the copies overlap (aliasing).
 * Deterministic, no AI.
 */
import { zRootsText, type ZRoot } from './ztrans';

export interface ImpInvInput {
  /** Analog numerator (padded to the order N terms, highest power first) and denominator (N + 1 terms). */
  num: number[];
  den: number[];
  /** Sampling period, s. */
  t: number;
  /** Analog frequency to check, rad/s. */
  omega: number;
  /** true: h[n] = T·hₐ(nT); false: h[n] = hₐ(nT). */
  scaleT: boolean;
}

export interface ImpInvResult {
  input: ImpInvInput;
  order: number;
  sPoles: ZRoot[];
  repeated: boolean;
  /** Digital poles e^(pT). */
  zPoles: ZRoot[];
  stable: boolean;
  /** Coefficients of powers of z⁻¹ (a[0] = 1). */
  b: number[];
  a: number[];
  /** g·hₐ(nT) from the formula and h[n] from running the difference equation, n = 0 … 15. */
  samples: { n: number; analog: number; digital: number }[];
  /** g·hₐ(t) on a fine grid from 0 to 15T, for the curve behind the samples. */
  impulse: { t: number; h: number }[];
  /** Analog H(0) and digital H(z = 1); Infinity when there is a pole at s = 0. */
  dcA: number;
  dcD: number;
  /** Check frequency: ω = ΩT, the analog |H(jΩ)| times g/T, and the digital |H(e^jω)|. */
  w: number;
  magA: number;
  magD: number;
  /** (g/T)·|Hₐ(jω/T)| and |H(e^jω)| from 0 to π. */
  curve: { w: number; analog: number; digital: number }[];
  hs: string;
  ha: string;
  hz: string;
  equation: string;
  lines: string[];
  answer: string;
}

export const IMPINV_EXAMPLES = [
  { label: '2/((s+1)(s+2)), T = 1 s', num: '2', den: '1 3 2', t: '1', omega: '1', scale: 'T' },
  { label: 'Damped cosine, T = 0.1 s', num: '1 0.1', den: '1 0.2 9.01', t: '0.1', omega: '3', scale: '1' },
  { label: 'Repeated pole 1/(s+2)²', num: '1', den: '1 4 4', t: '0.1', omega: '5', scale: 'T' },
];

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showImpInv = s4;

interface Cx {
  re: number;
  im: number;
}
const cx = (re: number, im = 0): Cx => ({ re, im });
const add = (p: Cx, q: Cx): Cx => cx(p.re + q.re, p.im + q.im);
const sub = (p: Cx, q: Cx): Cx => cx(p.re - q.re, p.im - q.im);
const mul = (p: Cx, q: Cx): Cx => cx(p.re * q.re - p.im * q.im, p.re * q.im + p.im * q.re);
const div = (p: Cx, q: Cx): Cx => {
  const d = q.re * q.re + q.im * q.im;
  return cx((p.re * q.re + p.im * q.im) / d, (p.im * q.re - p.re * q.im) / d);
};
const cexp = (p: Cx): Cx => cx(Math.exp(p.re) * Math.cos(p.im), Math.exp(p.re) * Math.sin(p.im));
const scale = (p: Cx, k: number): Cx => cx(p.re * k, p.im * k);
const clean = (p: Cx): ZRoot => ({ re: Math.abs(p.re) < 1e-12 ? 0 : p.re, im: Math.abs(p.im) < 1e-9 ? 0 : p.im });

/** Σ c_k s^k at a complex s, c highest power first. */
const evalS = (c: number[], s: Cx): Cx => c.reduce<Cx>((acc, v) => add(mul(acc, s), cx(v)), cx(0));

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

/** Roots of a degree 1 or 2 polynomial and whether a double root was found. */
function polesOf(d: number[]): { poles: Cx[]; repeated: boolean } {
  if (d.length === 2) return { poles: [cx(-d[1]! / d[0]!)], repeated: false };
  const [a, b, c] = d as [number, number, number];
  const disc = b * b - 4 * a * c;
  if (Math.abs(disc) <= 1e-10 * Math.max(b * b, Math.abs(4 * a * c), 1e-300)) {
    const p = cx(-b / (2 * a));
    return { poles: [p, p], repeated: true };
  }
  if (disc > 0) {
    const r = Math.sqrt(disc);
    // Larger pole (closer to 0) first.
    return { poles: [cx((-b + Math.sign(a) * r) / (2 * a)), cx((-b - Math.sign(a) * r) / (2 * a))], repeated: false };
  }
  const im = Math.sqrt(-disc) / (2 * Math.abs(a));
  return { poles: [cx(-b / (2 * a), im), cx(-b / (2 * a), -im)], repeated: false };
}

/** "s + 1", "s − 2", "s", "s + 0.1 − 3j". */
function sMinus(p: Cx): string {
  if (Math.abs(p.re) < 5e-10 && Math.abs(p.im) < 5e-10) return 's';
  const parts = ['s'];
  if (Math.abs(p.re) >= 5e-10) parts.push(`${p.re > 0 ? '−' : '+'} ${s4(Math.abs(p.re))}`);
  if (Math.abs(p.im) >= 5e-10) parts.push(`${p.im > 0 ? '−' : '+'} ${s4(Math.abs(p.im))}j`);
  return parts.join(' ');
}

/** "(s + 1)" but a bare "s" stays as it is. */
const wrap = (p: Cx) => (sMinus(p) === 's' ? 's' : `(${sMinus(p)})`);

/** A complex constant as "2", "−0.5", "(0.5 − 0.1667j)". */
function cText(p: Cx): string {
  if (Math.abs(p.im) < 5e-10) return s4(p.re);
  if (Math.abs(p.re) < 5e-10) return `${s4(p.im)}j`;
  return `(${s4(p.re)} ${p.im < 0 ? '−' : '+'} ${s4(Math.abs(p.im))}j)`;
}

/** A signed sum of string terms: first keeps its sign, later ones get " + " or " − ". */
function signed(terms: { v: number; body: (mag: string) => string }[]): string {
  let out = '';
  for (const { v, body } of terms) {
    if (Math.abs(v) < 5e-10) continue;
    const text = body(s4(Math.abs(v)));
    out += out === '' ? `${v < 0 ? '−' : ''}${text}` : ` ${v < 0 ? '−' : '+'} ${text}`;
  }
  return out || '0';
}

const exp = (p: number) => (Math.abs(p) < 5e-10 ? '' : `e^(${Math.abs(Math.abs(p) - 1) < 5e-10 ? (p < 0 ? '−' : '') : s4(p)}t)`);

const zpoly = (c: number[]) =>
  signed(
    c.map((v, k) => ({
      v,
      body: (mag: string) => (k === 0 ? mag : `${mag === '1' ? '' : mag}z⁻${k === 1 ? '¹' : '²'}`),
    })),
  );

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

export function parseImpInv(numText: string, denText: string, tText: string, omegaText: string, scaleText: string): { values?: ImpInvInput; error?: string } {
  const num = list(numText, 'numerator');
  if (!num.values) return { error: num.error };
  const den = list(denText, 'denominator');
  if (!den.values) return { error: den.error };
  if (num.values.every((v) => v === 0)) return { error: 'The numerator needs at least one coefficient that is not 0.' };
  const n = den.values.length - 1;
  if (n < 1 || n > 2) return { error: 'Give a denominator of order 1 or 2, such as 1 2 for s + 2 or 1 3 2 for s² + 3s + 2.' };
  if (num.values.length - 1 >= n)
    return { error: 'Impulse invariance needs a strictly proper H(s): make the numerator order lower than the denominator order (otherwise hₐ(t) has an impulse at t = 0 that cannot be sampled).' };
  const t = one(tText, 'the sampling period T (s)', 1e-6, 100);
  if (t.error) return { error: t.error };
  const omega = one(omegaText, 'the check frequency Ω (rad/s)', 0, 1e9);
  if (omega.error) return { error: omega.error };
  const { poles } = polesOf(den.values);
  const worst = Math.max(...poles.map((p) => p.re));
  if (worst * t.value! > 10) return { error: `The pole at s = ${s4(worst)} with T = ${s4(t.value!)} gives e^(pT) above 20,000. Use a smaller T or a stable H(s).` };
  if (Math.min(...poles.map((p) => p.re)) * t.value! < -700) return { error: 'A pole is so far left that e^(pT) underflows to 0. Use a smaller T.' };
  const padded = [...Array<number>(n - num.values.length).fill(0), ...num.values];
  return { values: { num: padded, den: den.values, t: t.value!, omega: omega.value!, scaleT: scaleText !== '1' } };
}

export function solveImpInv(input: ImpInvInput): ImpInvResult {
  const { num, den, t, omega, scaleT } = input;
  const order = den.length - 1;
  const g = scaleT ? t : 1;
  const d0 = den[0]!;
  const { poles, repeated } = polesOf(den);
  const z = poles.map((p) => cexp(scale(p, t)));

  let b: number[];
  let a: number[];
  let hs: string;
  let ha: string;
  /** hₐ(t) without the factor g. */
  let hAt: (tt: number) => number;
  if (order === 1) {
    const A = num[0]! / d0;
    const p = poles[0]!.re;
    const zp = z[0]!.re;
    b = [g * A];
    a = [1, -zp];
    hs = `H(s) = ${s4(A)}/${wrap(poles[0]!)}`;
    ha = signed([{ v: A, body: (m) => `${m === '1' && exp(p) ? '' : m}${exp(p)}` }]);
    hAt = (tt) => A * Math.exp(p * tt);
  } else if (repeated) {
    const p = poles[0]!.re;
    const zp = z[0]!.re;
    const A = num[0]! / d0;
    const B = (num[0]! * p + num[1]!) / d0;
    b = [g * A, g * (-A * zp + B * t * zp)];
    a = [1, -2 * zp, zp * zp];
    hs = `H(s) = ${signed([
      { v: A, body: (m) => `${m}/${wrap(poles[0]!)}` },
      { v: B, body: (m) => `${m}/${wrap(poles[0]!)}²` },
    ])}`;
    const poly = signed([
      { v: A, body: (m) => m },
      { v: B, body: (m) => `${m === '1' ? '' : m}t` },
    ]);
    ha = exp(p) ? `${Math.abs(A) < 5e-10 && B > 0 ? poly : `(${poly})`}·${exp(p)}` : poly;
    hAt = (tt) => (A + B * tt) * Math.exp(p * tt);
  } else {
    const [p1, p2] = poles as [Cx, Cx];
    const [z1, z2] = z as [Cx, Cx];
    const n = (s: Cx) => evalS(num, s);
    const A1 = div(n(p1), scale(sub(p1, p2), d0));
    const A2 = div(n(p2), scale(sub(p2, p1), d0));
    b = [g * add(A1, A2).re, -g * add(mul(A1, z2), mul(A2, z1)).re];
    a = [1, -add(z1, z2).re, mul(z1, z2).re];
    if (p1.im === 0) {
      hs = `H(s) = ${signed([
        { v: A1.re, body: (m) => `${m}/${wrap(p1)}` },
        { v: A2.re, body: (m) => `${m}/${wrap(p2)}` },
      ])}`;
      ha = signed([
        { v: A1.re, body: (m) => `${m === '1' && exp(p1.re) ? '' : m}${exp(p1.re)}` },
        { v: A2.re, body: (m) => `${m === '1' && exp(p2.re) ? '' : m}${exp(p2.re)}` },
      ]);
      hAt = (tt) => A1.re * Math.exp(p1.re * tt) + A2.re * Math.exp(p2.re * tt);
    } else {
      // A₁e^(p₁t) + conj = e^(σt)·(2Re A₁·cos ωt − 2Im A₁·sin ωt).
      hs = `H(s) = ${cText(A1)}/${wrap(p1)} + ${cText(A2)}/${wrap(p2)}`;
      const c1 = 2 * A1.re;
      const c2 = -2 * A1.im;
      const wv = s4(Math.abs(p1.im));
      const trig = signed([
        { v: c1, body: (m) => `${m === '1' ? '' : m}cos(${wv}t)` },
        { v: c2, body: (m) => `${m === '1' ? '' : m}sin(${wv}t)` },
      ]);
      const single = Math.abs(c1) < 5e-10 || Math.abs(c2) < 5e-10;
      ha = exp(p1.re) ? `${exp(p1.re)}·${single && !trig.startsWith('−') ? trig : `(${trig})`}` : trig;
      hAt = (tt) => Math.exp(p1.re * tt) * (c1 * Math.cos(p1.im * tt) + c2 * Math.sin(p1.im * tt));
    }
  }
  // Tiny imaginary leftovers are rounding; the coefficients are real by construction.
  b = b.map((v) => (Math.abs(v) < 1e-15 ? 0 : v));
  a = a.map((v) => (Math.abs(v) < 1e-15 ? 0 : v));

  // Run the difference equation on a unit impulse.
  const y: number[] = [];
  for (let k = 0; k < 16; k++) {
    let v = b[k] ?? 0;
    for (let j = 1; j < a.length; j++) v -= a[j]! * (y[k - j] ?? 0);
    y.push(v);
  }
  const samples = y.map((digital, k) => ({ n: k, analog: g * hAt(k * t), digital }));
  const impulse = Array.from({ length: 121 }, (_, i) => ({ t: (15 * t * i) / 120, h: g * hAt((15 * t * i) / 120) }));

  const zPoles = z.map(clean);
  const maxPole = Math.max(...zPoles.map((p) => Math.hypot(p.re, p.im)));
  const stable = maxPole < 1 - 1e-9;
  const den0 = den[den.length - 1]!;
  const dcA = Math.abs(den0) < 1e-12 ? Number.POSITIVE_INFINITY : num[num.length - 1]! / den0;
  const sumA = a.reduce((s, v) => s + v, 0);
  const dcD = Math.abs(sumA) < 1e-12 ? Number.POSITIVE_INFINITY : b.reduce((s, v) => s + v, 0) / sumA;
  const magAs = (W: number) => {
    const top = evalS(num, cx(0, W));
    const bot = evalS(den, cx(0, W));
    return (g / t) * (Math.hypot(top.re, top.im) / Math.hypot(bot.re, bot.im));
  };
  const w = omega * t;
  const magA = magAs(omega);
  const magD = magZ(b, w) / magZ(a, w);
  const curve = Array.from({ length: 61 }, (_, i) => {
    const wi = (Math.PI * Math.max(i, 0.05)) / 60;
    return { w: wi, analog: magAs(wi / t), digital: magZ(b, wi) / magZ(a, wi) };
  });

  const hz = `H(z) = (${zpoly(b)}) / (${zpoly(a)})`;
  const equation = `y[n] = ${signed([
    ...b.map((v, i) => ({ v, body: (m: string) => `${m}·x[n${i ? `−${i}` : ''}]` })),
    ...a.slice(1).map((v, i) => ({ v: -v, body: (m: string) => `${m}·y[n−${i + 1}]` })),
  ])}`;
  const gText = scaleT ? `T·hₐ(nT) with T = ${s4(t)}` : 'hₐ(nT) (no factor T)';
  const dcRef = (g / t) * dcA;
  const inf = (v: number) => (Number.isFinite(v) ? s4(v) : '∞');
  const lines = [
    `Poles of H(s): ${zRootsText(poles.map(clean)).join(', ')}`,
    `Partial fractions: ${hs}`,
    `Impulse response: hₐ(t) = ${ha} for t ≥ 0`,
    repeated
      ? `Sample h[n] = ${gText}: A/(s − p) → ${scaleT ? 'T·' : ''}A/(1 − e^(pT)z⁻¹) and B/(s − p)² → ${scaleT ? 'T·' : ''}B·T·e^(pT)z⁻¹/(1 − e^(pT)z⁻¹)², with e^(pT) = ${s4(zPoles[0]!.re)}`
      : `Sample h[n] = ${gText}: each A/(s − p) → ${scaleT ? 'T·' : ''}A/(1 − e^(pT)z⁻¹), with e^(pT) = ${zRootsText(zPoles).join(', ')}`,
    hz,
    `Difference equation: ${equation}`,
    `Digital poles z = e^(pT): ${zRootsText(zPoles).join(', ')}; largest |z| = ${s4(maxPole)}, so ${stable ? 'stable' : 'not stable'}`,
    `DC gain: ${scaleT ? 'analog H(0)' : 'analog H(0)/T'} = ${inf(dcRef)}, digital H(z = 1) = ${inf(dcD)}${Number.isFinite(dcRef) && Number.isFinite(dcD) && Math.abs(dcRef) > 1e-12 ? ` (${s4((100 * (dcD - dcRef)) / Math.abs(dcRef))}% off: impulse invariance copies the samples, not the gain)` : ''}`,
    w < Math.PI
      ? `No warping: Ω = ${s4(omega)} rad/s lands at ω = ΩT = ${s4(w)} rad/sample (${s4(w / Math.PI)}π); ${scaleT ? '|Hₐ(jΩ)|' : '|Hₐ(jΩ)|/T'} = ${s4(magA)}, digital |H| = ${s4(magD)}${magA > 1e-12 ? ` (${s4((100 * (magD - magA)) / magA)}% from aliasing)` : ''}`
      : `ΩT = ${s4(w)} is beyond π, above half the sampling rate: that frequency aliases and has no digital frequency of its own`,
  ];
  const answer = `${hz}. ${stable ? 'Every pole is inside the unit circle, so the digital filter is stable' : 'A pole is on or outside the unit circle, so the digital filter is not stable (nor is the analog one)'}.`;
  return { input, order, sPoles: poles.map(clean), repeated, zPoles, stable, b, a, samples, impulse, dcA, dcD, w, magA, magD, curve, hs, ha, hz, equation, lines, answer };
}
