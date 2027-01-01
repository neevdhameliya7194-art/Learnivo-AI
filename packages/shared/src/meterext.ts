/**
 * Extending the range of a moving-coil meter: a small shunt in parallel makes an ammeter, a large
 * multiplier in series makes a voltmeter. The finished meter is then put into a circuit of a source
 * and two series resistors, where its own resistance changes what it measures (loading).
 * Currents in mA inside the meter; volts, ohms and amperes elsewhere. Deterministic, no AI.
 */

export type MeterMake = 'ammeter' | 'voltmeter';

export interface MeterInput {
  kind: MeterMake;
  /** Full-scale current of the movement, mA. */
  igMa: number;
  /** Resistance of the movement, Ω. */
  rg: number;
  /** New full scale: A for an ammeter, V for a voltmeter. */
  range: number;
  /** Test circuit: source volts and the two resistors, Ω. */
  e: number;
  r1: number;
  r2: number;
}

export interface MeterResult {
  input: MeterInput;
  /** Shunt or multiplier, Ω. */
  added: number;
  /** Resistance of the finished meter, Ω. */
  meterR: number;
  /** How many times the range grew. */
  factor: number;
  truth: number;
  reading: number;
  /** Error as a share of the true value (negative = reads low). */
  error: number;
  over: boolean;
  answer: string;
}

export const METER_EXAMPLES: { label: string; kind: MeterMake; ig: string; rg: string; range: string; e: string; r1: string; r2: string }[] = [
  { label: '1 A ammeter', kind: 'ammeter', ig: '1', rg: '100', range: '1', e: '12', r1: '10', r2: '10' },
  { label: '10 V voltmeter', kind: 'voltmeter', ig: '1', rg: '100', range: '10', e: '12', r1: '10000', r2: '10000' },
  { label: 'Better movement', kind: 'voltmeter', ig: '0.05', rg: '2000', range: '10', e: '12', r1: '10000', r2: '10000' },
  { label: 'Range too small', kind: 'ammeter', ig: '1', rg: '100', range: '0.1', e: '12', r1: '10', r2: '10' },
];

/** Four significant figures, with a real minus sign. */
export function fmtMeter(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseMeter(kind: MeterMake, igText: string, rgText: string, rangeText: string, eText: string, r1Text: string, r2Text: string): { values?: MeterInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [igMa, rg, range, e, r1, r2] = [num(igText), num(rgText), num(rangeText), num(eText), num(r1Text), num(r2Text)];
  if (!(igMa >= 0.01 && igMa <= 100)) return { error: 'The full-scale current is a number from 0.01 to 100 mA.' };
  if (!(rg >= 1 && rg <= 10000)) return { error: 'The coil resistance is a number from 1 to 10000 Ω.' };
  if (!(range > 0 && range <= 1000)) return { error: `The new range is a number up to 1000 ${kind === 'ammeter' ? 'A' : 'V'}.` };
  const own = kind === 'ammeter' ? igMa / 1000 : (igMa / 1000) * rg;
  if (range <= own * (1 + 1e-9)) return { error: `The movement alone already reads up to ${fmtMeter(own)} ${kind === 'ammeter' ? 'A' : 'V'}. Choose a larger range.` };
  if (!(e > 0 && e <= 1000)) return { error: 'The source is a number up to 1000 V.' };
  if (!(r1 >= 0.1 && r1 <= 1e7 && r2 >= 0.1 && r2 <= 1e7)) return { error: 'R1 and R2 are numbers from 0.1 to 10000000 Ω.' };
  return { values: { kind, igMa, rg, range, e, r1, r2 } };
}

export function solveMeter(input: MeterInput): MeterResult {
  const { kind, rg, range, e, r1, r2 } = input;
  const ig = input.igMa / 1000;
  const f = fmtMeter;
  if (kind === 'ammeter') {
    const added = (ig * rg) / (range - ig);
    const meterR = (rg * added) / (rg + added);
    const truth = e / (r1 + r2);
    const reading = e / (r1 + r2 + meterR);
    return { input, added, meterR, factor: range / ig, truth, reading, error: reading / truth - 1, over: reading > range * (1 + 1e-9), answer: `Put a shunt of ${f(added)} Ω across the coil to read up to ${f(range)} A. The finished ammeter has ${f(meterR)} Ω.` };
  }
  const meterR = range / ig;
  const added = meterR - rg;
  const truth = (e * r2) / (r1 + r2);
  const both = (r2 * meterR) / (r2 + meterR);
  const reading = (e * both) / (r1 + both);
  return { input, added, meterR, factor: range / (ig * rg), truth, reading, error: reading / truth - 1, over: reading > range * (1 + 1e-9), answer: `Put a multiplier of ${f(added)} Ω in series with the coil to read up to ${f(range)} V. The finished voltmeter has ${f(meterR)} Ω.` };
}
