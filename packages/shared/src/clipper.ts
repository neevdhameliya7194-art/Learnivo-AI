/**
 * Diode clippers and clampers driven by a sine wave vin = Vm·sin(ωt), with the diode as a
 * constant-voltage drop Vγ (0 for an ideal diode, 0.3 V germanium, 0.7 V silicon) and an
 * optional bias battery. Clippers cut the wave at a level; clampers shift the whole wave so a
 * peak sits at a level (steady state, RC much longer than one period). Deterministic, no AI.
 */

export type ClipperKind = 'above' | 'below' | 'both' | 'posclamp' | 'negclamp';

export const CLIPPER_INFO: Record<ClipperKind, { name: string; short: string; rule: string }> = {
  above: { name: 'Clipper: cuts the top', short: 'Clip above', rule: 'The diode conducts when vout tries to rise above Vref + Vγ, so vout = min(vin, Vref + Vγ).' },
  below: { name: 'Clipper: cuts the bottom', short: 'Clip below', rule: 'The diode conducts when vout tries to fall below Vref − Vγ, so vout = max(vin, Vref − Vγ).' },
  both: { name: 'Two-level clipper', short: 'Clip both', rule: 'Two diodes: one holds vout at most V1 + Vγ, the other at least V2 − Vγ.' },
  posclamp: { name: 'Positive clamper', short: 'Positive clamper', rule: 'The capacitor charges on the negative peak so the lowest point of vout sits at Vref − Vγ; the wave keeps its shape.' },
  negclamp: { name: 'Negative clamper', short: 'Negative clamper', rule: 'The capacitor charges on the positive peak so the highest point of vout sits at Vref + Vγ; the wave keeps its shape.' },
};
export const CLIPPER_KINDS: ClipperKind[] = ['above', 'below', 'both', 'posclamp', 'negclamp'];

export interface ClipperInput {
  kind: ClipperKind;
  /** Peak of the input sine, volts. */
  vm: number;
  /** Diode forward drop, volts. */
  vd: number;
  /** Bias battery (signed volts). For the two-level clipper this is the upper battery V1. */
  vref: number;
  /** Lower battery V2 of the two-level clipper (signed volts). */
  vref2: number;
}

export function fmtClipper(v: number): string {
  if (Math.abs(v) < 5e-10) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const num = (s: string) => {
  const t = s.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseClipper(kind: ClipperKind, vm: string, vd: string, vref: string, vref2: string): { values?: ClipperInput; error?: string } {
  const Vm = num(vm);
  if (!Number.isFinite(Vm) || Vm < 0.1 || Vm > 100) return { error: 'Type the peak input voltage Vm, a number from 0.1 to 100 V.' };
  const Vd = num(vd);
  if (!Number.isFinite(Vd) || Vd < 0 || Vd > 1) return { error: 'The diode drop Vγ must be between 0 and 1 V (0 for an ideal diode, 0.7 for silicon).' };
  const V1 = vref.trim() === '' ? 0 : num(vref);
  if (!Number.isFinite(V1) || Math.abs(V1) > 100) return { error: 'Type the bias battery in volts, between −100 and 100 (0 for none).' };
  const V2 = vref2.trim() === '' ? 0 : num(vref2);
  if (kind === 'both') {
    if (!Number.isFinite(V2) || Math.abs(V2) > 100) return { error: 'Type the lower battery V2 in volts, between −100 and 100.' };
    if (V2 - Vd >= V1 + Vd) return { error: 'The lower clipping level V2 − Vγ must be below the upper level V1 + Vγ.' };
  }
  return { values: { kind, vm: Vm, vd: Vd, vref: V1, vref2: kind === 'both' ? V2 : 0 } };
}

export interface ClipperResult {
  input: ClipperInput;
  /** vout for a given vin. */
  upper: number | null;
  lower: number | null;
  /** Clamper shift (the capacitor voltage, added to vin). */
  shift: number | null;
  max: number;
  min: number;
  pp: number;
  /** Average (DC) value of vout over one cycle. */
  avg: number;
  /** Fraction of each cycle a diode conducts (clippers only; a clamper's diode conducts only at one peak in steady state). */
  conducting: number | null;
  /** Samples of one cycle: [ωt in degrees, vin, vout]. */
  samples: [number, number, number][];
  steps: string[];
  answer: string;
}

export function clipperOut(input: ClipperInput, vin: number): number {
  const { kind, vm, vd, vref, vref2 } = input;
  if (kind === 'above') return Math.min(vin, vref + vd);
  if (kind === 'below') return Math.max(vin, vref - vd);
  if (kind === 'both') return Math.min(Math.max(vin, vref2 - vd), vref + vd);
  if (kind === 'posclamp') return vin + (vm + vref - vd);
  return vin + (vref + vd - vm);
}

/** Fraction of a cycle in which Vm·sin θ is above a level. */
function fractionAbove(vm: number, level: number): number {
  if (level >= vm) return 0;
  if (level <= -vm) return 1;
  return (Math.PI - 2 * Math.asin(level / vm)) / (2 * Math.PI);
}

/** Average over a cycle of min(Vm·sin θ, U): exact, from the integral of the sine up to the clip. */
function avgClipAbove(vm: number, u: number): number {
  if (u >= vm) return 0;
  if (u <= -vm) return u;
  const a = Math.asin(u / vm);
  // Over [a, π − a] the output is U; elsewhere it follows the sine, whose whole-cycle integral is 0.
  const clipped = Math.PI - 2 * a;
  const sineThere = 2 * vm * Math.cos(a);
  return (u * clipped - sineThere) / (2 * Math.PI);
}

const asinDeg = (x: number) => (Math.asin(x) * 180) / Math.PI;
/** A stretch of the cycle in degrees, written within 0° to 360°; one that runs past 360° wraps through 0°. */
function span(from: number, to: number): string {
  const norm = (d: number) => ((d % 360) + 360) % 360;
  const [a, b] = [norm(from), norm(to)];
  return b < a ? `from ωt = ${fmtClipper(a)}° through 360° (0°) to ${fmtClipper(b)}°` : `from ωt = ${fmtClipper(a)}° to ${fmtClipper(b)}°`;
}

export function solveClipper(input: ClipperInput): ClipperResult {
  const { kind, vm, vd, vref, vref2 } = input;
  const f = fmtClipper;
  const samples: [number, number, number][] = [];
  for (let k = 0; k <= 360; k += 3) {
    const vin = vm * Math.sin((k * Math.PI) / 180);
    samples.push([k, vin, clipperOut(input, vin)]);
  }
  let upper: number | null = null;
  let lower: number | null = null;
  let shift: number | null = null;
  let conducting: number | null = null;
  let avg: number;
  const steps: string[] = [];
  if (kind === 'posclamp' || kind === 'negclamp') {
    shift = kind === 'posclamp' ? vm + vref - vd : vref + vd - vm;
    avg = shift;
    steps.push(
      kind === 'posclamp'
        ? `On the negative peak the capacitor charges to Vm + Vref − Vγ = ${f(vm)} + ${f(vref)} − ${f(vd)} = ${f(shift)} V.`
        : `On the positive peak the capacitor charges to Vm − Vref − Vγ = ${f(vm)} − ${f(vref)} − ${f(vd)} = ${f(-shift)} V, which subtracts from vin.`,
      `vout = vin ${shift < 0 ? '−' : '+'} ${f(Math.abs(shift))} V: the same sine, moved ${shift < 0 ? 'down' : 'up'}, with its average at ${f(shift)} V.`,
    );
  } else {
    if (kind === 'above' || kind === 'both') upper = vref + vd;
    if (kind === 'below') lower = vref - vd;
    if (kind === 'both') lower = vref2 - vd;
    const u = upper ?? Infinity;
    const l = lower ?? -Infinity;
    const fracUp = upper === null ? 0 : fractionAbove(vm, upper);
    const fracDown = lower === null ? 0 : 1 - fractionAbove(vm, lower);
    conducting = fracUp + fracDown;
    // min(max(s, L), U) = s + (min(s, U) − s) + (max(s, L) − s), and max(s, L) = −min(−s, −L).
    avg = (upper === null ? 0 : avgClipAbove(vm, u)) + (lower === null ? 0 : -avgClipAbove(vm, -l));
    if (upper !== null) steps.push(`Upper clipping level = ${kind === 'both' ? 'V1' : 'Vref'} + Vγ = ${f(vref)} + ${f(vd)} = ${f(upper)} V${upper >= vm ? `, not below the ${f(vm)} V peak, so the top is never cut` : ''}.`);
    if (lower !== null) steps.push(`Lower clipping level = ${kind === 'both' ? 'V2' : 'Vref'} − Vγ = ${f(kind === 'both' ? vref2 : vref)} − ${f(vd)} = ${f(lower)} V${lower <= -vm ? `, not above the −${f(vm)} V trough, so the bottom is never cut` : ''}.`);
    if (upper !== null && upper < vm && upper > -vm) steps.push(`The top is cut while Vm·sin ωt > ${f(upper)}: ${span(asinDeg(upper / vm), 180 - asinDeg(upper / vm))}.`);
    if (lower !== null && lower < vm && lower > -vm) steps.push(`The bottom is cut while Vm·sin ωt < ${f(lower)}: ${span(180 - asinDeg(lower / vm), 360 + asinDeg(lower / vm))}.`);
  }
  const outs = [clipperOut(input, vm), clipperOut(input, -vm)];
  const max = Math.max(...outs);
  const min = Math.min(...outs);
  const pp = max - min;
  const level = (v: number) => `${f(v)} V`;
  const answer =
    shift !== null
      ? `vout swings from ${level(min)} to ${level(max)} (${level(pp)} peak to peak, unchanged); the whole wave is shifted ${shift < 0 ? 'down' : 'up'} by ${level(Math.abs(shift))}.`
      : `vout swings from ${level(min)} to ${level(max)} (${level(pp)} peak to peak); a diode conducts for ${f(conducting! * 100)}% of each cycle.`;
  if (shift === null) steps.push(`vout runs from ${level(min)} to ${level(max)}, and its average over a cycle is ${level(avg)}.`);
  return { input, upper, lower, shift, max, min, pp, avg, conducting, samples, steps, answer };
}
