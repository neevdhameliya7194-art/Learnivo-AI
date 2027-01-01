/**
 * Fatigue of a machine part under a stress that goes up and down between σmin and σmax.
 *   σa = (σmax − σmin)/2, σm = (σmax + σmin)/2; Kf multiplies the alternating part only.
 *   Goodman: Kf·σa/Se + σm/Sut = 1/n.  Soderberg: the same with Sy.  Gerber: n·Kf·σa/Se + (n·σm/Sut)² = 1.
 *   First-cycle yield: ny = Sy/(σa + |σm|).
 * A mean stress below 0 is counted as 0 in the fatigue lines (the usual safe rule).
 * Finite life: S–N line from 0.9·Sut at 10³ cycles to Se at 10⁶ cycles, with the equivalent
 * fully reversed stress Kf·σa/(1 − σm/Sut) of the Goodman line. Deterministic, no AI.
 */

export const FATIGUE_LIMITS = { stress: 3000, strength: 3000, kf: 10 } as const;

export interface FatigueInput {
  max: number;
  min: number;
  sut: number;
  sy: number;
  se: number;
  kf: number;
}

export type FatigueState = 'infinite' | 'finite' | 'low' | 'yield';

export interface FatigueResult {
  input: FatigueInput;
  /** Alternating and mean stress. */
  sa: number;
  sm: number;
  /** Alternating stress with Kf, and the mean stress used in the fatigue lines. */
  ka: number;
  mean: number;
  goodman: number;
  soderberg: number;
  gerber: number;
  yielding: number;
  /** Equivalent fully reversed stress; Infinity when the mean alone reaches Sut. */
  reversed: number;
  /** Cycles, only for a finite life. */
  cycles: number | null;
  state: FatigueState;
  working: string[];
  answer: string;
}

export const showFatigue = (v: number): string => (Number.isFinite(v) ? String(Number(v.toPrecision(4)) + 0).replace('-', '−') : '∞');

/** Cycles on the S–N line at a fully reversed stress between Se and 0.9·Sut. */
export function fatigueCycles(stress: number, sut: number, se: number): number {
  const top = 0.9 * sut;
  return 10 ** (3 + (3 * Math.log10(top / stress)) / Math.log10(top / se));
}

export function solveFatigue(input: FatigueInput): FatigueResult {
  const { max, min, sut, sy, se, kf } = input;
  const f = showFatigue;
  const sa = (max - min) / 2;
  const sm = (max + min) / 2;
  const ka = kf * sa;
  const mean = Math.max(0, sm);
  const goodman = 1 / (ka / se + mean / sut);
  const soderberg = 1 / (ka / se + mean / sy);
  // (mean/Sut)²·n² + (ka/Se)·n − 1 = 0, in the form that also works for mean = 0.
  const p = ka / se;
  const gerber = 2 / (p + Math.sqrt(p * p + 4 * (mean / sut) ** 2));
  const yielding = sy / (sa + Math.abs(sm));
  const reversed = mean < sut ? ka / (1 - mean / sut) : Infinity;
  // Rounding must not turn a point exactly on the line into a finite life.
  const safe = goodman >= 1 - 1e-12;
  const state: FatigueState = yielding < 1 - 1e-12 ? 'yield' : safe ? 'infinite' : reversed >= 0.9 * sut ? 'low' : 'finite';
  const cycles = state === 'finite' ? fatigueCycles(reversed, sut, se) : null;
  const neg = (v: number) => (v < 0 ? `(${f(v)})` : f(v));
  const working = [
    `σa = (${f(max)} − ${neg(min)}) / 2 = ${f(sa)} MPa`,
    `σm = (${f(max)} + ${neg(min)}) / 2 = ${f(sm)} MPa${sm < 0 ? ', counted as 0 for fatigue' : ''}`,
    `Kf·σa = ${f(kf)} × ${f(sa)} = ${f(ka)} MPa`,
    `Goodman: 1/n = ${f(ka)}/${f(se)} + ${f(mean)}/${f(sut)} = ${f(1 / goodman)}, n = ${f(goodman)}`,
    `Soderberg: 1/n = ${f(ka)}/${f(se)} + ${f(mean)}/${f(sy)} = ${f(1 / soderberg)}, n = ${f(soderberg)}`,
    `Gerber: n·${f(ka)}/${f(se)} + (n·${f(mean)}/${f(sut)})² = 1, n = ${f(gerber)}`,
    `Yield: n = ${f(sy)} / (${f(sa)} + ${f(Math.abs(sm))}) = ${f(yielding)}`,
  ];
  if (state === 'finite') working.push(`Same damage as ±${f(reversed)} MPa with no mean stress: about ${f(cycles!)} cycles`);
  const tail = {
    infinite: `The part should last for ever by Goodman, with a safety factor of ${f(goodman)}.`,
    finite: `Goodman gives ${f(goodman)}, less than 1: the part breaks after about ${Math.round(Number((cycles ?? 0).toPrecision(2)))} cycles.`,
    low: `Goodman gives ${f(goodman)}, less than 1: the part breaks in fewer than 1000 cycles.`,
    yield: `The part yields in the first cycle: the largest stress is above Sy = ${f(sy)} MPa.`,
  }[state];
  return { input, sa, sm, ka, mean, goodman, soderberg, gerber, yielding, reversed, cycles, state, working, answer: `Alternating stress ${f(sa)} MPa, mean stress ${f(sm)} MPa. ${tail}` };
}

export function parseFatigue(t: { max: string; min: string; sut: string; sy: string; se: string; kf: string }): { values?: FatigueInput; error?: string } {
  const num = (s: string) => {
    const v = s.trim().replace('−', '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(v) ? Number(v) : NaN;
  };
  const max = num(t.max);
  const min = num(t.min);
  const L = FATIGUE_LIMITS;
  if (!(Math.abs(max) <= L.stress) || !(Math.abs(min) <= L.stress)) return { error: `The stresses must be numbers from −${L.stress} to ${L.stress} MPa.` };
  if (min > max) return { error: 'The smallest stress must not be above the largest stress.' };
  if (max === 0 && min === 0) return { error: 'Both stresses are 0, so there is no load.' };
  const sut = num(t.sut);
  if (!(sut > 0 && sut <= L.strength)) return { error: `The tensile strength Sut must be more than 0 and at most ${L.strength} MPa.` };
  const sy = num(t.sy);
  if (!(sy > 0 && sy <= sut)) return { error: 'The yield strength Sy must be more than 0 and at most Sut.' };
  const se = num(t.se);
  if (!(se > 0 && se < 0.9 * sut)) return { error: 'The endurance limit Se must be more than 0 and below 0.9 × Sut.' };
  const kf = num(t.kf);
  if (!(kf >= 1 && kf <= L.kf)) return { error: `The notch factor Kf must be 1 to ${L.kf}.` };
  return { values: { max, min, sut, sy, se, kf } };
}
