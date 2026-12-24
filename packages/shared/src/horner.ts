/**
 * Horner's rule and synthetic division.
 * For p(x) = a₀xⁿ + a₁xⁿ⁻¹ + … + aₙ and a number c:
 *   b₀ = a₀,  bᵢ = aᵢ + c × bᵢ₋₁
 * The last b is p(c), which is also the remainder when p(x) is divided by (x − c)
 * (remainder theorem); the b's before it are the coefficients of the quotient.
 * It needs n multiplications, against n(n + 1)/2 when every power is built up separately.
 * Deterministic, no AI.
 */

export const HORNER_LIMITS = { minCoefficients: 2, maxCoefficients: 6, maxCoefficient: 99, maxX: 10 } as const;

export interface HornerInput {
  /** Coefficients from the highest power down to the constant. */
  coefficients: number[];
  /** The value of x; the divisor is (x − c). */
  c: number;
}

export interface HornerResult {
  input: HornerInput;
  degree: number;
  /** c × the previous bottom-row number, one for each coefficient after the first. */
  products: number[];
  /** The bottom row: quotient coefficients followed by the remainder. */
  bottom: number[];
  quotient: number[];
  /** p(c), the remainder. */
  value: number;
  isRoot: boolean;
  multiplications: number;
  /** Multiplications when each power of x is built up separately. */
  naive: number;
  polynomial: string;
  quotientText: string;
  divisor: string;
  steps: string[];
  answer: string;
}

const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** Rounding noise such as 0.30000000000000004 removed. */
function tidy(v: number): number {
  const r = Number(v.toFixed(9));
  return r === 0 ? 0 : r;
}

/** Whole numbers in full, others to 4 significant figures, with a proper minus sign. */
export function hornerShow(v: number): string {
  const t = tidy(v);
  const n = Number.isInteger(t) ? t : Number(t.toPrecision(4));
  return String(n).replace('-', '−');
}

/** A polynomial as text, such as 2x³ − 6x² + 2x − 1, from coefficients highest power first. */
export function hornerPoly(coefficients: number[]): string {
  const n = coefficients.length - 1;
  let out = '';
  coefficients.forEach((raw, i) => {
    const a = tidy(raw);
    if (a === 0) return;
    const power = n - i;
    const size = Math.abs(a);
    const x = power === 0 ? '' : power === 1 ? 'x' : `x${SUPER[power]}`;
    const body = `${size === 1 && power > 0 ? '' : hornerShow(size)}${x}`;
    out += out === '' ? `${a < 0 ? '−' : ''}${body}` : ` ${a < 0 ? '−' : '+'} ${body}`;
  });
  return out === '' ? '0' : out;
}

const NUMBER = /^[-−]?(\d+\.?\d*|\.\d+)$/;

export function parseHorner(coefficientText: string, xText: string): { values?: HornerInput; error?: string } {
  const L = HORNER_LIMITS;
  const tokens = coefficientText
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (tokens.length < L.minCoefficients || tokens.length > L.maxCoefficients) return { error: `Type ${L.minCoefficients} to ${L.maxCoefficients} coefficients from the highest power down to the constant, such as 2 −6 2 −1. Type 0 for a missing power.` };
  const coefficients: number[] = [];
  for (const t of tokens) {
    if (!NUMBER.test(t)) return { error: `"${t}" is not a number. Use coefficients such as 2, −6 or 0.5.` };
    const v = Number(t.replace('−', '-'));
    if (Math.abs(v) > L.maxCoefficient) return { error: `Keep every coefficient between −${L.maxCoefficient} and ${L.maxCoefficient}.` };
    coefficients.push(v === 0 ? 0 : v);
  }
  if (coefficients[0] === 0) return { error: 'The first coefficient belongs to the highest power, so it cannot be 0.' };
  const xt = xText.trim();
  if (!NUMBER.test(xt) || Math.abs(Number(xt.replace('−', '-'))) > L.maxX) return { error: `Type the value of x as a number between −${L.maxX} and ${L.maxX}, such as 3 or −0.5.` };
  const c = Number(xt.replace('−', '-'));
  return { values: { coefficients, c: c === 0 ? 0 : c } };
}

export function solveHorner(input: HornerInput): HornerResult {
  const { coefficients: a, c } = input;
  const degree = a.length - 1;
  const bottom: number[] = [a[0]!];
  const products: number[] = [];
  const steps: string[] = [`Bring down the first coefficient: ${hornerShow(a[0]!)}.`];
  for (let i = 1; i <= degree; i++) {
    const product = tidy(c * bottom[i - 1]!);
    const sum = tidy(a[i]! + product);
    products.push(product);
    bottom.push(sum);
    steps.push(`${hornerShow(bottom[i - 1]!)} × ${c < 0 ? `(${hornerShow(c)})` : hornerShow(c)} = ${hornerShow(product)}; ${hornerShow(a[i]!)} + ${product < 0 ? `(${hornerShow(product)})` : hornerShow(product)} = ${hornerShow(sum)}.`);
  }
  const value = bottom[degree]!;
  const quotient = bottom.slice(0, degree);
  const isRoot = value === 0;
  const naive = (degree * (degree + 1)) / 2;
  const polynomial = hornerPoly(a);
  const quotientText = hornerPoly(quotient);
  const divisor = c === 0 ? 'x' : c < 0 ? `(x + ${hornerShow(-c)})` : `(x − ${hornerShow(c)})`;
  steps.push(`The last number, ${hornerShow(value)}, is p(${hornerShow(c)}) and the remainder; the numbers before it are the quotient ${quotientText}.`);
  const times = `Horner’s rule used ${degree} ${degree === 1 ? 'multiplication' : 'multiplications'}${naive > degree ? `; building each power separately needs ${naive}` : ''}.`;
  const answer = isRoot
    ? `p(${hornerShow(c)}) = 0 for p(x) = ${polynomial}, so ${hornerShow(c)} is a root and ${divisor} is a factor: the quotient is ${quotientText} with no remainder. ${times}`
    : `p(${hornerShow(c)}) = ${hornerShow(value)} for p(x) = ${polynomial}. Dividing by ${divisor} gives the quotient ${quotientText} and the remainder ${hornerShow(value)}. ${times}`;
  return { input, degree, products, bottom, quotient, value, isRoot, multiplications: degree, naive, polynomial, quotientText, divisor, steps, answer };
}
