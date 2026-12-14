/**
 * Digital-to-analog converters feeding an inverting op-amp (ideal: virtual ground, no saturation).
 * Bits b1 (MSB) … bn (LSB), code D = Σ bk·2^(n−k).
 *   R-2R ladder: bit k's branch carries Vref / (2^k·R) when switched to the op-amp, so
 *     I = (Vref/R)·D/2^n and Vout = −Rf·I = −Vref·(Rf/R)·D/2^n.
 *   Binary-weighted resistors: bit k goes through 2^(k−1)·R, carrying Vref / (2^(k−1)·R), so
 *     Vout = −Vref·(Rf/R)·2D/2^n (twice the ladder's output for the same R and Rf).
 * Step (1 LSB) is the output for D = 1; full scale is the output for D = 2^n − 1.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const DAC_LIMITS = { minBits: 2, maxBits: 12, maxV: 100, maxR: 1e6 } as const;

export type DacType = 'r2r' | 'weighted';

export interface DacInput {
  type: DacType;
  /** Bits as typed, MSB first. */
  bits: string;
  vref: number;
  /** Ladder or MSB resistor R (kΩ). */
  r: number;
  /** Feedback resistor (kΩ). */
  rf: number;
}

export interface DacBit {
  /** 1 = MSB. */
  k: number;
  on: boolean;
  /** Place value 2^(n−k). */
  weight: number;
  /** Resistance in this bit's branch (kΩ). */
  resistance: number;
  /** Branch current when on (mA, since V / kΩ). */
  current: number;
  /** Contribution to Vout (V). */
  vout: number;
}

export interface DacResult {
  input: DacInput;
  n: number;
  code: number;
  maxCode: number;
  vout: number;
  step: number;
  fullScale: number;
  /** Percentage resolution, 100 / (2^n − 1). */
  resolutionPct: number;
  /** Total current into the virtual ground (mA). */
  current: number;
  bitRows: DacBit[];
  /** Largest resistor ÷ smallest resistor. */
  spread: number;
  answer: string;
}

export function parseDac(type: DacType, bitsT: string, vrefT: string, rT: string, rfT: string): { values?: DacInput; error?: string } {
  const L = DAC_LIMITS;
  const bits = bitsT.replace(/\s+/g, '');
  if (!/^[01]+$/.test(bits)) return { error: 'Enter the digital input as 1s and 0s, such as 1011.' };
  if (bits.length < L.minBits || bits.length > L.maxBits) return { error: 'Use 2 to 12 bits.' };
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const vref = n(vrefT);
  if (!Number.isFinite(vref) || vref === 0 || Math.abs(vref) > L.maxV) return { error: 'The reference voltage must be between −100 V and 100 V, and not 0.' };
  const r = n(rT);
  if (!Number.isFinite(r) || r <= 0 || r > L.maxR) return { error: 'R must be above 0 and at most 1,000,000 kΩ.' };
  const rf = n(rfT);
  if (!Number.isFinite(rf) || rf <= 0 || rf > L.maxR) return { error: 'Rf must be above 0 and at most 1,000,000 kΩ.' };
  return { values: { type, bits, vref, r, rf } };
}

/** Output voltage for a code D on an n-bit converter. */
export function dacOutput(type: DacType, n: number, code: number, vref: number, r: number, rf: number): number {
  return (-vref * (rf / r) * code * (type === 'weighted' ? 2 : 1)) / 2 ** n;
}

export function solveDac(input: DacInput): DacResult {
  const { type, bits, vref, r, rf } = input;
  const n = bits.length;
  const code = parseInt(bits, 2);
  const maxCode = 2 ** n - 1;
  const bitRows: DacBit[] = bits.split('').map((ch, i) => {
    const k = i + 1;
    const resistance = type === 'r2r' ? 2 * r : 2 ** (k - 1) * r;
    const current = type === 'r2r' ? vref / (2 ** k * r) : vref / (2 ** (k - 1) * r);
    const on = ch === '1';
    return { k, on, weight: 2 ** (n - k), resistance, current, vout: on ? -rf * current : 0 };
  });
  const current = bitRows.reduce((s, b) => s + (b.on ? b.current : 0), 0);
  const vout = dacOutput(type, n, code, vref, r, rf);
  const step = Math.abs(dacOutput(type, n, 1, vref, r, rf));
  const fullScale = dacOutput(type, n, maxCode, vref, r, rf);
  const resolutionPct = 100 / maxCode;
  const spread = type === 'r2r' ? 2 : 2 ** (n - 1);
  const answer = `${bits} = ${code} of ${maxCode}: Vout = ${sig4(vout)} V. Step ${sig4(step)} V, full scale ${sig4(fullScale)} V, resolution ${sig4(resolutionPct)} % of full scale.`;
  return { input, n, code, maxCode, vout, step, fullScale, resolutionPct, current, bitRows, spread, answer };
}
