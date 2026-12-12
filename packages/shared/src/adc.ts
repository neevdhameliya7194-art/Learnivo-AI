/**
 * Successive-approximation ADC with an R-2R / binary-weighted DAC inside it.
 * The SAR tries each bit from the most significant down: set it, let the DAC turn the trial code
 * into a voltage, and keep the bit only if Vin is at least that voltage. After n clocks the code
 * is the largest one whose DAC voltage does not exceed Vin (truncation). Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const ADC_LIMITS = { maxBits: 12, maxVref: 100, maxClockKHz: 100000 } as const;

export interface AdcInput {
  bits: number;
  vref: number;
  vin: number;
  /** SAR clock in kHz (one bit decided per clock). */
  clockKHz: number;
}

export interface AdcStep {
  bit: number;
  /** Voltage this bit adds: 2^bit · LSB. */
  weight: number;
  trial: number;
  trialV: number;
  keep: boolean;
  /** Register after the decision. */
  code: number;
  note: string;
}

export interface AdcResult {
  input: AdcInput;
  lsb: number;
  steps: AdcStep[];
  code: number;
  binary: string;
  /** DAC voltage of the final code. */
  vout: number;
  /** Vin − vout. */
  error: number;
  fullScale: number;
  resolutionPct: number;
  /** Seconds. */
  sarTime: number;
  counterWorstClocks: number;
  flashComparators: number;
  answer: string;
}

const toNum = (t: string) => {
  const s = t.trim().replace(/−/g, '-');
  if (!s) return NaN;
  return Number(s);
};

const sigP = (v: number, p: number) => String(Number(v.toPrecision(p))).replace('-', '−');

/** Volts in mV below 1 V, otherwise V, 4 significant figures (or p), "−" for negatives. */
export function adcVolts(v: number, p = 4): string {
  if (Math.abs(v) < 5e-12) return '0 V';
  return Math.abs(v) < 1 ? `${sigP(v * 1000, p)} mV` : `${sigP(v, p)} V`;
}

/** Two voltages with just enough figures to tell them apart (4 at least, 10 at most). */
function apart(a: number, b: number): [string, string] {
  let p = 4;
  while (p < 10 && a !== b && adcVolts(a, p) === adcVolts(b, p)) p++;
  return [adcVolts(a, p), adcVolts(b, p)];
}

/** Seconds as ns, µs, ms or s. */
export function adcTime(t: number): string {
  if (t < 1e-6) return `${sig4(t * 1e9)} ns`;
  if (t < 1e-3) return `${sig4(t * 1e6)} µs`;
  if (t < 1) return `${sig4(t * 1e3)} ms`;
  return `${sig4(t)} s`;
}

export const adcBinary = (code: number, bits: number) => code.toString(2).padStart(bits, '0');

export function parseAdc(bitsText: string, vrefText: string, vinText: string, clockText: string): { values?: AdcInput; error?: string } {
  const bits = toNum(bitsText);
  if (!Number.isInteger(bits) || bits < 1 || bits > ADC_LIMITS.maxBits) return { error: `The ADC has 1 to ${ADC_LIMITS.maxBits} bits (a whole number).` };
  const vref = toNum(vrefText);
  if (!Number.isFinite(vref) || vref <= 0 || vref > ADC_LIMITS.maxVref) return { error: `Vref must be a number above 0 and at most ${ADC_LIMITS.maxVref} V.` };
  const vin = toNum(vinText);
  if (!Number.isFinite(vin)) return { error: 'Vin must be a number of volts, such as 3.3.' };
  if (vin < 0 || vin > vref) return { error: `Vin must be between 0 and Vref (${sig4(vref)} V).` };
  const clockKHz = toNum(clockText);
  if (!Number.isFinite(clockKHz) || clockKHz <= 0 || clockKHz > ADC_LIMITS.maxClockKHz) return { error: `The clock must be a number above 0 and at most ${ADC_LIMITS.maxClockKHz} kHz.` };
  return { values: { bits, vref, vin, clockKHz } };
}

export function solveAdc(input: AdcInput): AdcResult {
  const { bits, vref, vin, clockKHz } = input;
  const lsb = vref / 2 ** bits;
  const steps: AdcStep[] = [];
  let code = 0;
  for (let bit = bits - 1; bit >= 0; bit--) {
    const trial = code | (1 << bit);
    const trialV = trial * lsb;
    const keep = vin >= trialV;
    if (keep) code = trial;
    const weight = 2 ** bit * lsb;
    const [a, b] = apart(vin, trialV);
    const cmp = keep ? `Vin = ${a} ≥ ${b}, so keep the 1.` : `Vin = ${a} < ${b}, so clear it to 0.`;
    steps.push({
      bit,
      weight,
      trial,
      trialV,
      keep,
      code,
      note: `Bit ${bit} (worth ${adcVolts(weight)}): try ${adcBinary(trial, bits)}, the DAC gives ${adcVolts(trialV)}. ${cmp}`,
    });
  }
  const vout = code * lsb;
  const error = vin - vout;
  const sarTime = bits / (clockKHz * 1000);
  const binary = adcBinary(code, bits);
  const answer = `Vin = ${adcVolts(vin)} gives code ${code} (${binary}), which stands for ${adcVolts(vout)}. Quantisation error ${adcVolts(error)}, with one LSB = ${adcVolts(lsb)}. The conversion takes ${bits} clock${bits === 1 ? '' : 's'} = ${adcTime(sarTime)}.`;
  return {
    input,
    lsb,
    steps,
    code,
    binary,
    vout,
    error,
    fullScale: (2 ** bits - 1) * lsb,
    resolutionPct: 100 / 2 ** bits,
    sarTime,
    counterWorstClocks: 2 ** bits - 1,
    flashComparators: 2 ** bits - 1,
    answer,
  };
}
