/**
 * Buckingham π theorem (dimensional analysis).
 * n variables whose dimensions (powers of M, L, T, Θ) span a rank-r matrix form n − r dimensionless groups.
 * Choose r repeating variables that are dimensionally independent (not the dependent variable, which is
 * listed first). Each other variable X gives π = X · R1^a1 · … · Rr^ar, with the exponents found from
 * "every dimension cancels": a linear system solved exactly in fractions. Deterministic, no AI.
 */

export const BUCKINGHAM_LIMITS = { minVars: 2, maxVars: 10, maxName: 8, maxPower: 9 } as const;

export const BUCKINGHAM_DIMS = ['M', 'L', 'T', 'Θ'] as const;

/** A small exact fraction (numerator, positive denominator). */
export interface BuckinghamFrac {
  n: number;
  d: number;
}

const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
};
const fr = (n: number, d = 1): BuckinghamFrac => {
  if (d < 0) [n, d] = [-n, -d];
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
};
const fsub = (a: BuckinghamFrac, b: BuckinghamFrac) => fr(a.n * b.d - b.n * a.d, a.d * b.d);
const fmul = (a: BuckinghamFrac, b: BuckinghamFrac) => fr(a.n * b.n, a.d * b.d);
const fdiv = (a: BuckinghamFrac, b: BuckinghamFrac) => fr(a.n * b.d, a.d * b.n);
const isZero = (a: BuckinghamFrac) => a.n === 0;

export interface BuckinghamVar {
  name: string;
  /** Powers of M, L, T, Θ. */
  dims: [number, number, number, number];
}

export interface BuckinghamInput {
  vars: BuckinghamVar[];
  /** Names of the repeating variables, or empty to choose them automatically. */
  repeating: string[];
}

export interface BuckinghamGroup {
  /** The non-repeating variable this group is built on. */
  base: string;
  /** Exponent of each repeating variable, in the order of `repeating`. */
  exps: BuckinghamFrac[];
  text: string;
}

export interface BuckinghamResult {
  input: BuckinghamInput;
  /** Dimensions that appear at all. */
  usedDims: string[];
  rank: number;
  repeating: string[];
  auto: boolean;
  groups: BuckinghamGroup[];
  steps: string[];
  answer: string;
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** "M L⁻¹ T⁻²" for a dimension vector, "1" when dimensionless. */
export function buckinghamDimText(d: readonly number[]): string {
  const parts = d.flatMap((p, i) => (p === 0 ? [] : [`${BUCKINGHAM_DIMS[i]}${p === 1 ? '' : String(p).replace(/./g, (ch) => SUP[ch] ?? ch)}`]));
  return parts.length ? parts.join(' ') : '1';
}

/** A power for display: x, x², x^(1/2). */
function pow(name: string, e: BuckinghamFrac): string {
  if (e.d === 1) return e.n === 1 ? name : `${name}${String(e.n).replace(/./g, (ch) => SUP[ch] ?? ch)}`;
  return `${name}^(${e.n}/${e.d})`;
}

/** A group as a fraction: F/(ρ V² D²). */
export function buckinghamGroupText(base: string, names: string[], exps: BuckinghamFrac[]): string {
  const num = [base];
  const den: string[] = [];
  names.forEach((nm, i) => {
    const e = exps[i]!;
    if (e.n > 0) num.push(pow(nm, e));
    else if (e.n < 0) den.push(pow(nm, fr(-e.n, e.d)));
  });
  const top = num.join(' ');
  if (!den.length) return top;
  return `${num.length > 1 ? `(${top})` : top}/${den.length > 1 ? `(${den.join(' ')})` : den[0]}`;
}

/** Rank of a matrix of fractions (rows × cols) by Gaussian elimination. */
function rankOf(rows: BuckinghamFrac[][]): number {
  const m = rows.map((r) => r.slice());
  const cols = m[0]?.length ?? 0;
  let rank = 0;
  for (let c = 0; c < cols && rank < m.length; c++) {
    const piv = m.findIndex((r, i) => i >= rank && !isZero(r[c]!));
    if (piv < 0) continue;
    [m[rank], m[piv]] = [m[piv]!, m[rank]!];
    for (let i = 0; i < m.length; i++) {
      if (i === rank || isZero(m[i]![c]!)) continue;
      const f = fdiv(m[i]![c]!, m[rank]![c]!);
      m[i] = m[i]!.map((v, j) => fsub(v, fmul(f, m[rank]![j]!)));
    }
    rank++;
  }
  return rank;
}

/** Solve A a = b (A has full column rank, b in its column space) exactly. */
function solveExact(a: BuckinghamFrac[][], b: BuckinghamFrac[]): BuckinghamFrac[] {
  const k = a[0]!.length;
  const m = a.map((r, i) => [...r, b[i]!]);
  let row = 0;
  const pivCol: number[] = [];
  for (let c = 0; c < k; c++) {
    const piv = m.findIndex((r, i) => i >= row && !isZero(r[c]!));
    if (piv < 0) continue;
    [m[row], m[piv]] = [m[piv]!, m[row]!];
    const p = m[row]![c]!;
    m[row] = m[row]!.map((v) => fdiv(v, p));
    for (let i = 0; i < m.length; i++) {
      if (i === row || isZero(m[i]![c]!)) continue;
      const f = m[i]![c]!;
      m[i] = m[i]!.map((v, j) => fsub(v, fmul(f, m[row]![j]!)));
    }
    pivCol.push(c);
    row++;
  }
  const out: BuckinghamFrac[] = Array.from({ length: k }, () => fr(0));
  pivCol.forEach((c, i) => (out[c] = m[i]![k]!));
  return out;
}

export function parseBuckingham(varsText: string, repeatingText: string): { values?: BuckinghamInput; error?: string } {
  const L = BUCKINGHAM_LIMITS;
  const lines = varsText
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .filter((l) => l !== '');
  if (lines.length < L.minVars || lines.length > L.maxVars) return { error: 'List 2 to 10 variables, one per line, like "F: M L T^-2".' };
  const vars: BuckinghamVar[] = [];
  for (const line of lines) {
    const m = /^([^:=\s]+)\s*[:=]\s*(.*)$/.exec(line);
    if (!m) return { error: `"${line}" needs a name, a colon and its dimensions, like "ρ: M L^-3".` };
    const name = m[1]!;
    if (name.length > L.maxName || !/^\p{L}[\p{L}\d_′']*$/u.test(name)) return { error: `"${name}" is not a usable name: start with a letter and use at most 8 letters or digits.` };
    if (vars.some((v) => v.name === name)) return { error: `"${name}" is listed twice.` };
    const dims: [number, number, number, number] = [0, 0, 0, 0];
    const body = m[2]!.trim().replace(/−/g, '-').replace(/θ/g, 'Θ').replace(/\*|·/g, ' ');
    if (body !== '1' && body !== '-' && body !== '') {
      for (const tok of body.split(/\s+/)) {
        const t = /^([MLTKΘ])(?:\^?\(?(-?\d+)\)?)?$/.exec(tok);
        if (!t) return { error: `In "${name}": "${tok}" is not a dimension. Use M, L, T and Θ (or K) with powers, like M L^-1 T^-2.` };
        const idx = t[1] === 'K' ? 3 : BUCKINGHAM_DIMS.indexOf(t[1] as 'M');
        const p = t[2] === undefined ? 1 : Number(t[2]);
        if (Math.abs(p) > L.maxPower) return { error: `In "${name}": powers must be between −9 and 9.` };
        dims[idx] = dims[idx]! + p;
      }
    } else if (body === '') return { error: `"${name}" needs its dimensions after the colon (write 1 if it has none).` };
    vars.push({ name, dims });
  }
  const repeating = repeatingText
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => s !== '');
  for (const r of repeating) {
    if (!vars.some((v) => v.name === r)) return { error: `The repeating variable "${r}" is not in the list.` };
  }
  if (new Set(repeating).size !== repeating.length) return { error: 'Each repeating variable should be named once.' };
  const all = vars.map((v) => v.dims.map((d) => fr(d)));
  const rank = rankOf(BUCKINGHAM_DIMS.map((_, i) => all.map((col) => col[i]!)));
  if (rank === 0) return { error: 'Every variable is dimensionless, so there is nothing to analyse.' };
  if (rank === vars.length) return { error: `The ${vars.length} variables are dimensionally independent (rank ${rank}), so no dimensionless group can be formed. Add the variables the problem depends on.` };
  const others = vars.slice(1).map((v) => v.dims.map((d) => fr(d)));
  if (rankOf(BUCKINGHAM_DIMS.map((_, i) => others.map((col) => col[i]!))) < rank)
    return { error: `"${vars[0]!.name}" (listed first, the dependent variable) has a dimension that the other variables cannot cancel, so it cannot be put in a dimensionless group. Add the variables it depends on.` };
  if (repeating.length) {
    if (repeating.length !== rank) return { error: `Choose exactly ${rank} repeating variables: the dimension matrix has rank ${rank}.` };
    if (repeating.includes(vars[0]!.name)) return { error: `"${vars[0]!.name}" is the dependent variable (listed first): do not repeat it.` };
    const cols = repeating.map((nm) => vars.find((v) => v.name === nm)!.dims.map((d) => fr(d)));
    if (rankOf(BUCKINGHAM_DIMS.map((_, i) => cols.map((col) => col[i]!))) < rank) return { error: `${repeating.join(', ')} are not dimensionally independent: one can be made from the others. Choose different repeating variables.` };
  }
  return { values: { vars, repeating } };
}

export function solveBuckingham(input: BuckinghamInput): BuckinghamResult {
  const { vars } = input;
  const col = (v: BuckinghamVar) => v.dims.map((d) => fr(d));
  const matrixRows = (vs: BuckinghamVar[]) => BUCKINGHAM_DIMS.map((_, i) => vs.map((v) => col(v)[i]!));
  const rank = rankOf(matrixRows(vars));
  const usedDims = BUCKINGHAM_DIMS.filter((_, i) => vars.some((v) => v.dims[i] !== 0));
  let repeating = input.repeating;
  const auto = repeating.length === 0;
  if (auto) {
    // Greedy: last variables first (geometry, velocity and density are usually listed after the dependent one).
    const chosen: BuckinghamVar[] = [];
    for (const v of vars.slice(1).reverse()) {
      if (chosen.length === rank) break;
      if (rankOf(matrixRows([...chosen, v])) > chosen.length) chosen.push(v);
    }
    repeating = vars.filter((v) => chosen.includes(v)).map((v) => v.name);
  }
  const rep = repeating.map((nm) => vars.find((v) => v.name === nm)!);
  const A = BUCKINGHAM_DIMS.map((_, i) => rep.map((v) => col(v)[i]!));
  const groups: BuckinghamGroup[] = vars
    .filter((v) => !repeating.includes(v.name))
    .map((x) => {
      const b = col(x).map((f) => fr(-f.n, f.d));
      const exps = solveExact(A, b);
      return { base: x.name, exps, text: buckinghamGroupText(x.name, repeating, exps) };
    });
  const n = vars.length;
  const steps = [
    `Dimensions: ${vars.map((v) => `${v.name} [${buckinghamDimText(v.dims)}]`).join(', ')}.`,
    `${n} variables, and the dimension matrix (${usedDims.join(', ')}) has rank ${rank}, so there are ${n} − ${rank} = ${n - rank} π group${n - rank === 1 ? '' : 's'}.`,
    `Repeating variables${auto ? ' (chosen automatically)' : ''}: ${repeating.join(', ')}. Together they hold every dimension used, and none can be made from the others.`,
    ...groups.map((g, i) => {
      const terms = repeating.map((nm, j) => (g.exps[j]!.d === 1 ? `${nm}^${buckinghamFrac(g.exps[j]!)}` : `${nm}^(${buckinghamFrac(g.exps[j]!)})`)).join(' ');
      return `π${i + 1} = ${g.base} · ${terms}: setting each power of ${usedDims.join(', ')} to zero gives ${repeating.map((nm, j) => `${nm}: ${buckinghamFrac(g.exps[j]!)}`).join(', ')}, so π${i + 1} = ${g.text}.`;
    }),
    groups.length > 1 ? `So ${groups[0]!.text} = φ(${groups.slice(1).map((g) => g.text).join(', ')}).` : `So ${groups[0]!.text} is a constant.`,
  ];
  const answer = `${n - rank} π group${n - rank === 1 ? '' : 's'}: ${groups.map((g, i) => `π${i + 1} = ${g.text}`).join(', ')}.`;
  return { input, usedDims: [...usedDims], rank, repeating, auto, groups, steps, answer };
}

/** A fraction for working text, with the true minus sign: −2, 1/2. */
export function buckinghamFrac(f: BuckinghamFrac): string {
  const t = f.d === 1 ? String(f.n) : `${f.n}/${f.d}`;
  return t.replace('-', '−');
}

/** Exponent as a number (for practice answers). */
export function buckinghamFracValue(f: BuckinghamFrac): number {
  return f.n / f.d;
}
