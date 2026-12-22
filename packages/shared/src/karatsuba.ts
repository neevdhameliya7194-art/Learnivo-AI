/**
 * Karatsuba multiplication: split both numbers, make three smaller products instead of four, and
 * put them together again. Follows every call and counts digit products against the school method.
 * Deterministic, no AI.
 */

export const KARATSUBA_LIMITS = { maxDigits: 7 } as const;

export interface KaratsubaInput {
  x: number;
  y: number;
}

export interface KaratsubaCall {
  depth: number;
  /** Which product of the caller this is: whole, high, low or sums. */
  role: 'whole' | 'high' | 'low' | 'sums';
  x: number;
  y: number;
  product: number;
  /** Digits cut off on the right, or 0 when the numbers are multiplied directly. */
  m: number;
  a: number;
  b: number;
  c: number;
  d: number;
  z2: number;
  z0: number;
  /** (a + b)(c + d) */
  mixed: number;
  z1: number;
  note: string;
}

export interface KaratsubaResult {
  input: KaratsubaInput;
  product: number;
  /** Every call that splits its numbers, in the order they are started. */
  calls: KaratsubaCall[];
  /** Products of two single digits, leaving out those with a 0. */
  digitProducts: number;
  /** The same count for the school method: digits of x times digits of y, zeros left out. */
  school: number;
  lines: string[];
  answer: string;
}

const digits = (n: number) => String(n).length;
/** Digits other than 0: a product with a 0 is free in both methods. */
const solid = (n: number) => String(n).replace(/0/g, '').length;

export function parseKaratsuba(f: { x: string; y: string }): { values?: KaratsubaInput; error?: string } {
  const L = KARATSUBA_LIMITS;
  const out: number[] = [];
  for (const [name, text] of [['first', f.x], ['second', f.y]] as const) {
    const t = text.replace(/[\s,]/g, '');
    if (!/^\d+$/.test(t)) return { error: `The ${name} number must be a whole number, 0 or more.` };
    if (t.replace(/^0+(?=\d)/, '').length > L.maxDigits) return { error: `Keep the ${name} number to ${L.maxDigits} digits.` };
    out.push(Number(t));
  }
  if (out.every((n) => n < 10)) return { error: 'Both numbers have one digit, so there is nothing to split. Make at least one of them longer.' };
  return { values: { x: out[0]!, y: out[1]! } };
}

/** Digit products for two numbers of n digits: 3 for each halving against 4, when n is a power of 2. */
export const karatsubaGrowth = (n: number): { karatsuba: number; school: number } => ({ karatsuba: Math.round(3 ** Math.log2(n)), school: n * n });

export function solveKaratsuba(input: KaratsubaInput): KaratsubaResult {
  const calls: KaratsubaCall[] = [];
  let digitProducts = 0;
  const go = (x: number, y: number, depth: number, role: KaratsubaCall['role']): number => {
    if (x === 0 || y === 0) return 0;
    if (x < 10 && y < 10) {
      digitProducts++;
      return x * y;
    }
    const m = Math.floor(Math.max(digits(x), digits(y)) / 2);
    const cut = 10 ** m;
    const [a, b, c, d] = [Math.floor(x / cut), x % cut, Math.floor(y / cut), y % cut];
    const call: KaratsubaCall = { depth, role, x, y, product: 0, m, a, b, c, d, z2: 0, z0: 0, mixed: 0, z1: 0, note: '' };
    calls.push(call);
    call.z2 = go(a, c, depth + 1, 'high');
    call.z0 = go(b, d, depth + 1, 'low');
    call.mixed = go(a + b, c + d, depth + 1, 'sums');
    call.z1 = call.mixed - call.z2 - call.z0;
    call.product = call.z2 * cut * cut + call.z1 * cut + call.z0;
    call.note = `${x} × ${y}: cut off ${m} digit${m === 1 ? '' : 's'}, so a = ${a}, b = ${b}, c = ${c}, d = ${d}. ac = ${call.z2}, bd = ${call.z0}, (a + b)(c + d) = ${a + b} × ${c + d} = ${call.mixed}. Middle: ${call.mixed} − ${call.z2} − ${call.z0} = ${call.z1}.`;
    return call.product;
  };
  const { x, y } = input;
  const product = go(x, y, 0, 'whole');
  const school = solid(x) * solid(y);
  const first = calls[0];
  const zeros = (n: number) => '0'.repeat(n);
  const verdict = digitProducts < school ? `${school - digitProducts} fewer than` : digitProducts === school ? 'the same as' : `${digitProducts - school} more than`;
  return {
    input,
    product,
    calls,
    digitProducts,
    school,
    lines: [
      ...(first ? [`${x} × ${y} = ac·10${'²'.repeat(first.m === 1 ? 1 : 0) || `^${2 * first.m}`} + middle·10${first.m === 1 ? '' : `^${first.m}`} + bd = ${first.z2}${zeros(first.z2 ? 2 * first.m : 0)} + ${first.z1}${zeros(first.z1 ? first.m : 0)} + ${first.z0} = ${product}.`] : []),
      `Digit products used: ${digitProducts}, ${verdict} the ${school} of the school method (${solid(x)} × ${solid(y)}). Products with a 0 are not counted in either.`,
      ...(digitProducts >= school ? ['Here the sums a + b and c + d bring in extra digit products, and that eats up the saving. It pays off for long numbers.'] : []),
      `Doubling the length makes the school method 4 times as long but Karatsuba only 3 times. For 1024 digits that is ${karatsubaGrowth(1024).school} against ${karatsubaGrowth(1024).karatsuba} digit products, if no sum gains a digit.`,
    ],
    answer: `${x} × ${y} = ${product}. Karatsuba used ${digitProducts} product${digitProducts === 1 ? '' : 's'} of single digits, ${verdict} the school method’s ${school}.`,
  };
}
