/**
 * Dual-slope (integrating) ADC: the input charges an integrator for a fixed number of clock pulses,
 * then the reference empties it while a counter runs. R, C and the clock speed cancel out, and hum
 * whose period fits the fixed time averages to zero. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface DualSlopeInput {
  vin: number;
  vref: number;
  /** Clock pulses of the fixed first slope. */
  n1: number;
  /** Clock, Hz. */
  clock: number;
  /** Integrator time constant, s. */
  rc: number;
  /** Peak of the hum on top of the input, V, and its frequency, Hz. */
  hum: number;
  humF: number;
}

export interface DualSlopeResult {
  input: DualSlopeInput;
  t1: number;
  /** Time until the integrator is back at zero, s (before rounding to whole pulses). */
  t2: number;
  count: number;
  reading: number;
  step: number;
  peak: number;
  saturates: boolean;
  /** Largest share of the hum that is left after averaging, and what it does to the reading. */
  humLeft: number;
  humVolts: number;
  humCounts: number;
  /** Mains periods in the first slope. */
  periods: number;
  lines: string[];
  answer: string;
}

/** The amplifier of the lab cannot go higher than this, V. */
export const DUAL_SLOPE_LIMIT = 12;
const s4 = showPlate;

export function parseDualSlope(f: { vin: string; vref: string; n1: string; clock: string; rc: string; hum: string; humF: string }): { values?: DualSlopeInput; error?: string } {
  const [vin, vref, n1, clock, rc, hum, humF] = [f.vin, f.vref, f.n1, f.clock, f.rc, f.hum, f.humF].map((t) => Number(t.trim() || NaN)) as [number, number, number, number, number, number, number];
  if (!(vref >= 0.01 && vref <= 20)) return { error: 'The reference must be 0.01 to 20 V.' };
  if (!(vin >= 0 && vin <= 2 * vref)) return { error: `The input must be 0 to ${s4(2 * vref)} V, twice the reference. Above that the counter overflows.` };
  if (!(Number.isInteger(n1) && n1 >= 10 && n1 <= 100000)) return { error: 'The fixed count must be a whole number from 10 to 100000.' };
  if (!(clock >= 0.1 && clock <= 10000)) return { error: 'The clock must be 0.1 to 10000 kHz.' };
  if (!(rc >= 0.01 && rc <= 10000)) return { error: 'The time constant RC must be 0.01 to 10000 ms.' };
  if (!(hum >= 0 && hum <= 20)) return { error: 'The hum must be 0 to 20 V.' };
  if (!(humF >= 1 && humF <= 10000)) return { error: 'The hum frequency must be 1 to 10000 Hz.' };
  return { values: { vin, vref, n1, clock: clock * 1000, rc: rc / 1000, hum, humF } };
}

export function solveDualSlope(input: DualSlopeInput): DualSlopeResult {
  const { vin, vref, n1, clock, rc, hum, humF } = input;
  const t1 = n1 / clock;
  const exact = (vin / vref) * n1;
  const t2 = exact / clock;
  // A tiny allowance, so that 0.3 / 0.1 × 1000 does not lose a count to binary rounding.
  const count = Math.floor(exact + 1e-9 * Math.max(1, exact));
  const step = vref / n1;
  const reading = count * step;
  const peak = (vin * t1) / rc;
  const saturates = peak > DUAL_SLOPE_LIMIT;
  const periods = humF * t1;
  const whole = Math.abs(periods - Math.round(periods)) < 1e-9 && periods > 0.5;
  // The mean of a sine over a window of length t1, for the worst starting moment.
  const humLeft = whole ? 0 : Math.abs(Math.sin(Math.PI * periods)) / (Math.PI * periods);
  const humVolts = hum * humLeft;
  const humCounts = humVolts / step;
  const ms = (t: number) => s4(t * 1000);
  const lines = [
    `First slope: ${n1} pulses at ${s4(clock / 1000)} kHz take ${ms(t1)} ms. The integrator climbs to Vin × T1 ÷ RC = ${s4(vin)} × ${ms(t1)} ÷ ${ms(rc)} = ${s4(peak)} V.`,
    saturates ? `That is more than the ${DUAL_SLOPE_LIMIT} V the amplifier can give, so it would saturate and read low. Choose RC of at least ${ms((vin * t1) / DUAL_SLOPE_LIMIT)} ms.` : `That is within the ${DUAL_SLOPE_LIMIT} V the amplifier can give.`,
    `Second slope: the reference takes the same charge out again, so Vin × T1 = Vref × T2. T2 = ${s4(vin)} ÷ ${s4(vref)} × ${ms(t1)} = ${ms(t2)} ms.`,
    `Count = Vin ÷ Vref × ${n1} = ${s4(exact)}${count === exact || Math.abs(exact - Math.round(exact)) < 1e-6 ? '' : `, cut down to ${count}`}. RC and the clock are not in this formula.`,
    `One count is Vref ÷ ${n1} = ${s4(step * 1000)} mV, so the display reads ${count} × ${s4(step * 1000)} mV = ${s4(reading)} V.`,
    hum === 0 ? `No hum was added. ${whole ? `Hum of ${s4(humF)} Hz would vanish: the first slope holds exactly ${Math.round(periods)} of its periods.` : `Of any ${s4(humF)} Hz hum, up to ${s4(humLeft * 100)}% would get through.`}` : whole ? `The first slope holds exactly ${Math.round(periods)} period${Math.round(periods) === 1 ? '' : 's'} of the ${s4(humF)} Hz hum, so it averages to zero.` : `The first slope holds ${s4(periods)} periods of the ${s4(humF)} Hz hum. In the worst case ${s4(humLeft * 100)}% of it is left: ${s4(humVolts * 1000)} mV, or ${s4(humCounts)} counts.`,
  ];
  return {
    input,
    t1,
    t2,
    count,
    reading,
    step,
    peak,
    saturates,
    humLeft,
    humVolts,
    humCounts,
    periods,
    lines,
    answer: saturates ? `The integrator would need ${s4(peak)} V and saturates at ${DUAL_SLOPE_LIMIT} V. Make RC larger.` : `The counter stops at ${count} and shows ${s4(reading)} V. One conversion takes ${ms(t1 + t2)} ms.`,
  };
}
