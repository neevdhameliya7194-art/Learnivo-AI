/**
 * Pulse-width modulation with a counter, as a microcontroller timer does it. The clock is divided
 * by a prescaler P; a counter runs 0, 1, …, top and starts again, so one period has N = top + 1
 * counts. The output is high while the counter is below the compare value C.
 *   f = clock / (P · N),   duty = C / N,   average voltage = duty · supply
 * The smallest prescaler that fits is chosen, because it leaves the most counts and so the finest
 * steps. Deterministic, no AI.
 */

export const PWMTIMER_LIMITS = { clock: [0.03, 500], freq: [0.1, 10000000], duty: [0, 100], supply: [1, 60] } as const;
/** The prescalers of the timers in the AVR family. */
export const PWMTIMER_SET = [1, 8, 64, 256, 1024] as const;
const MOST = 65536;

export interface PwmTimerInput {
  /** MHz, Hz, percent, volts. */
  clock: number;
  freq: number;
  duty: number;
  supply: number;
  bits: 8 | 16;
  /** Any whole prescaler up to 65536, or only those of the set above. */
  free: boolean;
}

export interface PwmTimerFields {
  clock: string;
  freq: string;
  duty: string;
  supply: string;
  bits: 8 | 16;
  free: boolean;
}

export interface PwmTimerResult {
  input: PwmTimerInput;
  prescaler: number;
  /** Counts in one period. */
  counts: number;
  top: number;
  compare: number;
  /** Hz, percent. */
  freq: number;
  freqError: number;
  duty: number;
  /** One step of the compare value: percent of duty, and volts. */
  step: number;
  stepVolts: number;
  average: number;
  /** log2 of the number of counts. */
  resolution: number;
  /** Seconds. */
  tick: number;
  high: number;
  period: number;
  /** True when the register is too short for an output that is always high. */
  capped: boolean;
  /** Every prescaler of the set, with the counts it would leave. */
  rows: { prescaler: number; counts: number; fits: boolean }[];
  answer: string;
}

export const PWMTIMER_EXAMPLES: { label: string; fields: PwmTimerFields }[] = [
  { label: 'Servo motor', fields: { clock: '16', freq: '50', duty: '7.5', supply: '5', bits: 16, free: false } },
  { label: 'LED, 8 bits', fields: { clock: '16', freq: '1000', duty: '30', supply: '5', bits: 8, free: false } },
  { label: 'Motor at 20 kHz', fields: { clock: '72', freq: '20000', duty: '65', supply: '12', bits: 16, free: true } },
];

export function fmtPwmTimer(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const fitsIn = (i: PwmTimerInput, p: number) => {
  const n = Math.round((i.clock * 1e6) / (p * i.freq));
  return { n, ok: n >= 2 && n <= 2 ** i.bits };
};

function choose(i: PwmTimerInput): number | null {
  if (!i.free) return PWMTIMER_SET.find((p) => fitsIn(i, p).ok) ?? null;
  // Start just below the smallest possible prescaler and step up.
  const first = Math.max(1, Math.floor((i.clock * 1e6) / (i.freq * (2 ** i.bits + 0.5))));
  for (let p = first; p <= Math.min(MOST, first + 2); p++) if (fitsIn(i, p).ok) return p;
  return null;
}

const NAMES: ['clock' | 'freq' | 'duty' | 'supply', string, string][] = [
  ['clock', 'clock', ' MHz'],
  ['freq', 'frequency', ' Hz'],
  ['duty', 'duty cycle', ' %'],
  ['supply', 'supply', ' V'],
];

export function parsePwmTimer(f: PwmTimerFields): { values?: PwmTimerInput; error?: string } {
  const values: PwmTimerInput = { clock: 0, freq: 0, duty: 0, supply: 0, bits: f.bits, free: f.free };
  for (const [key, name, unit] of NAMES) {
    const s = f[key].trim();
    const v = /^\d*\.?\d+$/.test(s) ? Number(s) : NaN;
    const [lo, hi] = PWMTIMER_LIMITS[key];
    if (!(v >= lo && v <= hi)) return { error: `The ${name} must be a number from ${lo} to ${hi}${unit}.` };
    values[key] = v;
  }
  if (choose(values) === null) {
    return fitsIn(values, 1).n < 2
      ? { error: 'This frequency is too high for the clock: a period needs at least 2 counts.' }
      : { error: `This frequency is too low: even the largest prescaler leaves more than ${2 ** f.bits} counts.` };
  }
  return { values };
}

export function solvePwmTimer(input: PwmTimerInput): PwmTimerResult {
  const { clock, supply, bits } = input;
  const prescaler = choose(input)!;
  const counts = fitsIn(input, prescaler).n;
  const top = counts - 1;
  const wanted = Math.round((input.duty / 100) * counts);
  const compare = Math.min(wanted, 2 ** bits - 1);
  const tick = prescaler / (clock * 1e6);
  const freq = 1 / (tick * counts);
  const duty = (100 * compare) / counts;
  const rows = PWMTIMER_SET.map((p) => ({ prescaler: p, counts: fitsIn(input, p).n, fits: fitsIn(input, p).ok }));
  const f = fmtPwmTimer;
  const answer = `Prescaler ${prescaler}, top ${top}, compare ${compare}: ${f(freq)} Hz with a duty cycle of ${f(duty)} %. One step is ${f(100 / counts)} %.`;
  return {
    input, prescaler, counts, top, compare, freq, freqError: (100 * (freq - input.freq)) / input.freq, duty,
    step: 100 / counts, stepVolts: supply / counts, average: (duty / 100) * supply, resolution: Math.log2(counts),
    tick, high: compare * tick, period: counts * tick, capped: wanted !== compare, rows, answer,
  };
}

/** A time in s, ms, µs or ns. */
export function pwmTimerTime(s: number): string {
  const [k, u] = s >= 1 || s === 0 ? [1, 's'] : s >= 1e-3 ? [1e3, 'ms'] : s >= 1e-6 ? [1e6, 'µs'] : [1e9, 'ns'];
  return `${fmtPwmTimer(s * k)} ${u}`;
}
