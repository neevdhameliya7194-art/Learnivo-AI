/**
 * The wave equation u_tt = c² u_xx on a string fixed at both ends and pulled aside at one point:
 * Fourier coefficients, frequencies, the shape at any time from d'Alembert's solution, and how close
 * a few harmonics come to it. Deterministic, no AI.
 */

export const STRING_LIMITS = { maxTerms: 25, points: 121 } as const;

export interface StringInput {
  /** Length in metres. */
  length: number;
  /** Wave speed in m/s. */
  speed: number;
  /** Where the string is pulled, in metres from the left end. */
  pull: number;
  /** How far it is pulled, in millimetres. */
  height: number;
  /** Harmonics kept in the sum. */
  terms: number;
  /** Moment looked at, as a fraction of one period. */
  phase: number;
}

export interface StringMode {
  n: number;
  /** Amplitude in millimetres, with its sign. */
  amplitude: number;
  frequency: number;
}

export interface StringResult {
  input: StringInput;
  period: number;
  time: number;
  modes: StringMode[];
  x: number[];
  /** Displacement in mm at the chosen moment: exact, and from the harmonics kept. */
  exact: number[];
  partial: number[];
  start: number[];
  /** Largest gap between the two curves on the points drawn. */
  gap: number;
  /** Harmonics up to 12 that are missing because the pull is on one of their still points. */
  silent: number[];
  lines: string[];
  /** What the two curves show at the chosen moment. */
  moment: string;
  answer: string;
}

export const showString = (x: number): string => String(Number((Math.abs(x) < 1e-9 ? 0 : x).toPrecision(4))).replace('-', '−');

export function parseString(f: { length: string; speed: string; pull: string; height: string; terms: string; phase: string }): { values?: StringInput; error?: string } {
  const num = (s: string) => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : NaN);
  const [length, speed, pull, height, terms, phase] = [f.length, f.speed, f.pull, f.height, f.terms, f.phase].map(num) as [number, number, number, number, number, number];
  if (!(length >= 0.1 && length <= 100)) return { error: 'The length must be from 0.1 to 100 m.' };
  if (!(speed >= 0.1 && speed <= 10000)) return { error: 'The wave speed must be from 0.1 to 10000 m/s.' };
  if (!(pull >= length * 0.02 - 1e-12 && pull <= length * 0.98 + 1e-12)) return { error: `Pull the string between its ends: from ${showString(length * 0.02)} to ${showString(length * 0.98)} m.` };
  if (!(height > 0 && height <= 1000)) return { error: 'The pull must be more than 0 and at most 1000 mm.' };
  if (height / 1000 > Math.min(pull, length - pull) / 5 + 1e-12) return { error: 'That pull is too steep. The equation needs a small slope, so keep the pull below a fifth of the distance to the nearer end.' };
  if (!(Number.isInteger(terms) && terms >= 1 && terms <= STRING_LIMITS.maxTerms)) return { error: `Keep 1 to ${STRING_LIMITS.maxTerms} harmonics.` };
  if (!(phase >= 0 && phase <= 1)) return { error: 'The moment is a fraction of one period, from 0 to 1.' };
  return { values: { length, speed, pull, height, terms, phase } };
}

/** Fourier sine coefficient of the triangle with its top (height h) at x = p. */
export function stringCoefficient(n: number, L: number, p: number, h: number): number {
  const b = ((2 * h * L * L) / (n * n * Math.PI * Math.PI * p * (L - p))) * Math.sin((n * Math.PI * p) / L);
  return Math.abs(b) < h * 1e-12 ? 0 : b;
}

export function solveString(input: StringInput): StringResult {
  const { length: L, speed: v, pull: p, height: h, terms, phase } = input;
  const s = showString;
  const period = (2 * L) / v;
  const time = phase * period;
  const f = (x: number) => (x <= p ? (h * x) / p : (h * (L - x)) / (L - p));
  // The starting shape made odd and 2L-periodic: this is what the fixed ends do to a travelling wave.
  const odd = (x: number) => {
    const y = ((x % (2 * L)) + 2 * L) % (2 * L);
    return y <= L ? f(y) : -f(2 * L - y);
  };
  const mode = (n: number): StringMode => ({ n, amplitude: stringCoefficient(n, L, p, h), frequency: (n * v) / (2 * L) });
  const modes = Array.from({ length: terms }, (_, i) => mode(i + 1));
  const x = Array.from({ length: STRING_LIMITS.points }, (_, i) => (i * L) / (STRING_LIMITS.points - 1));
  const shift = phase * 2 * L;
  const exact = x.map((a) => (odd(a - shift) + odd(a + shift)) / 2);
  const partial = x.map((a) => modes.reduce((t, m) => t + m.amplitude * Math.sin((m.n * Math.PI * a) / L) * Math.cos(2 * Math.PI * m.n * phase), 0));
  const gap = Math.max(...x.map((_, i) => Math.abs(exact[i]! - partial[i]!)));
  const silent = Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => Math.abs(Math.sin((n * Math.PI * p) / L)) < 1e-9);
  const b1 = mode(1).amplitude;
  const loud = [2, 3, 4, 5].map(mode);
  return {
    input,
    period,
    time,
    modes,
    x,
    exact,
    partial,
    start: x.map(f),
    gap,
    silent,
    lines: [
      'Both ends stay still, so u = Σ bₙ sin(nπx/L) cos(nπct/L). The string starts at rest, so there is no sin(nπct/L) part.',
      `bₙ = 2hL² / (n²π² p(L − p)) · sin(nπp/L). With h = ${s(h)} mm and p/L = ${s(p / L)}: b₁ = ${s(b1)} mm.`,
      `Compared with b₁: ${loud.map((m) => `b${'₀₁₂₃₄₅'[m.n]} ${s((m.amplitude / b1) * 100)}%`).join(', ')}.`,
      `f₁ = c/(2L) = ${s(v)}/(2 × ${s(L)}) = ${s(v / (2 * L))} Hz, and harmonic n has n times that. Period T = 2L/c = ${s(period)} s.`,
      silent.length ? `Of the first 12 harmonics, ${silent.join(', ')} ${silent.length === 1 ? 'is' : 'are'} missing: the string is pulled exactly where ${silent.length === 1 ? 'it stands' : 'they stand'} still.` : 'None of the first 12 harmonics is missing, because none of them stands still where the string is pulled.',
    ],
    moment: `t = ${s(time)} s, ${phase === 0 ? 'the start' : `${s(phase)} of a period`}. ${terms === 1 ? 'The first harmonic alone is' : `${terms} harmonics are`} within ${s(gap)} mm of the true shape.`,
    answer: `The string sounds at ${s(v / (2 * L))} Hz and repeats every ${s(period)} s. The first harmonic swings ${s(Math.abs(b1))} mm each way${silent.length ? `, and harmonic ${silent[0]} is missing` : ''}.`,
  };
}
