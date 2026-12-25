/**
 * Flash (parallel) analog-to-digital converter. A ladder of 2^n equal resistors makes the
 * thresholds k·Vref/2^n for k = 1 … 2^n − 1; one comparator per threshold outputs 1 when
 * Vin ≥ its threshold. Together the outputs form a thermometer code, which an encoder turns
 * into n bits in a single step. A comparator may be marked as misreading, which can leave a
 * "bubble" in the thermometer: a priority encoder (highest 1) and a ones counter then differ.
 * Deterministic, no AI.
 */

export const FLASHADC_LIMITS = { minBits: 2, maxBits: 4, maxVref: 1000 } as const;

export interface FlashAdcInput {
  bits: number;
  vref: number;
  vin: number;
  /** Comparators (1 = lowest) that output the opposite of what they should. */
  wrong: number[];
}

export interface FlashAdcComparator {
  k: number;
  threshold: number;
  ideal: 0 | 1;
  out: 0 | 1;
  wrong: boolean;
}

export interface FlashAdcResult {
  input: FlashAdcInput;
  levels: number;
  lsb: number;
  /** Lowest comparator first. */
  comparators: FlashAdcComparator[];
  /** Comparator outputs written highest first, as on a thermometer. */
  thermometer: string;
  /** The code with every comparator right. */
  code: number;
  binary: string;
  /** What each kind of encoder gives from the actual outputs. */
  priorityCode: number;
  countCode: number;
  /** A 0 below a 1. */
  bubble: boolean;
  /** Input range that gives the ideal code. */
  from: number;
  to: number;
  /** Vin minus the middle of that range. */
  error: number;
  answer: string;
}

export const FLASHADC_EXAMPLES = [
  { label: '3 bits, 8 V', bits: '3', vref: '8', vin: '5.3', wrong: '' },
  { label: 'A bubble', bits: '3', vref: '8', vin: '5.3', wrong: '3' },
  { label: 'False top comparator', bits: '3', vref: '8', vin: '2.5', wrong: '7' },
  { label: '4 bits, 5 V', bits: '4', vref: '5', vin: '3.2', wrong: '' },
] as const;

export function fmtFlashAdc(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseFlashAdc(bitsText: string, vrefText: string, vinText: string, wrongText: string): { values?: FlashAdcInput; error?: string } {
  const L = FLASHADC_LIMITS;
  const number = (t: string) => (/^(\d+\.?\d*|\.\d+)$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const bits = number(bitsText);
  if (!Number.isInteger(bits) || bits < L.minBits || bits > L.maxBits) return { error: `The number of bits is a whole number from ${L.minBits} to ${L.maxBits}.` };
  const vref = number(vrefText);
  if (!(vref > 0) || vref > L.maxVref) return { error: `The reference voltage is a number above 0 and at most ${L.maxVref}, such as 8.` };
  const vin = number(vinText);
  if (!(vin >= 0) || vin > vref) return { error: `The input voltage is a number from 0 to the reference voltage (${fmtFlashAdc(vref)} V).` };
  const top = 2 ** bits - 1;
  const wrong: number[] = [];
  for (const t of wrongText.split(/[\s,]+/).filter(Boolean)) {
    const k = number(t);
    if (!Number.isInteger(k) || k < 1 || k > top) return { error: `"${t}" is not a comparator. They are numbered 1 to ${top}, lowest first.` };
    if (!wrong.includes(k)) wrong.push(k);
  }
  return { values: { bits, vref, vin, wrong: wrong.sort((a, b) => a - b) } };
}

export function solveFlashAdc(input: FlashAdcInput): FlashAdcResult {
  const { bits, vref, vin, wrong } = input;
  const levels = 2 ** bits;
  const lsb = vref / levels;
  const comparators: FlashAdcComparator[] = [];
  for (let k = 1; k < levels; k++) {
    const threshold = (k * vref) / levels;
    // The small allowance keeps an input typed exactly at a threshold (such as 0.3 of 0.8) on it.
    const ideal: 0 | 1 = vin >= threshold - vref * 1e-12 ? 1 : 0;
    const bad = wrong.includes(k);
    comparators.push({ k, threshold, ideal, out: bad ? (ideal ? 0 : 1) : ideal, wrong: bad });
  }
  const code = comparators.filter((x) => x.ideal).length;
  const countCode = comparators.filter((x) => x.out).length;
  const priorityCode = comparators.reduce((m, x) => (x.out ? x.k : m), 0);
  const bubble = countCode !== priorityCode;
  const thermometer = comparators.map((x) => x.out).reverse().join('');
  const word = (v: number) => v.toString(2).padStart(bits, '0');
  const from = code * lsb;
  const to = (code + 1) * lsb;
  const error = vin - (from + to) / 2;
  const f = fmtFlashAdc;
  const first = `${f(vin)} V becomes ${word(code)} (${code}): ${code} of the ${levels - 1} comparators should read 1, and one step is ${f(lsb)} V.`;
  let second = '';
  if (wrong.length) {
    if (bubble) second = ` The thermometer code is really ${thermometer}, with a 0 below a 1 (a bubble): a priority encoder gives ${word(priorityCode)} (${priorityCode}) and counting the 1s gives ${word(countCode)} (${countCode}).`;
    else second = ` The thermometer code is really ${thermometer}. It has no bubble, so nothing looks wrong, ${priorityCode === code ? 'and the output is still right' : `but both encoders give ${word(priorityCode)} (${priorityCode})`}.`;
  }
  return { input, levels, lsb, comparators, thermometer, code, binary: word(code), priorityCode, countCode, bubble, from, to, error, answer: first + second };
}
