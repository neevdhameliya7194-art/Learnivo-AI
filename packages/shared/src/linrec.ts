/**
 * Second-order linear homogeneous recurrences with constant coefficients,
 * aₙ = c1·aₙ₋₁ + c2·aₙ₋₂, solved by the characteristic equation r² − c1·r − c2 = 0:
 * distinct real roots, a repeated root or complex roots, the constants from a0 and a1,
 * the closed form and the terms checked against the recurrence. Deterministic, no AI.
 */

export interface LinRecInput {
  c1: number;
  c2: number;
  a0: number;
  a1: number;
  /** Last term to list, 1 to 40. */
  n: number;
}

export type LinRecCase = 'distinct' | 'repeated' | 'complex';

export interface LinRecResult {
  input: LinRecInput;
  kind: LinRecCase;
  disc: number;
  /** Real roots (one for a repeated root); for complex roots the modulus and angle. */
  roots: number[];
  rho?: number;
  theta?: number;
  A: number;
  B: number;
  /** a0 … an from the recurrence itself. */
  terms: number[];
  /** a0 … an from the closed form. */
  closed: number[];
  formula: string;
  answer: string;
  lines: string[];
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** Four significant figures, "−" for negatives; whole numbers below 10¹⁵ in full; very large values as × 10ⁿ. */
export const showLinRec = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-9) return '0';
  const sign = x < 0 ? '−' : '';
  const a = Math.abs(x);
  if (Math.abs(a - Math.round(a)) < 1e-9 * Math.max(1, a) && a < 1e15) return sign + Math.round(a).toLocaleString('en-US');
  if (a >= 1e6 || a < 1e-4) {
    const [m, e] = a.toExponential(3).split('e');
    return `${sign}${Number(m)} × 10${String(Number(e)).split('').map((ch) => SUP[ch]).join('')}`;
  }
  return sign + String(Number(a.toPrecision(4)));
};

const num = (text: string) => {
  const t = text.trim().replace(/−/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseLinRec(c1Text: string, c2Text: string, a0Text: string, a1Text: string, nText: string): { values?: LinRecInput; error?: string } {
  const read = (text: string, name: string): number | string => {
    if (text.trim() === '') return `Type ${name}.`;
    const v = num(text);
    if (Number.isNaN(v)) return `${name}: "${text.trim()}" is not a number.`;
    return Math.abs(v) > 1000 ? `${name} must be between −1000 and 1000.` : v;
  };
  const c1 = read(c1Text, 'c1');
  if (typeof c1 === 'string') return { error: c1 };
  const c2 = read(c2Text, 'c2');
  if (typeof c2 === 'string') return { error: c2 };
  if (c2 === 0) return { error: 'c2 must not be 0: then the recurrence is first order and aₙ = a0·c1ⁿ.' };
  const a0 = read(a0Text, 'a0');
  if (typeof a0 === 'string') return { error: a0 };
  const a1 = read(a1Text, 'a1');
  if (typeof a1 === 'string') return { error: a1 };
  const nt = nText.trim();
  if (!/^\d+$/.test(nt) || Number(nt) < 1 || Number(nt) > 40) return { error: 'List the terms up to n = 1 to 40 (a whole number).' };
  return { values: { c1, c2, a0, a1, n: Number(nt) } };
}

const near = (x: number, y: number) => Math.abs(x - y) < 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));

export function solveLinRec(input: LinRecInput): LinRecResult {
  const { c1, c2, a0, a1, n } = input;
  const s = showLinRec;
  const disc = c1 * c1 + 4 * c2;
  const terms = [a0, a1];
  for (let k = 2; k <= n; k++) terms.push(c1 * terms[k - 1]! + c2 * terms[k - 2]!);
  terms.length = n + 1;
  const signed = (x: number) => (x < 0 ? `− ${s(-x)}` : `+ ${s(x)}`);
  const pow = (base: number) => (base < 0 ? `(${s(base)})ⁿ` : `${s(base)}ⁿ`);
  const eq = `r² ${signed(-c1)}r ${signed(-c2)} = 0`.replace('+ 1r', '+ r').replace('− 1r', '− r');
  const lines = [`Characteristic equation: try aₙ = rⁿ, divide by rⁿ⁻², and get ${eq}.`];
  let kind: LinRecCase;
  let roots: number[];
  let A: number;
  let B: number;
  let rho: number | undefined;
  let theta: number | undefined;
  let at: (k: number) => number;
  let formula: string;
  const surd = Number.isInteger(c1) && Number.isInteger(disc) && disc > 0 && !Number.isInteger(Math.sqrt(disc)) ? ` (${s(c1)} ± √${disc})/2` : '';
  if (disc > 1e-12 && !near(disc, 0)) {
    kind = 'distinct';
    const r1 = (c1 + Math.sqrt(disc)) / 2;
    const r2 = (c1 - Math.sqrt(disc)) / 2;
    roots = [r1, r2];
    B = (a1 - a0 * r1) / (r2 - r1);
    A = a0 - B;
    at = (k) => A * r1 ** k + B * r2 ** k;
    formula = `aₙ = ${s(A)}·${pow(r1)} ${signed(B)}·${pow(r2)}`;
    lines.push(
      `Discriminant c1² + 4c2 = ${s(disc)} > 0, so two distinct real roots${surd}: r1 = ${s(r1)}, r2 = ${s(r2)}.`,
      `General solution: aₙ = A·r1ⁿ + B·r2ⁿ.`,
      `From a0: A + B = ${s(a0)}. From a1: ${s(r1)}A ${signed(r2)}B = ${s(a1)}. So B = (a1 − a0·r1)/(r2 − r1) = ${s(B)} and A = ${s(A)}.`,
    );
  } else if (disc >= -1e-12 || near(disc, 0)) {
    kind = 'repeated';
    const r = c1 / 2;
    roots = [r];
    A = a0;
    B = a1 / r - a0;
    at = (k) => (A + B * k) * r ** k;
    formula = `aₙ = (${s(A)} ${signed(B)}n)·${pow(r)}`;
    lines.push(
      `Discriminant c1² + 4c2 = 0, so one repeated root r = c1/2 = ${s(r)}.`,
      `General solution: aₙ = (A + Bn)·rⁿ: the extra factor n gives a second independent solution.`,
      `From a0: A = ${s(a0)}. From a1: (A + B)·${s(r)} = ${s(a1)}, so B = a1/r − A = ${s(B)}.`,
    );
  } else {
    kind = 'complex';
    rho = Math.sqrt(-c2);
    theta = Math.acos(Math.max(-1, Math.min(1, c1 / (2 * rho))));
    const re = c1 / 2;
    const im = Math.sqrt(-disc) / 2;
    roots = [];
    A = a0;
    B = (a1 / rho - a0 * Math.cos(theta)) / Math.sin(theta);
    const th = theta;
    const rh = rho;
    at = (k) => rh ** k * (A * Math.cos(k * th) + B * Math.sin(k * th));
    const deg = (theta * 180) / Math.PI;
    formula = `aₙ = ${near(rho, 1) ? '' : `${s(rho)}ⁿ·`}(${s(A)}·cos ${s(deg)}°n ${signed(B)}·sin ${s(deg)}°n)`;
    lines.push(
      `Discriminant c1² + 4c2 = ${s(disc)} < 0, so complex roots r = ${s(re)} ± ${s(im)}i, with modulus ρ = √(−c2) = ${s(rho)} and angle θ = ${s(deg)}° (cos θ = c1/(2ρ)).`,
      `General solution in real form: aₙ = ρⁿ(A·cos nθ + B·sin nθ).`,
      `From a0: A = ${s(a0)}. From a1: ρ(A cos θ + B sin θ) = ${s(a1)}, so B = ${s(B)}.`,
    );
  }
  const closed = terms.map((_, k) => at(k));
  const worst = Math.max(...terms.map((t, k) => Math.abs(t - closed[k]!) / Math.max(1, Math.abs(t))));
  lines.push(
    `Closed form: ${formula}.`,
    `Check: the closed form matches the recurrence for every term up to a${toSub(n)}${worst < 1e-6 ? '' : ` (largest relative gap ${s(worst)}, from rounding)`}, and a${toSub(n)} = ${s(terms[n]!)}.`,
  );
  return { input, kind, disc, roots, rho, theta, A, B, terms, closed, formula, answer: `${formula}; a${toSub(n)} = ${s(terms[n]!)}`, lines };
}

const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
function toSub(k: number): string {
  return String(k)
    .split('')
    .map((ch) => SUB[ch])
    .join('');
}
