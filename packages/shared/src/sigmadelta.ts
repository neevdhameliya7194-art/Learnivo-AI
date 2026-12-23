/**
 * First-order sigma-delta (ΣΔ) converter with a one-bit quantiser and a counter as decimator.
 * Each clock:  bit = 1 if s ≥ 0, else 0;   feedback y = +Vref or −Vref;   s ← s + (Vin − y)
 * Adding up all clocks:  Σy = N·Vin − s(N), so Vin − average(y) = s(N) / N, and |s| ≤ Vref + |Vin|.
 * Works in whole millivolts, so comparisons with 0 are exact. Deterministic, no AI.
 */

export const SDADC_LIMITS = { minClocks: 4, maxClocks: 64 } as const;

export interface SdadcInput {
  /** Input and reference in millivolts. */
  vin: number;
  vref: number;
  clocks: number;
}

export interface SdadcStep {
  before: number;
  bit: 0 | 1;
  after: number;
  ones: number;
  /** Average of the feedback so far, mV. */
  average: number;
  note: string;
}

export interface SdadcResult {
  input: SdadcInput;
  steps: SdadcStep[];
  ones: number;
  estimate: number;
  error: number;
  /** Largest possible error for this input, mV. */
  bound: number;
  answer: string;
}

/** Millivolts as volts, 4 significant figures. */
export function showSdadc(mv: number): string {
  const v = Number((mv / 1000).toPrecision(4));
  return String(v === 0 ? 0 : v).replace('-', '−');
}

export function parseSdadc(vinText: string, vrefText: string, clockText: string): { values?: SdadcInput; error?: string } {
  const milli = (t: string) => {
    const s = t.trim().replace('−', '-');
    return /^[+-]?(\d+\.?\d{0,3}|\.\d{1,3})$/.test(s) ? Math.round(Number(s) * 1000) : NaN;
  };
  const vref = milli(vrefText);
  if (!(vref >= 100 && vref <= 20000)) return { error: 'The reference must be from 0.1 to 20 V, with at most 3 decimals.' };
  const vin = milli(vinText);
  if (!(Math.abs(vin) <= vref)) return { error: `The input must be from −${showSdadc(vref)} to ${showSdadc(vref)} V, with at most 3 decimals.` };
  const clocks = /^\d+$/.test(clockText.trim()) ? Number(clockText) : NaN;
  if (!(clocks >= SDADC_LIMITS.minClocks && clocks <= SDADC_LIMITS.maxClocks)) return { error: `Use ${SDADC_LIMITS.minClocks} to ${SDADC_LIMITS.maxClocks} clocks (a whole number).` };
  return { values: { vin, vref, clocks } };
}

export function solveSdadc(input: SdadcInput): SdadcResult {
  const { vin, vref, clocks } = input;
  const steps: SdadcStep[] = [];
  let s = 0;
  let ones = 0;
  for (let n = 1; n <= clocks; n++) {
    const before = s;
    const bit = before >= 0 ? 1 : 0;
    const y = bit ? vref : -vref;
    s = before + vin - y;
    ones += bit;
    const average = ((2 * ones - n) * vref) / n;
    steps.push({
      before,
      bit,
      after: s,
      ones,
      average,
      note: `Clock ${n}: the integrator is at ${showSdadc(before)} V, ${bit ? 'not below 0, so the bit is 1 and +Vref is taken away' : 'below 0, so the bit is 0 and Vref is added'}: ${showSdadc(before)} + ${vin < 0 ? `(${showSdadc(vin)})` : showSdadc(vin)} ${bit ? '−' : '+'} ${showSdadc(vref)} = ${showSdadc(s)} V. Average so far: ${showSdadc(average)} V.`,
    });
  }
  const estimate = steps.at(-1)!.average;
  const error = estimate - vin;
  const answer = `${ones} of ${clocks} bits are 1, so the reading is ${showSdadc(estimate)} V for an input of ${showSdadc(vin)} V: ${error === 0 ? 'no error' : `an error of ${showSdadc(Math.abs(error))} V`}.`;
  return { input, steps, ones, estimate, error, bound: (vref + Math.abs(vin)) / clocks, answer };
}
