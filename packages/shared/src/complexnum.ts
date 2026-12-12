/**
 * Complex numbers z = a + bi: modulus, argument, polar and exponential forms, a power by
 * De Moivre's theorem and all n-th roots.
 *   r = √(a² + b²),  θ = atan2(b, a) (principal value, −180° < θ ≤ 180°)
 *   zⁿ = rⁿ (cos nθ + i sin nθ)
 *   n-th roots: r^(1/n) (cos((θ + 360°k)/n) + i sin((θ + 360°k)/n)),  k = 0 … n − 1
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const COMPLEXNUM_LIMITS = { maxPart: 1000, maxN: 12 } as const;

export interface ComplexNumInput {
  re: number;
  im: number;
  /** The power and the root index. */
  n: number;
}

export interface ComplexNumRoot {
  k: number;
  re: number;
  im: number;
  /** Angle in degrees. */
  angle: number;
}

export interface ComplexNumResult {
  input: ComplexNumInput;
  modulus: number;
  /** Principal argument in degrees and radians. */
  argDeg: number;
  argRad: number;
  quadrant: string;
  power: { re: number; im: number; modulus: number; angle: number };
  roots: ComplexNumRoot[];
  rootModulus: number;
  steps: string[];
  answer: string;
}

/** a + bi with "−", 4 significant figures and tiny parts (relative to the size) shown as 0. */
export function complexNumText(re: number, im: number): string {
  const size = Math.max(1, Math.hypot(re, im));
  const r = Math.abs(re) < 1e-9 * size ? 0 : re;
  const i = Math.abs(im) < 1e-9 * size ? 0 : im;
  if (i === 0) return sig4(r);
  const mag = Math.abs(i);
  const imText = `${mag === 1 ? '' : sig4(mag)}i`;
  if (r === 0) return i < 0 ? `−${imText}` : imText;
  return `${sig4(r)} ${i < 0 ? '−' : '+'} ${imText}`;
}

/** square roots, cube roots, 4th roots … */
export function complexRootName(n: number): string {
  return n === 2 ? 'square roots' : n === 3 ? 'cube roots' : `${n}th roots`;
}

const tidyAngle = (deg: number) => (Math.abs(deg) < 1e-9 ? 0 : Math.abs(deg - 180) < 1e-9 ? 180 : deg);

export function parseComplexNum(zText: string, nText: string): { values?: ComplexNumInput; error?: string } {
  const t = zText.replace(/\s+/g, '').replace(/−/g, '-').replace(/j/gi, 'i').toLowerCase();
  if (!t) return { error: 'Type a complex number such as 3 + 4i.' };
  const num = '(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
  let re = 0;
  let im = 0;
  let m: RegExpMatchArray | null;
  if ((m = t.match(new RegExp(`^([+-]?${num})$`)))) re = Number(m[1]);
  else if ((m = t.match(new RegExp(`^([+-]?)(${num})?i$`)))) im = (m[1] === '-' ? -1 : 1) * (m[2] ? Number(m[2]) : 1);
  else if ((m = t.match(new RegExp(`^([+-]?${num})([+-])(${num})?i$`)))) {
    re = Number(m[1]);
    im = (m[2] === '-' ? -1 : 1) * (m[3] ? Number(m[3]) : 1);
  } else if ((m = t.match(new RegExp(`^([+-]?)(${num})?i([+-]${num})$`)))) {
    im = (m[1] === '-' ? -1 : 1) * (m[2] ? Number(m[2]) : 1);
    re = Number(m[3]);
  } else return { error: `"${zText.trim()}" is not a complex number. Write it like 3 + 4i, −2i or 1 − i.` };
  const L = COMPLEXNUM_LIMITS;
  if (Math.abs(re) > L.maxPart || Math.abs(im) > L.maxPart) return { error: `Keep the real and imaginary parts between −${L.maxPart} and ${L.maxPart}.` };
  if (re === 0 && im === 0) return { error: 'z = 0 has no argument and every root is 0. Choose a non-zero number.' };
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < 1 || n > L.maxN) return { error: `n must be a whole number from 1 to ${L.maxN}.` };
  return { values: { re, im, n } };
}

export function solveComplexNum(input: ComplexNumInput): ComplexNumResult {
  const { re, im, n } = input;
  const modulus = Math.hypot(re, im);
  const argRad = Math.atan2(im, re);
  const argDeg = tidyAngle((argRad * 180) / Math.PI);
  const quadrant =
    im === 0 ? (re > 0 ? 'on the positive real axis' : 'on the negative real axis') : re === 0 ? (im > 0 ? 'on the positive imaginary axis' : 'on the negative imaginary axis') : re > 0 ? (im > 0 ? 'in quadrant I' : 'in quadrant IV') : im > 0 ? 'in quadrant II' : 'in quadrant III';
  const pMod = modulus ** n;
  const pAngle = n * argRad;
  // Wrap nθ into the principal range for display.
  let pDeg = (((n * argDeg) % 360) + 360) % 360;
  if (pDeg > 180) pDeg -= 360;
  pDeg = tidyAngle(pDeg);
  const power = { re: pMod * Math.cos(pAngle), im: pMod * Math.sin(pAngle), modulus: pMod, angle: pDeg };
  const rootModulus = modulus ** (1 / n);
  const roots: ComplexNumRoot[] = Array.from({ length: n }, (_, k) => {
    const angle = (argDeg + 360 * k) / n;
    const a = (angle * Math.PI) / 180;
    return { k, re: rootModulus * Math.cos(a), im: rootModulus * Math.sin(a), angle: tidyAngle(angle) };
  });
  const s = sig4;
  const z = complexNumText(re, im);
  const piText = argRad === 0 ? '0' : `${s(argRad / Math.PI)}π`;
  const steps = [
    `Modulus r = √(${s(re)}² + ${s(im)}²) = ${s(modulus)}.`,
    `z lies ${quadrant}, so θ = atan2(${s(im)}, ${s(re)}) = ${s(argDeg)}° = ${piText} rad (principal value).`,
    `Polar form: z = ${s(modulus)}(cos ${s(argDeg)}° + i sin ${s(argDeg)}°) = ${s(modulus)}e^(i${piText}).`,
    `De Moivre: z^${n} = ${s(modulus)}^${n} (cos ${n}θ + i sin ${n}θ) = ${s(pMod)}(cos ${s(pDeg)}° + i sin ${s(pDeg)}°) = ${complexNumText(power.re, power.im)}.`,
    n === 1
      ? 'With n = 1 the only root is z itself.'
      : `The ${complexRootName(n)} (${n} of them) have modulus r^(1/${n}) = ${s(rootModulus)} and angles (θ + 360°k)/${n}, ${s(360 / n)}° apart: ${roots.map((q) => `w${q.k} = ${complexNumText(q.re, q.im)}`).join(', ')}.`,
  ];
  const answer = `z = ${z}: r = ${s(modulus)}, θ = ${s(argDeg)}°. z^${n} = ${complexNumText(power.re, power.im)}. ${n === 1 ? 'With n = 1 the only root is z.' : `Its ${complexRootName(n)} lie on a circle of radius ${s(rootModulus)}, starting at ${complexNumText(roots[0]!.re, roots[0]!.im)}.`}`;
  return { input, modulus, argDeg, argRad, quadrant, power, roots, rootModulus, steps, answer };
}
