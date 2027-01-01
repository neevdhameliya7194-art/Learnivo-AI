/**
 * Symmetrical components (Fortescue): any three phasors split into a zero-, a positive- and a
 * negative-sequence set. Deterministic, no AI.
 */

export const SYM_COMP_LIMITS = { maxSize: 1e6, maxAngle: 720 } as const;

export type SymCompKind = 'V' | 'I';

/** A complex number. */
export interface SymPhasor {
  re: number;
  im: number;
}

export interface SymCompInput {
  kind: SymCompKind;
  /** Phases a, b and c. */
  phases: { size: number; angle: number }[];
}

export interface SymCompSet {
  name: 'Zero' | 'Positive' | 'Negative';
  /** Phases a, b and c of this set. */
  phasors: SymPhasor[];
}

export interface SymCompResult {
  input: SymCompInput;
  given: SymPhasor[];
  /** Zero, positive and negative sequence, in that order. */
  sets: SymCompSet[];
  /** Negative ÷ positive sequence, or null when there is no positive sequence. */
  unbalance: number | null;
  lines: string[];
  answer: string;
}

export const symSize = (z: SymPhasor): number => Math.hypot(z.re, z.im);
/** Angle in degrees, from just above −180 to 180. */
export function symAngle(z: SymPhasor): number {
  const d = (Math.atan2(z.im, z.re) * 180) / Math.PI;
  return d <= -180 + 1e-9 ? 180 : d;
}
export const symPolar = (size: number, angle: number): SymPhasor => ({ re: size * Math.cos((angle * Math.PI) / 180), im: size * Math.sin((angle * Math.PI) / 180) });
const add = (...zs: SymPhasor[]): SymPhasor => ({ re: zs.reduce((a, z) => a + z.re, 0), im: zs.reduce((a, z) => a + z.im, 0) });
/** Turns a phasor by a number of degrees. */
const turn = (z: SymPhasor, angle: number): SymPhasor => {
  const w = symPolar(1, angle);
  return { re: z.re * w.re - z.im * w.im, im: z.re * w.im + z.im * w.re };
};
const third = (z: SymPhasor): SymPhasor => ({ re: z.re / 3, im: z.im / 3 });

export const showSymNumber = (x: number): string => String(Number(x.toPrecision(4)) + 0).replace('-', '−');
/** Such as "4.31∠−8.6°"; anything negligible next to `scale` reads 0. */
export function showSymPhasor(z: SymPhasor, scale = 1): string {
  if (symSize(z) <= 1e-9 * Math.max(scale, 1e-9)) return '0';
  return `${showSymNumber(symSize(z))}∠${showSymNumber(Number(symAngle(z).toFixed(1)))}°`;
}

export function parseSymComp(f: { kind: SymCompKind; sizes: readonly string[]; angles: readonly string[] }): { values?: SymCompInput; error?: string } {
  const L = SYM_COMP_LIMITS;
  const num = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const phases: SymCompInput['phases'] = [];
  for (let i = 0; i < 3; i++) {
    const p = 'abc'[i]!;
    const size = num(f.sizes[i]!);
    const angle = num(f.angles[i]!);
    if (!(size >= 0 && size <= L.maxSize)) return { error: `The size of phase ${p} must be a number from 0 to 1000000.` };
    if (!(Math.abs(angle) <= L.maxAngle)) return { error: `The angle of phase ${p} must be from −720° to 720°.` };
    phases.push({ size, angle });
  }
  if (phases.every((p) => p.size === 0)) return { error: 'At least one phase must be more than 0.' };
  return { values: { kind: f.kind, phases } };
}

export function solveSymComp(input: SymCompInput): SymCompResult {
  const given = input.phases.map((p) => symPolar(p.size, p.angle));
  const [A, B, C] = given as [SymPhasor, SymPhasor, SymPhasor];
  const zero = third(add(A, B, C));
  // The operator a turns a phasor by +120°, and a² by −120°.
  const pos = third(add(A, turn(B, 120), turn(C, -120)));
  const neg = third(add(A, turn(B, -120), turn(C, 120)));
  const sets: SymCompSet[] = [
    { name: 'Zero', phasors: [zero, zero, zero] },
    { name: 'Positive', phasors: [pos, turn(pos, -120), turn(pos, 120)] },
    { name: 'Negative', phasors: [neg, turn(neg, 120), turn(neg, -120)] },
  ];
  const scale = Math.max(...input.phases.map((p) => p.size));
  const k = input.kind;
  const s = (z: SymPhasor) => showSymPhasor(z, scale);
  const tiny = (z: SymPhasor) => symSize(z) <= 1e-9 * scale;
  const unbalance = tiny(pos) ? null : symSize(neg) / symSize(pos);
  const g = input.phases.map((p) => showSymPhasor(symPolar(p.size, p.angle), scale));
  return {
    input,
    given,
    sets,
    unbalance,
    lines: [
      `${k}₀ = (${k}a + ${k}b + ${k}c)/3 = (${g.join(' + ')})/3 = ${s(zero)}.`,
      `${k}₁ = (${k}a + a·${k}b + a²·${k}c)/3 = ${s(pos)}.`,
      `${k}₂ = (${k}a + a²·${k}b + a·${k}c)/3 = ${s(neg)}.`,
      unbalance === null
        ? 'There is no positive sequence, so the set turns purely in the reverse order or not at all.'
        : `Unbalance = ${k}₂/${k}₁ = ${showSymNumber(unbalance < 1e-9 ? 0 : unbalance * 100)}%.`,
      k === 'I' ? `Current in the neutral = Ia + Ib + Ic = 3I₀ = ${s(add(A, B, C))}.` : `Sum of the phase voltages = 3V₀ = ${s(add(A, B, C))}.`,
    ],
    answer: `${k}₀ = ${s(zero)}, ${k}₁ = ${s(pos)}, ${k}₂ = ${s(neg)}.`,
  };
}
