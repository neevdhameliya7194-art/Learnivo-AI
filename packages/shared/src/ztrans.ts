/**
 * Z-transform of a causal LTI system H(z) = (b0 + b1 z⁻¹ + … ) / (a0 + a1 z⁻¹ + … ):
 * poles and zeros (roots in z, with any at the origin), stability of the causal system (every pole
 * strictly inside the unit circle), the difference equation, the impulse response by recursion
 * (the same as long division), and the gain at ω = 0 and ω = π. Deterministic, no AI.
 */
import { polyRoots } from './signals';
import { sig4 } from './thermo';

export const ZTRANS_LIMITS = { maxCoeffs: 5, maxSamples: 30 } as const;

export interface ZtransInput {
  b: number[];
  a: number[];
  samples: number;
}

export interface ZRoot {
  re: number;
  im: number;
}

export interface ZtransResult {
  input: ZtransInput;
  /** Coefficients divided by a0. */
  b: number[];
  a: number[];
  zeros: ZRoot[];
  poles: ZRoot[];
  zerosText: string[];
  polesText: string[];
  /** Largest pole magnitude (0 when there are no poles). */
  maxPole: number;
  stable: boolean;
  /** H at z = 1 and z = −1, or null where the denominator is 0. */
  dcGain: number | null;
  nyquistGain: number | null;
  equation: string;
  impulse: number[];
  answer: string;
}

const parseList = (text: string, which: 'numerator' | 'denominator'): { values?: number[]; error?: string } => {
  const parts = text.replace(/[−–]/g, '-').replace(/[[\]{}()]/g, ' ').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length)
    return { error: which === 'numerator' ? 'Type the numerator coefficients b0, b1, … of powers of z⁻¹, such as 1 1.' : 'Type the denominator coefficients a0, a1, … of powers of z⁻¹, such as 1 −0.75 0.125.' };
  const values: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isFinite(v) || Math.abs(v) > 1e6) return { error: `${which === 'numerator' ? 'Numerator' : 'Denominator'}: “${p}” is not a number.` };
    values.push(v);
  }
  return { values };
};

export function parseZtrans(numText: string, denText: string, samplesText: string): { values?: ZtransInput; error?: string } {
  const b = parseList(numText, 'numerator');
  if (!b.values) return { error: b.error };
  const a = parseList(denText, 'denominator');
  if (!a.values) return { error: a.error };
  if (b.values.length > ZTRANS_LIMITS.maxCoeffs || a.values.length > ZTRANS_LIMITS.maxCoeffs)
    return { error: `Use at most ${ZTRANS_LIMITS.maxCoeffs} coefficients (up to z⁻⁴) in the numerator and in the denominator.` };
  if (a.values[0] === 0) return { error: 'The first denominator coefficient a0 cannot be 0.' };
  if (b.values.every((v) => v === 0)) return { error: 'The numerator needs at least one coefficient that is not 0.' };
  const samples = Number(samplesText.trim());
  if (!Number.isInteger(samples) || samples < 1 || samples > ZTRANS_LIMITS.maxSamples) return { error: `Show between 1 and ${ZTRANS_LIMITS.maxSamples} samples of the impulse response.` };
  return { values: { b: b.values, a: a.values, samples } };
}

/** Roots in z of Σ c_k z^(L−k) for k = 0…len−1, padded to degree L: exact zeros at the origin, the rest by Durand–Kerner. */
function rootsInZ(c: number[], L: number): ZRoot[] {
  const poly = [...c, ...Array<number>(L + 1 - c.length).fill(0)];
  while (poly.length > 1 && poly[0] === 0) poly.shift();
  let origin = 0;
  while (poly.length > 1 && poly.at(-1) === 0) {
    poly.pop();
    origin++;
  }
  const rest = polyRoots(poly).map((r) => ({ re: r.re, im: Math.abs(r.im) < 1e-6 ? 0 : r.im }));
  return [...rest, ...Array.from({ length: origin }, () => ({ re: 0, im: 0 }))].sort((p, q) => q.re - p.re || q.im - p.im);
}

/** "0.5", "0.5 ± 0.5j" for a conjugate pair, and "(twice)" for repeats. */
export function zRootsText(roots: ZRoot[]): string[] {
  const out: string[] = [];
  const used = new Set<number>();
  roots.forEach((r, i) => {
    if (used.has(i)) return;
    used.add(i);
    if (r.im !== 0) {
      const j = roots.findIndex((q, k) => !used.has(k) && Math.abs(q.re - r.re) < 1e-6 && Math.abs(q.im + r.im) < 1e-6);
      if (j >= 0) used.add(j);
      out.push(`${sig4(r.re)} ± ${sig4(Math.abs(r.im))}j`);
      return;
    }
    let times = 1;
    roots.forEach((q, k) => {
      if (!used.has(k) && q.im === 0 && Math.abs(q.re - r.re) < 1e-5) {
        used.add(k);
        times++;
      }
    });
    out.push(times === 1 ? sig4(r.re) : `${sig4(r.re)} (${times === 2 ? 'twice' : `${times} times`})`);
  });
  return out;
}

const term = (c: number, v: string, k: number, first: boolean) => {
  const sign = c < 0 ? '−' : '+';
  const mag = Math.abs(c);
  const coef = mag === 1 ? '' : sig4(mag);
  const body = `${coef}${v}[n${k ? `−${k}` : ''}]`;
  return first ? `${c < 0 ? '−' : ''}${body}` : ` ${sign} ${body}`;
};

export function solveZtrans(input: ZtransInput): ZtransResult {
  const a0 = input.a[0]!;
  const b = input.b.map((v) => v / a0);
  const a = input.a.map((v) => v / a0);
  const L = Math.max(b.length, a.length) - 1;
  const zeros = rootsInZ(b, L);
  const poles = rootsInZ(a, L);
  const maxPole = poles.reduce((m, p) => Math.max(m, Math.hypot(p.re, p.im)), 0);
  const stable = maxPole < 1 - 1e-9;
  const evalAt = (c: number[], z: 1 | -1) => c.reduce((s, v, k) => s + v * z ** k, 0);
  const gain = (z: 1 | -1) => {
    const d = evalAt(a, z);
    return Math.abs(d) < 1e-12 ? null : evalAt(b, z) / d;
  };
  const impulse: number[] = [];
  for (let n = 0; n < input.samples; n++) {
    let v = b[n] ?? 0;
    for (let k = 1; k < a.length; k++) if (n - k >= 0) v -= a[k]! * impulse[n - k]!;
    impulse.push(Math.abs(v) < 1e-12 ? 0 : v);
  }
  let rhs = '';
  b.forEach((c, k) => {
    if (c !== 0) rhs += term(c, 'x', k, rhs === '');
  });
  a.slice(1).forEach((c, i) => {
    if (c !== 0) rhs += term(-c, 'y', i + 1, rhs === '');
  });
  const equation = `y[n] = ${rhs}`;
  const zerosText = zRootsText(zeros);
  const polesText = zRootsText(poles);
  const dcGain = gain(1);
  const nyquistGain = gain(-1);
  const list = (xs: string[]) => (xs.length ? xs.join(', ') : 'none');
  const fir = a.slice(1).every((v) => v === 0);
  const verdict = fir
    ? 'the denominator is a constant, so the impulse response is finite (FIR) and always stable'
    : stable
      ? `every pole is inside the unit circle (largest |p| = ${sig4(maxPole)}), so the causal system is stable`
      : `a pole has |p| = ${sig4(maxPole)}, on or outside the unit circle, so the causal system is not stable`;
  const answer = `Poles ${list(polesText)}; zeros ${list(zerosText)}: ${verdict}. ${dcGain === null ? 'There is a pole at z = 1, so the DC gain is unbounded.' : `DC gain H(1) = ${sig4(dcGain)}.`}`;
  return { input, b, a, zeros, poles, zerosText, polesText, maxPole, stable, dcGain, nyquistGain, equation, impulse, answer };
}
