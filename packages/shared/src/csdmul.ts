/**
 * Canonical signed digit (CSD) form: a constant written with digits −1, 0 and 1 and no two
 * non-zero digits side by side. It has the fewest non-zero digits possible, so multiplying by the
 * constant with shifts and adders needs the fewest terms. Deterministic, no AI.
 */

export const CSD_LIMITS = { maxConstant: 65535, maxX: 9999 } as const;

export interface CsdInput {
  constant: number;
  x: number;
}

export interface CsdTerm {
  shift: number;
  sign: 1 | -1;
  value: number;
}

export interface CsdStep {
  n: number;
  digit: -1 | 0 | 1;
  next: number;
  note: string;
}

export interface CsdResult {
  input: CsdInput;
  /** Digits, most significant first, both padded to the same length. */
  binary: number[];
  csd: number[];
  binaryTerms: CsdTerm[];
  csdTerms: CsdTerm[];
  binaryAdders: number;
  csdAdders: number;
  steps: CsdStep[];
  product: number;
  sum: string;
  answer: string;
}

export function csdShow(v: number): string {
  return String(v).replace('-', '−');
}

export function parseCsd(constant: string, x: string): { values?: CsdInput; error?: string } {
  const L = CSD_LIMITS;
  const c = constant.trim();
  if (!/^\d+$/.test(c) || Number(c) < 1 || Number(c) > L.maxConstant) return { error: `The constant is a whole number from 1 to ${L.maxConstant}.` };
  const t = x.trim().replace('−', '-');
  if (!/^-?\d+$/.test(t) || Math.abs(Number(t)) > L.maxX) return { error: `x is a whole number from −${L.maxX} to ${L.maxX}.` };
  return { values: { constant: Number(c), x: Number(t) || 0 } };
}

const terms = (digits: readonly number[], x: number): CsdTerm[] =>
  digits.flatMap((d, i) => {
    const shift = digits.length - 1 - i;
    return d === 0 ? [] : [{ shift, sign: d > 0 ? (1 as const) : (-1 as const), value: d * x * 2 ** shift + 0 }];
  });

export function solveCsd(input: CsdInput): CsdResult {
  const s = csdShow;
  const { constant, x } = input;
  const steps: CsdStep[] = [];
  const low: number[] = [];
  let n = constant;
  while (n > 0) {
    const digit = n % 2 === 0 ? 0 : n % 4 === 1 ? 1 : -1;
    const next = (n - digit) / 2;
    steps.push({
      n,
      digit,
      next,
      note: digit === 0 ? `${n} is even: digit 0, and ${n}/2 = ${next}.` : digit === 1 ? `${n} leaves 1 when divided by 4: digit 1, and (${n} − 1)/2 = ${next}.` : `${n} leaves 3 when divided by 4: digit −1, and (${n} + 1)/2 = ${next}.`,
    });
    low.push(digit);
    n = next;
  }
  const csd = low.reverse();
  const bits = constant.toString(2).split('').map(Number);
  const binary = [...Array<number>(csd.length - bits.length).fill(0), ...bits];
  const binaryTerms = terms(binary, x);
  const csdTerms = terms(csd, x);
  const sum = csdTerms.map((t, i) => `${t.sign < 0 ? (i ? ' − ' : '−') : i ? ' + ' : ''}${t.shift ? `(x << ${t.shift})` : 'x'}`).join('');
  const [a, b] = [binaryTerms.length - 1, csdTerms.length - 1];
  return {
    input,
    binary,
    csd,
    binaryTerms,
    csdTerms,
    binaryAdders: a,
    csdAdders: b,
    steps,
    product: constant * x + 0,
    sum,
    answer: `${constant}x = ${sum}: ${b} adder${b === 1 ? '' : 's'}${a === b ? ', the same as plain binary' : ` instead of ${a}`}. For x = ${s(x)} that is ${s(constant * x + 0)}.`,
  };
}
