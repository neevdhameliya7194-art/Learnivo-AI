/**
 * LU decomposition without row swaps, by Doolittle (L has 1s on its diagonal) or Crout
 * (U has 1s on its diagonal): every entry of L and U with its formula, det A as the product
 * of the diagonal, and Ax = b solved by forward substitution (Ly = b) then back substitution
 * (Ux = y). Deterministic, no AI.
 */

export type LUMethod = 'doolittle' | 'crout';

export interface LUInput {
  a: number[][];
  /** Right-hand side, or undefined to factorise only. */
  b?: number[];
  method: LUMethod;
}

export interface LUStep {
  /** 0-based row and column of the entry worked out. */
  i: number;
  j: number;
  which: 'L' | 'U';
  value: number;
  text: string;
}

export interface LUResult {
  input: LUInput;
  n: number;
  L: number[][];
  U: number[][];
  steps: LUStep[];
  det: number;
  singular: boolean;
  y?: number[];
  x?: number[];
  answer: string;
  lines: string[];
}

const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
const sub = (k: number) =>
  String(k)
    .split('')
    .map((ch) => SUB[ch])
    .join('');

/** Four significant figures and "−" for negatives; tiny rounding noise shows as 0. */
export const showLU = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-10) return '0';
  const sign = x < 0 ? '−' : '';
  const a = Math.abs(x);
  if (a >= 1e6 || a < 1e-4) return sign + a.toExponential(3).replace(/\.?0+e/, 'e').replace('e+', 'e').replace('e-', 'e−');
  return sign + String(Number(a.toPrecision(4)));
};

const num = (text: string) => {
  const t = text.trim().replace(/−/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

const tiny = (x: number, scale: number) => Math.abs(x) < 1e-10 * Math.max(1, scale);

/** Factorise; returns the 0-based pivot index that was zero (and blocked the method), or the result. */
function factor(a: number[][], method: LUMethod): { L: number[][]; U: number[][]; steps: LUStep[]; zeroAt?: number } {
  const n = a.length;
  const scale = Math.max(...a.flat().map(Math.abs), 1);
  const L: number[][] = a.map((_, i) => a.map((__, j) => (i === j && method === 'doolittle' ? 1 : 0)));
  const U: number[][] = a.map((_, i) => a.map((__, j) => (i === j && method === 'crout' ? 1 : 0)));
  const steps: LUStep[] = [];
  const s = showLU;
  const paren = (x: number) => (x < 0 ? `(${s(x)})` : s(x));
  // a_ij − Σ l_is·u_sj for s < k, with the symbols and the numbers.
  const reduce = (i: number, j: number, k: number) => {
    let v = a[i]![j]!;
    const sym: string[] = [];
    const nums: string[] = [];
    for (let t = 0; t < k; t++) {
      v -= L[i]![t]! * U[t]![j]!;
      sym.push(`l${sub(i + 1)}${sub(t + 1)}u${sub(t + 1)}${sub(j + 1)}`);
      nums.push(`${paren(L[i]![t]!)}·${paren(U[t]![j]!)}`);
    }
    return { v, sym: sym.length ? ` − ${sym.join(' − ')}` : '', nums: nums.length ? ` − ${nums.join(' − ')}` : '' };
  };
  for (let k = 0; k < n; k++) {
    if (method === 'doolittle') {
      for (let j = k; j < n; j++) {
        const r = reduce(k, j, k);
        U[k]![j] = tiny(r.v, scale) ? 0 : r.v;
        const name = `u${sub(k + 1)}${sub(j + 1)}`;
        steps.push({ i: k, j, which: 'U', value: U[k]![j]!, text: r.sym ? `${name} = a${sub(k + 1)}${sub(j + 1)}${r.sym} = ${s(a[k]![j]!)}${r.nums} = ${s(U[k]![j]!)}` : `${name} = a${sub(k + 1)}${sub(j + 1)} = ${s(U[k]![j]!)}` });
      }
      if (k < n - 1 && U[k]![k] === 0) return { L, U, steps, zeroAt: k };
      for (let i = k + 1; i < n; i++) {
        const r = reduce(i, k, k);
        L[i]![k] = r.v / U[k]![k]!;
        const name = `l${sub(i + 1)}${sub(k + 1)}`;
        const top = r.sym ? `(a${sub(i + 1)}${sub(k + 1)}${r.sym})` : `a${sub(i + 1)}${sub(k + 1)}`;
        const topN = r.nums ? `(${s(a[i]![k]!)}${r.nums})` : s(a[i]![k]!);
        steps.push({ i, j: k, which: 'L', value: L[i]![k]!, text: `${name} = ${top} ÷ u${sub(k + 1)}${sub(k + 1)} = ${topN} ÷ ${paren(U[k]![k]!)} = ${s(L[i]![k]!)}` });
      }
    } else {
      for (let i = k; i < n; i++) {
        const r = reduce(i, k, k);
        L[i]![k] = tiny(r.v, scale) ? 0 : r.v;
        const name = `l${sub(i + 1)}${sub(k + 1)}`;
        steps.push({ i, j: k, which: 'L', value: L[i]![k]!, text: r.sym ? `${name} = a${sub(i + 1)}${sub(k + 1)}${r.sym} = ${s(a[i]![k]!)}${r.nums} = ${s(L[i]![k]!)}` : `${name} = a${sub(i + 1)}${sub(k + 1)} = ${s(L[i]![k]!)}` });
      }
      if (k < n - 1 && L[k]![k] === 0) return { L, U, steps, zeroAt: k };
      for (let j = k + 1; j < n; j++) {
        const r = reduce(k, j, k);
        U[k]![j] = r.v / L[k]![k]!;
        const name = `u${sub(k + 1)}${sub(j + 1)}`;
        const top = r.sym ? `(a${sub(k + 1)}${sub(j + 1)}${r.sym})` : `a${sub(k + 1)}${sub(j + 1)}`;
        const topN = r.nums ? `(${s(a[k]![j]!)}${r.nums})` : s(a[k]![j]!);
        steps.push({ i: k, j, which: 'U', value: U[k]![j]!, text: `${name} = ${top} ÷ l${sub(k + 1)}${sub(k + 1)} = ${topN} ÷ ${paren(L[k]![k]!)} = ${s(U[k]![j]!)}` });
      }
    }
  }
  return { L, U, steps };
}

export function parseLU(matrixText: string, bText: string, method: LUMethod): { values?: LUInput; error?: string } {
  const rowsText = matrixText
    .replace(/−/g, '-')
    .split(/[;\n]/)
    .map((x) => x.trim())
    .filter((x) => x !== '');
  if (rowsText.length === 0) return { error: 'Type the matrix A, one row at a time, rows separated by semicolons.' };
  const a: number[][] = [];
  for (const [i, row] of rowsText.entries()) {
    const cells = row.split(/[\s,]+/).filter((x) => x !== '');
    const vals = cells.map(num);
    const bad = cells.find((_, k) => Number.isNaN(vals[k]!));
    if (bad !== undefined) return { error: `Row ${i + 1}: "${bad}" is not a number.` };
    if (vals.some((v) => Math.abs(v) > 1000)) return { error: 'Keep every entry between −1000 and 1000.' };
    a.push(vals);
  }
  const n = a.length;
  if (n < 2 || n > 4) return { error: 'A must have 2, 3 or 4 rows.' };
  const wrong = a.findIndex((r) => r.length !== n);
  if (wrong >= 0) return { error: `A must be square: row ${wrong + 1} has ${a[wrong]!.length} numbers, but there are ${n} rows.` };
  let b: number[] | undefined;
  if (bText.trim() !== '') {
    const cells = bText.replace(/−/g, '-').split(/[\s,;]+/).filter((x) => x !== '');
    const vals = cells.map(num);
    const bad = cells.find((_, k) => Number.isNaN(vals[k]!));
    if (bad !== undefined) return { error: `b: "${bad}" is not a number.` };
    if (vals.length !== n) return { error: `b needs ${n} numbers, one for each row of A (it has ${vals.length}).` };
    if (vals.some((v) => Math.abs(v) > 1000)) return { error: 'Keep every entry between −1000 and 1000.' };
    b = vals;
  }
  const f = factor(a, method);
  if (f.zeroAt !== undefined) {
    const k = f.zeroAt + 1;
    const piv = method === 'doolittle' ? `u${sub(k)}${sub(k)}` : `l${sub(k)}${sub(k)}`;
    return { error: `The pivot ${piv} is 0, so this A has no LU factorisation without row swaps. Swap two rows (PA = LU) and try again.` };
  }
  return { values: { a, b, method } };
}

export function solveLU(input: LUInput): LUResult {
  const { a, b, method } = input;
  const n = a.length;
  const s = showLU;
  const { L, U, steps } = factor(a, method);
  let det = 1;
  for (let k = 0; k < n; k++) det *= L[k]![k]! * U[k]![k]!;
  const scale = Math.max(...a.flat().map(Math.abs), 1);
  const singular = tiny(det, scale ** n);
  if (singular) det = 0;
  const diag = method === 'doolittle' ? 'U' : 'L';
  const lines = [
    method === 'doolittle'
      ? 'Doolittle: L has 1s on its diagonal. Work row by row: row k of U, then column k of L.'
      : 'Crout: U has 1s on its diagonal. Work column by column: column k of L, then row k of U.',
    `${steps.length} entries worked out, each as a minus the products already known.`,
    `det A = det L × det U = product of ${diag}'s diagonal = ${Array.from({ length: n }, (_, k) => {
      const v = method === 'doolittle' ? U[k]![k]! : L[k]![k]!;
      return v < 0 ? `(${s(v)})` : s(v);
    }).join(' × ')} = ${s(det)}.`,
  ];
  let y: number[] | undefined;
  let x: number[] | undefined;
  let answer: string;
  const name = method === 'doolittle' ? 'Doolittle' : 'Crout';
  if (b && !singular) {
    y = [];
    for (let i = 0; i < n; i++) {
      let v = b[i]!;
      for (let t = 0; t < i; t++) v -= L[i]![t]! * y[t]!;
      y.push(v / L[i]![i]!);
    }
    x = new Array<number>(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let v = y[i]!;
      for (let t = i + 1; t < n; t++) v -= U[i]![t]! * x[t]!;
      x[i] = v / U[i]![i]!;
    }
    lines.push(
      `Forward substitution, Ly = b from the top: y = (${y.map(s).join(', ')}).`,
      `Back substitution, Ux = y from the bottom: x = (${x.map(s).join(', ')}).`,
    );
    answer = `x = (${x.map(s).join(', ')}); det A = ${s(det)}`;
  } else if (b) {
    lines.push('det A = 0, so A is singular: the factorisation exists, but Ax = b has no unique solution (back substitution would divide by 0).');
    answer = `A = LU (${name}), det A = 0: no unique solution`;
  } else {
    answer = `A = LU (${name}), det A = ${s(det)}`;
  }
  return { input, n, L, U, steps, det, singular, y, x, answer, lines };
}
