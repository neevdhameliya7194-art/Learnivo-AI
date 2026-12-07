/**
 * Engineering-maths lab: linear equations by Gauss–Jordan elimination in exact fractions (solution
 * type, rank, inverse, determinant) and numerical methods (roots, integration, first-order ODEs)
 * for a typed f(x). Deterministic and offline; nothing here uses eval.
 */

// ---------- Exact fractions ----------

export interface Q {
  n: bigint;
  d: bigint;
}

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};
export function q(n: bigint | number, d: bigint | number = 1n): Q {
  let nn = BigInt(n);
  let dd = BigInt(d);
  if (dd < 0n) [nn, dd] = [-nn, -dd];
  const g = gcd(nn, dd) || 1n;
  return { n: nn / g, d: dd / g };
}
const Q0 = q(0);
const Q1 = q(1);
const add = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Q, b: Q) => q(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
const div = (a: Q, b: Q) => q(a.n * b.d, a.d * b.n);
const neg = (a: Q) => q(-a.n, a.d);
const isZero = (a: Q) => a.n === 0n;
const isOne = (a: Q) => a.n === 1n && a.d === 1n;
export const showQ = (a: Q) => (a.d === 1n ? String(a.n) : `${a.n}/${a.d}`);
const absQ = (a: Q) => (a.n < 0n ? neg(a) : a);

/** "3", "-1.25", "3/4" → an exact fraction. */
export function parseQ(text: string): Q | null {
  const m = /^([+-]?)(\d+)(?:\.(\d+))?(?:\/(\d+)(?:\.(\d+))?)?$/.exec(text.trim());
  if (!m) return null;
  const part = (whole: string, frac?: string) => q(BigInt(whole + (frac ?? '')), 10n ** BigInt(frac?.length ?? 0));
  let v = part(m[2]!, m[3]);
  if (m[4] !== undefined) {
    const den = part(m[4], m[5]);
    if (isZero(den)) return null;
    v = div(v, den);
  }
  return m[1] === '-' ? neg(v) : v;
}

// ---------- Linear systems ----------

export const LINEAR_LIMITS = { maxVars: 6, maxRows: 6, maxInverse: 5 } as const;

export interface LinearSystem {
  vars: string[];
  /** Augmented matrix: one row per equation, the last column is the right-hand side. */
  rows: Q[][];
}

function parseEquation(line: string, lineNo: number): { coeffs: Map<string, Q>; rhs: Q } | string {
  const sides = line.split('=');
  if (sides.length !== 2) return `Line ${lineNo}: an equation needs exactly one "=".`;
  const coeffs = new Map<string, Q>();
  let constant = Q0;
  for (const [si, side] of sides.entries()) {
    const text = side.replace(/\s+/g, '').replace(/−/g, '-');
    if (!text) return `Line ${lineNo}: one side of "=" is empty.`;
    const re = /([+-]?)(\d+(?:\.\d+)?(?:\/\d+)?)?\*?([A-Za-z](?:_?\d+)?)?/y;
    let pos = 0;
    while (pos < text.length) {
      re.lastIndex = pos;
      const m = re.exec(text);
      if (!m || m[0].length === 0 || (!m[2] && !m[3]) || (pos > 0 && !m[1])) return `Line ${lineNo}: could not read "${text.slice(pos, pos + 12)}". Write terms like 2x, -3y or 1/2z.`;
      let c = m[2] ? parseQ(m[2]) : Q1;
      if (!c) return `Line ${lineNo}: "${m[2]}" is not a number.`;
      if (m[1] === '-') c = neg(c);
      if (si === 1) c = neg(c); // move everything to the left side
      if (m[3]) coeffs.set(m[3], add(coeffs.get(m[3]) ?? Q0, c));
      else constant = add(constant, c);
      pos += m[0].length;
    }
  }
  return { coeffs, rhs: neg(constant) };
}

/**
 * Equations ("2x + 3y - z = 5", one per line) or an augmented matrix ("2 3 -1 5", the last number
 * of each row being the right-hand side).
 */
export function parseSystem(text: string): { system?: LinearSystem; error?: string } {
  const lines = text.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Write one equation per line, for example 2x + 3y = 8.' };
  if (lines.length > LINEAR_LIMITS.maxRows) return { error: `Use at most ${LINEAR_LIMITS.maxRows} equations.` };
  if (lines.some((l) => l.includes('='))) {
    const eqs: { coeffs: Map<string, Q>; rhs: Q }[] = [];
    for (const [i, line] of lines.entries()) {
      const e = parseEquation(line, i + 1);
      if (typeof e === 'string') return { error: e };
      eqs.push(e);
    }
    const vars = [...new Set(eqs.flatMap((e) => [...e.coeffs.keys()]))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (!vars.length) return { error: 'The equations need at least one unknown, such as x.' };
    if (vars.length > LINEAR_LIMITS.maxVars) return { error: `Use at most ${LINEAR_LIMITS.maxVars} unknowns (found ${vars.join(', ')}).` };
    return { system: { vars, rows: eqs.map((e) => [...vars.map((v) => e.coeffs.get(v) ?? Q0), e.rhs]) } };
  }
  const rows: Q[][] = [];
  for (const [i, line] of lines.entries()) {
    const cells = line.split(/[\s,|]+/).filter(Boolean).map(parseQ);
    if (cells.some((c) => c === null)) return { error: `Row ${i + 1}: use numbers such as 2, -1.5 or 3/4, or write equations with "=".` };
    rows.push(cells as Q[]);
  }
  const width = rows[0]!.length;
  if (width < 2) return { error: 'Each row needs the coefficients and then the right-hand side.' };
  if (rows.some((r) => r.length !== width)) return { error: 'Every row must have the same number of values.' };
  if (width - 1 > LINEAR_LIMITS.maxVars) return { error: `Use at most ${LINEAR_LIMITS.maxVars} unknowns.` };
  const n = width - 1;
  return { system: { vars: n <= 3 ? ['x', 'y', 'z'].slice(0, n) : Array.from({ length: n }, (_, i) => `x${i + 1}`), rows } };
}

export interface RowStep {
  op: string;
  /** The matrix after the operation, as text. */
  matrix: string[][];
}

const coef = (c: Q) => (isOne(c) ? '' : c.d === 1n ? String(c.n) : `(${showQ(c)})`);

/** Reduces to reduced row echelon form using the first `cols` columns for pivots. */
function reduce(input: Q[][], cols: number): { m: Q[][]; steps: RowStep[]; pivots: number[]; swaps: number; scale: Q } {
  const m = input.map((r) => [...r]);
  const steps: RowStep[] = [];
  const pivots: number[] = [];
  const snap = () => m.map((r) => r.map(showQ));
  let row = 0;
  let swaps = 0;
  let scale = Q1;
  for (let col = 0; col < cols && row < m.length; col++) {
    const p = m.findIndex((r, i) => i >= row && !isZero(r[col]!));
    if (p === -1) continue;
    if (p !== row) {
      [m[row], m[p]] = [m[p]!, m[row]!];
      swaps++;
      steps.push({ op: `R${row + 1} ↔ R${p + 1} (bring a non-zero entry to the pivot position)`, matrix: snap() });
    }
    const pivot = m[row]![col]!;
    if (!isOne(pivot)) {
      scale = mul(scale, pivot);
      m[row] = m[row]!.map((v) => div(v, pivot));
      steps.push({ op: `R${row + 1} → R${row + 1} ÷ ${pivot.d === 1n && pivot.n > 0n ? showQ(pivot) : `(${showQ(pivot)})`} (make the pivot 1)`, matrix: snap() });
    }
    const ops: string[] = [];
    for (let i = 0; i < m.length; i++) {
      const f = m[i]![col]!;
      if (i === row || isZero(f)) continue;
      m[i] = m[i]!.map((v, j) => sub(v, mul(f, m[row]![j]!)));
      ops.push(`R${i + 1} → R${i + 1} ${f.n < 0n ? '+' : '−'} ${coef(absQ(f))}R${row + 1}`);
    }
    if (ops.length) steps.push({ op: `${ops.join(', ')} (clear the rest of column ${col + 1})`, matrix: snap() });
    pivots.push(col);
    row++;
  }
  return { m, steps, pivots, swaps, scale };
}

export interface LinearSolution {
  kind: 'unique' | 'none' | 'infinite';
  rankA: number;
  rankAugmented: number;
  /** "x = 2" lines, or parametric lines such as "x = 1 − 2t" for infinitely many solutions. */
  solution: string[];
  /** Values in variable order when the solution is unique. */
  values: Q[] | null;
  freeVars: string[];
  steps: RowStep[];
  reason: string;
}

const PARAMS = ['t', 's', 'r', 'u', 'v', 'w'];

export function solveSystem(sys: LinearSystem): LinearSolution {
  const n = sys.vars.length;
  const { m, steps, pivots } = reduce(sys.rows, n);
  const rankA = pivots.length;
  const inconsistent = m.some((r) => r.slice(0, n).every(isZero) && !isZero(r[n]!));
  const rankAugmented = rankA + (inconsistent ? 1 : 0);
  if (inconsistent) {
    const bad = m.find((r) => r.slice(0, n).every(isZero) && !isZero(r[n]!))!;
    return { kind: 'none', rankA, rankAugmented, solution: [], values: null, freeVars: [], steps, reason: `A row reads 0 = ${showQ(bad[n]!)}, which is impossible. Rank of A is ${rankA} but rank of [A | b] is ${rankAugmented}, so there is no solution.` };
  }
  if (rankA === n) {
    const values = pivots.map((_, i) => m[i]![n]!);
    return { kind: 'unique', rankA, rankAugmented, solution: sys.vars.map((v, i) => `${v} = ${showQ(values[i]!)}`), values, freeVars: [], steps, reason: `Rank of A = rank of [A | b] = ${rankA} = number of unknowns, so there is exactly one solution.` };
  }
  const free = sys.vars.map((_, j) => j).filter((j) => !pivots.includes(j));
  const param = new Map(free.map((j, i) => [j, PARAMS[i] ?? `t${i + 1}`]));
  const solution = sys.vars.map((v, j) => {
    if (param.has(j)) return `${v} = ${param.get(j)} (free)`;
    const r = m[pivots.indexOf(j)]!;
    let text = isZero(r[n]!) ? '' : showQ(r[n]!);
    for (const f of free) {
      const c = neg(r[f]!);
      if (isZero(c)) continue;
      const mag = absQ(c);
      const term = `${isOne(mag) ? '' : mag.d === 1n ? String(mag.n) : `(${showQ(mag)})`}${param.get(f)}`;
      text = text ? `${text} ${c.n < 0n ? '−' : '+'} ${term}` : `${c.n < 0n ? '−' : ''}${term}`;
    }
    return `${v} = ${text || '0'}`;
  });
  return { kind: 'infinite', rankA, rankAugmented, solution, values: null, freeVars: free.map((j) => sys.vars[j]!), steps, reason: `Rank of A = rank of [A | b] = ${rankA}, which is less than the ${n} unknowns, so there are infinitely many solutions with ${n - rankA} free variable${n - rankA === 1 ? '' : 's'}.` };
}

/** A square matrix of fractions from text (rows on lines, values separated by spaces or commas). */
export function parseSquare(text: string): { m?: Q[][]; error?: string } {
  const lines = text.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Write the matrix one row per line.' };
  const rows: Q[][] = [];
  for (const [i, line] of lines.entries()) {
    const cells = line.split(/[\s,]+/).filter(Boolean).map(parseQ);
    if (cells.some((c) => c === null)) return { error: `Row ${i + 1}: use numbers such as 2, -1.5 or 3/4.` };
    rows.push(cells as Q[]);
  }
  if (rows.some((r) => r.length !== rows.length)) return { error: `The matrix must be square: ${rows.length} row${rows.length === 1 ? '' : 's'} need ${rows.length} values each.` };
  if (rows.length > LINEAR_LIMITS.maxInverse) return { error: `Use at most a ${LINEAR_LIMITS.maxInverse}×${LINEAR_LIMITS.maxInverse} matrix.` };
  return { m: rows };
}

export interface InverseResult {
  determinant: string;
  rank: number;
  /** Null when the matrix is singular. */
  inverse: string[][] | null;
  steps: RowStep[];
  reason: string;
}

export function invertMatrix(a: Q[][]): InverseResult {
  const n = a.length;
  const aug = a.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? Q1 : Q0))]);
  const { m, steps, pivots, swaps, scale } = reduce(aug, n);
  const rank = pivots.length;
  if (rank < n) return { determinant: '0', rank, inverse: null, steps, reason: `The left half cannot be turned into the identity (rank ${rank} < ${n}), so the determinant is 0 and there is no inverse.` };
  const det = swaps % 2 ? neg(scale) : scale;
  return { determinant: showQ(det), rank, inverse: m.map((r) => r.slice(n).map(showQ)), steps, reason: `The left half became the identity, so the right half is the inverse. Determinant = product of the pivots${swaps ? `, with the sign changed once per row swap (${swaps})` : ''} = ${showQ(det)}.` };
}

// ---------- A safe f(x) ----------

type Fn = 'sin' | 'cos' | 'tan' | 'asin' | 'acos' | 'atan' | 'sinh' | 'cosh' | 'tanh' | 'exp' | 'ln' | 'log' | 'sqrt' | 'abs';
export type Expr =
  | { k: 'num'; v: number }
  | { k: 'var'; name: 'x' | 'y' }
  | { k: 'const'; name: 'pi' | 'e' }
  | { k: 'neg'; a: Expr }
  | { k: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Expr; b: Expr }
  | { k: 'fn'; name: Fn; a: Expr };

const NAMES = ['asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sqrt', 'sin', 'cos', 'tan', 'exp', 'log', 'abs', 'ln', 'pi', 'e', 'x', 'y'] as const;
type Name = (typeof NAMES)[number];
type MTok = { t: 'num'; v: number } | { t: 'name'; v: Name } | { t: 'op'; v: '+' | '-' | '*' | '/' | '^' | '(' | ')' };

function mathTokens(text: string): MTok[] | string {
  const out: MTok[] = [];
  const s = text.replace(/\s+/g, '').replace(/−/g, '-').replace(/×|·/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/\*\*/g, '^').toLowerCase();
  let i = 0;
  while (i < s.length) {
    const ch = s[i]!;
    const num = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
    if (num) {
      out.push({ t: 'num', v: Number(num[0]) });
      i += num[0].length;
    } else if ('+-*/^()'.includes(ch)) {
      out.push({ t: 'op', v: ch as '+' });
      i++;
    } else if (/[a-z]/.test(ch)) {
      const name = NAMES.find((n) => s.startsWith(n, i));
      if (!name) return `"${/^[a-z]+/.exec(s.slice(i))![0]}" is not known. Use x, numbers, + - * / ^, brackets, pi, e and functions such as sin, cos, exp, ln, sqrt.`;
      out.push({ t: 'name', v: name });
      i += name.length;
    } else return `"${ch}" is not understood.`;
  }
  return out;
}

const FNS: readonly string[] = ['asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sqrt', 'sin', 'cos', 'tan', 'exp', 'log', 'abs', 'ln'];

/** Reads f(x) or f(x, y). 2x means 2·x, ^ is a power, angles are in radians, ln is the natural log and log is base 10. */
export function parseExpr(text: string, allowY = false): { expr?: Expr; error?: string } {
  if (!text.trim()) return { error: 'Write a function of x, for example x^3 - 2x - 5.' };
  const toks = mathTokens(text);
  if (typeof toks === 'string') return { error: toks };
  let i = 0;
  const peek = () => toks[i];
  const isOp = (v: string) => peek()?.t === 'op' && peek()!.v === v;
  const startsPrimary = () => !!peek() && (peek()!.t !== 'op' || peek()!.v === '(');
  function primary(): Expr {
    const p = peek();
    if (!p) throw new Error('The expression ends too early.');
    i++;
    if (p.t === 'num') return { k: 'num', v: p.v };
    if (p.t === 'name') {
      if (p.v === 'x') return { k: 'var', name: 'x' };
      if (p.v === 'y') {
        if (!allowY) throw new Error('Only x can be used here.');
        return { k: 'var', name: 'y' };
      }
      if (p.v === 'pi' || p.v === 'e') return { k: 'const', name: p.v };
      if (!isOp('(')) throw new Error(`Put the argument of ${p.v} in brackets, for example ${p.v}(x).`);
      i++;
      const a = sum();
      if (!isOp(')')) throw new Error('A closing bracket ")" is missing.');
      i++;
      return { k: 'fn', name: p.v as Fn, a };
    }
    if (p.v === '(') {
      const a = sum();
      if (!isOp(')')) throw new Error('A closing bracket ")" is missing.');
      i++;
      return a;
    }
    throw new Error(p.v === ')' ? 'There is a ")" without a matching "(".' : `"${p.v}" is in a place where a number or x was expected.`);
  }
  function power(): Expr {
    const base = primary();
    if (!isOp('^')) return base;
    i++;
    return { k: 'bin', op: '^', a: base, b: unary() };
  }
  function unary(): Expr {
    if (isOp('-')) {
      i++;
      return { k: 'neg', a: unary() };
    }
    if (isOp('+')) {
      i++;
      return unary();
    }
    return power();
  }
  function product(): Expr {
    let n = unary();
    for (;;) {
      if (isOp('*') || isOp('/')) {
        const op = (peek() as { v: '*' | '/' }).v;
        i++;
        n = { k: 'bin', op, a: n, b: unary() };
      } else if (startsPrimary()) n = { k: 'bin', op: '*', a: n, b: power() };
      else return n;
    }
  }
  function sum(): Expr {
    let n = product();
    while (isOp('+') || isOp('-')) {
      const op = (peek() as { v: '+' | '-' }).v;
      i++;
      n = { k: 'bin', op, a: n, b: product() };
    }
    return n;
  }
  try {
    const expr = sum();
    if (i < toks.length) throw new Error(isOp(')') ? 'There is a ")" without a matching "(".' : 'Part of the expression could not be read.');
    return { expr };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export function evalExpr(n: Expr, x: number, y = 0): number {
  switch (n.k) {
    case 'num':
      return n.v;
    case 'var':
      return n.name === 'x' ? x : y;
    case 'const':
      return n.name === 'pi' ? Math.PI : Math.E;
    case 'neg':
      return -evalExpr(n.a, x, y);
    case 'bin': {
      const a = evalExpr(n.a, x, y);
      const b = evalExpr(n.b, x, y);
      return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : n.op === '/' ? a / b : Math.pow(a, b);
    }
    case 'fn': {
      const a = evalExpr(n.a, x, y);
      return n.name === 'ln' ? Math.log(a) : n.name === 'log' ? Math.log10(a) : Math[n.name](a);
    }
  }
}

const num = (v: number): Expr => ({ k: 'num', v });
const bin = (op: '+' | '-' | '*' | '/' | '^', a: Expr, b: Expr): Expr => ({ k: 'bin', op, a, b });
const fn = (name: Fn, a: Expr): Expr => ({ k: 'fn', name, a });
const hasVar = (n: Expr, v: 'x' | 'y'): boolean => (n.k === 'var' ? n.name === v : n.k === 'neg' || n.k === 'fn' ? hasVar(n.a, v) : n.k === 'bin' ? hasVar(n.a, v) || hasVar(n.b, v) : false);
const isNum = (n: Expr): n is { k: 'num'; v: number } => n.k === 'num';
/** Not a type guard, so a failed check leaves the type alone. */
const isVal = (n: Expr, v: number): boolean => n.k === 'num' && n.v === v;

export function simplify(n: Expr): Expr {
  if (n.k === 'neg') {
    const a = simplify(n.a);
    if (isNum(a)) return num(-a.v);
    if (a.k === 'neg') return a.a;
    return { k: 'neg', a };
  }
  if (n.k === 'fn') return fn(n.name, simplify(n.a));
  if (n.k !== 'bin') return n;
  const a = simplify(n.a);
  const b = simplify(n.b);
  if (isNum(a) && isNum(b) && (n.op !== '/' || (b.v !== 0 && Number.isInteger(a.v / b.v))) && (n.op !== '^' || Number.isInteger(Math.pow(a.v, b.v)))) return num(evalExpr(bin(n.op, a, b), 0));
  switch (n.op) {
    case '+':
      if (isVal(a, 0)) return b;
      if (isVal(b, 0)) return a;
      if (b.k === 'neg') return bin('-', a, b.a);
      if (isNum(b) && b.v < 0) return bin('-', a, num(-b.v));
      break;
    case '-':
      if (isVal(b, 0)) return a;
      if (isVal(a, 0)) return simplify({ k: 'neg', a: b });
      if (b.k === 'neg') return bin('+', a, b.a);
      break;
    case '*':
      if (isVal(a, 0) || isVal(b, 0)) return num(0);
      if (isVal(a, 1)) return b;
      if (isVal(b, 1)) return a;
      if (isVal(a, -1)) return simplify({ k: 'neg', a: b });
      if (isVal(b, -1)) return simplify({ k: 'neg', a });
      if (isNum(b) && !isNum(a)) return simplify(bin('*', b, a)); // numbers go in front
      if (isNum(a) && b.k === 'bin' && b.op === '*' && isNum(b.a)) return simplify(bin('*', num(a.v * b.a.v), b.b));
      if (a.k === 'neg') return simplify({ k: 'neg', a: bin('*', a.a, b) });
      if (b.k === 'neg') return simplify({ k: 'neg', a: bin('*', a, b.a) });
      break;
    case '/':
      if (isVal(a, 0)) return num(0);
      if (isVal(b, 1)) return a;
      break;
    case '^':
      if (isVal(b, 1)) return a;
      if (isVal(b, 0)) return num(1);
      break;
  }
  return bin(n.op, a, b);
}

/** Derivative with respect to x, by the usual rules (y is treated as a constant). */
export function differentiate(n: Expr): Expr {
  const d = (m: Expr): Expr => {
    switch (m.k) {
      case 'num':
      case 'const':
        return num(0);
      case 'var':
        return num(m.name === 'x' ? 1 : 0);
      case 'neg':
        return { k: 'neg', a: d(m.a) };
      case 'bin': {
        const { a, b } = m;
        if (m.op === '+' || m.op === '-') return bin(m.op, d(a), d(b));
        if (m.op === '*') return bin('+', bin('*', d(a), b), bin('*', a, d(b)));
        if (m.op === '/') return bin('/', bin('-', bin('*', d(a), b), bin('*', a, d(b))), bin('^', b, num(2)));
        if (!hasVar(b, 'x')) return bin('*', bin('*', b, bin('^', a, bin('-', b, num(1)))), d(a));
        if (!hasVar(a, 'x')) return a.k === 'const' && a.name === 'e' ? bin('*', m, d(b)) : bin('*', bin('*', m, fn('ln', a)), d(b));
        return bin('*', m, bin('+', bin('*', d(b), fn('ln', a)), bin('/', bin('*', b, d(a)), a)));
      }
      case 'fn': {
        const u = m.a;
        const one = num(1);
        const outer: Expr =
          m.name === 'sin' ? fn('cos', u)
          : m.name === 'cos' ? { k: 'neg', a: fn('sin', u) }
          : m.name === 'tan' ? bin('/', one, bin('^', fn('cos', u), num(2)))
          : m.name === 'exp' ? m
          : m.name === 'ln' ? bin('/', one, u)
          : m.name === 'log' ? bin('/', one, bin('*', u, fn('ln', num(10))))
          : m.name === 'sqrt' ? bin('/', one, bin('*', num(2), m))
          : m.name === 'asin' ? bin('/', one, fn('sqrt', bin('-', one, bin('^', u, num(2)))))
          : m.name === 'acos' ? { k: 'neg', a: bin('/', one, fn('sqrt', bin('-', one, bin('^', u, num(2))))) }
          : m.name === 'atan' ? bin('/', one, bin('+', one, bin('^', u, num(2))))
          : m.name === 'sinh' ? fn('cosh', u)
          : m.name === 'cosh' ? fn('sinh', u)
          : m.name === 'tanh' ? bin('/', one, bin('^', fn('cosh', u), num(2)))
          : bin('/', u, m);
        return bin('*', outer, d(u));
      }
    }
  };
  return simplify(d(n));
}

const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 } as const;
const fmtNum = (v: number) => String(Math.round(v * 1e8) / 1e8);

export function showExpr(n: Expr): string {
  const prec = (m: Expr): number => (m.k === 'bin' ? PREC[m.op] : m.k === 'neg' ? 3 : m.k === 'num' && m.v < 0 ? 3 : 5);
  const wrap = (m: Expr, min: number) => (prec(m) < min ? `(${showExpr(m)})` : showExpr(m));
  switch (n.k) {
    case 'num':
      return fmtNum(n.v);
    case 'var':
    case 'const':
      return n.name;
    case 'neg':
      return `-${wrap(n.a, 2)}`;
    case 'fn':
      return `${n.name}(${showExpr(n.a)})`;
    case 'bin': {
      if (n.op === '+' || n.op === '-') return `${wrap(n.a, 1)} ${n.op} ${wrap(n.b, n.op === '-' ? 2 : 1)}`;
      if (n.op === '*') {
        const l = wrap(n.a, 2);
        const r = wrap(n.b, 2);
        // 3x and 3(x + 1) read better than 3·x; x·cos(x) keeps the dot.
        return isNum(n.a) && !isNum(n.b) && !/^[-\d]/.test(r) ? `${l}${r}` : `${l}·${r}`;
      }
      if (n.op === '/') return `${wrap(n.a, 2)}/${wrap(n.b, 3)}`;
      return `${wrap(n.a, 5)}^${n.b.k === 'num' && n.b.v >= 0 ? showExpr(n.b) : wrap(n.b, 5)}`;
    }
  }
}

// ---------- Numerical methods ----------

export const NUM_LIMITS = { maxIter: 50, maxIntervals: 60, maxOdeSteps: 40 } as const;
/** Rounds for display: up to 6 decimal places, without trailing zeros. */
export const r6 = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6).replace(/^-0$/, '0') : v > 0 ? '∞' : v < 0 ? '−∞' : 'undefined');

export type RootMethod = 'bisection' | 'falsi' | 'newton' | 'secant';
export const ROOT_INFO: Record<RootMethod, { name: string; needs: string; formula: string }> = {
  bisection: { name: 'Bisection', needs: 'An interval [a, b] where f changes sign', formula: 'c = (a + b) / 2; keep the half where the sign changes' },
  falsi: { name: 'Regula falsi', needs: 'An interval [a, b] where f changes sign', formula: 'c = (a·f(b) − b·f(a)) / (f(b) − f(a)); keep the part where the sign changes' },
  newton: { name: 'Newton–Raphson', needs: 'One starting value x₀', formula: 'xₙ₊₁ = xₙ − f(xₙ) / f′(xₙ)' },
  secant: { name: 'Secant', needs: 'Two starting values x₀ and x₁', formula: 'xₙ₊₁ = xₙ − f(xₙ)(xₙ − xₙ₋₁) / (f(xₙ) − f(xₙ₋₁))' },
};

export interface RootResult {
  root: number;
  iterations: number;
  converged: boolean;
  header: string[];
  rows: string[][];
  /** f′(x) as text, for Newton–Raphson. */
  derivative?: string;
  note: string;
}

export function findRoot(f: Expr, method: RootMethod, a: number, b: number, tol: number): { result?: RootResult; error?: string } {
  if (![a, b].every(Number.isFinite)) return { error: 'Write the starting values as numbers.' };
  if (!(tol > 0) || tol > 1) return { error: 'The tolerance must be a small positive number, such as 0.0001.' };
  const F = (x: number) => evalExpr(f, x);
  const bad = (x: number) => `f(x) is not defined at x = ${r6(x)}.`;
  const rows: string[][] = [];
  const done = (root: number, converged: boolean, header: string[], derivative?: string): { result: RootResult } => ({
    result: { root, iterations: rows.length, converged, header, rows, derivative, note: converged ? `Stopped when the change was below ${tol}. Root ≈ ${r6(root)}, where f(x) ≈ ${r6(F(root))}.` : `Stopped after ${NUM_LIMITS.maxIter} steps without reaching the tolerance. Last value ${r6(root)}.` },
  });

  if (method === 'bisection' || method === 'falsi') {
    if (a === b) return { error: 'a and b must be different.' };
    if (a > b) [a, b] = [b, a];
    let fa = F(a);
    let fb = F(b);
    if (!Number.isFinite(fa)) return { error: bad(a) };
    if (!Number.isFinite(fb)) return { error: bad(b) };
    if (fa === 0) return { error: `a = ${r6(a)} is already a root: f(a) = 0.` };
    if (fb === 0) return { error: `b = ${r6(b)} is already a root: f(b) = 0.` };
    if (fa * fb > 0) return { error: `f(a) and f(b) must have opposite signs, but f(${r6(a)}) = ${r6(fa)} and f(${r6(b)}) = ${r6(fb)}. Choose an interval that contains the root.` };
    const header = ['n', 'a', 'b', 'c', 'f(c)'];
    let c = a;
    let prev = NaN;
    for (let n = 1; n <= NUM_LIMITS.maxIter; n++) {
      c = method === 'bisection' ? (a + b) / 2 : (a * fb - b * fa) / (fb - fa);
      const fc = F(c);
      if (!Number.isFinite(fc)) return { error: bad(c) };
      rows.push([String(n), r6(a), r6(b), r6(c), r6(fc)]);
      const close = method === 'bisection' ? (b - a) / 2 < tol : Math.abs(c - prev) < tol;
      if (fc === 0 || close) return done(c, true, header);
      if (fa * fc < 0) [b, fb] = [c, fc];
      else [a, fa] = [c, fc];
      prev = c;
    }
    return done(c, false, header);
  }

  if (method === 'newton') {
    const dExpr = differentiate(f);
    const header = ['n', 'xₙ', 'f(xₙ)', 'f′(xₙ)', 'xₙ₊₁'];
    let x = a;
    for (let n = 0; n < NUM_LIMITS.maxIter; n++) {
      const fx = F(x);
      const dx = evalExpr(dExpr, x);
      if (!Number.isFinite(fx) || !Number.isFinite(dx)) return { error: bad(x) };
      if (dx === 0) return { error: `f′(${r6(x)}) = 0, so the tangent is flat and the method cannot continue. Try another starting value.` };
      const next = x - fx / dx;
      rows.push([String(n), r6(x), r6(fx), r6(dx), r6(next)]);
      if (!Number.isFinite(next)) return { error: 'The values grew without limit. Try another starting value.' };
      if (Math.abs(next - x) < tol) return done(next, true, header, showExpr(dExpr));
      x = next;
    }
    return done(x, false, header, showExpr(dExpr));
  }

  if (a === b) return { error: 'x₀ and x₁ must be different.' };
  const header = ['n', 'xₙ₋₁', 'xₙ', 'f(xₙ)', 'xₙ₊₁'];
  let x0 = a;
  let x1 = b;
  for (let n = 1; n <= NUM_LIMITS.maxIter; n++) {
    const f0 = F(x0);
    const f1 = F(x1);
    if (!Number.isFinite(f0)) return { error: bad(x0) };
    if (!Number.isFinite(f1)) return { error: bad(x1) };
    if (f1 === f0) return { error: `f(${r6(x0)}) = f(${r6(x1)}), so the secant line is flat and the method cannot continue.` };
    const next = x1 - (f1 * (x1 - x0)) / (f1 - f0);
    rows.push([String(n), r6(x0), r6(x1), r6(f1), r6(next)]);
    if (Math.abs(next - x1) < tol) return done(next, true, header);
    [x0, x1] = [x1, next];
  }
  return done(x1, false, header);
}

export type IntegralMethod = 'trapezoidal' | 'simpson13' | 'simpson38';
export const INTEGRAL_INFO: Record<IntegralMethod, { name: string; formula: string; needs: string }> = {
  trapezoidal: { name: 'Trapezoidal rule', formula: '∫ ≈ h/2 · [(y₀ + yₙ) + 2(y₁ + y₂ + … + yₙ₋₁)]', needs: 'any number of intervals' },
  simpson13: { name: 'Simpson’s 1/3 rule', formula: '∫ ≈ h/3 · [(y₀ + yₙ) + 4(odd ordinates) + 2(even ordinates)]', needs: 'an even number of intervals' },
  simpson38: { name: 'Simpson’s 3/8 rule', formula: '∫ ≈ 3h/8 · [(y₀ + yₙ) + 3(ordinates not at multiples of 3) + 2(ordinates at multiples of 3)]', needs: 'a number of intervals divisible by 3' },
};

export interface IntegralResult {
  value: number;
  h: number;
  /** [i, xᵢ, yᵢ] */
  rows: string[][];
  steps: string[];
  /** A fine-grid value for comparison. */
  reference: number;
}

export function integrate(f: Expr, method: IntegralMethod, a: number, b: number, n: number): { result?: IntegralResult; error?: string } {
  if (![a, b].every(Number.isFinite)) return { error: 'Write the limits as numbers.' };
  if (a === b) return { error: 'The two limits must be different.' };
  if (!Number.isInteger(n) || n < 1 || n > NUM_LIMITS.maxIntervals) return { error: `The number of intervals must be a whole number from 1 to ${NUM_LIMITS.maxIntervals}.` };
  if (method === 'simpson13' && n % 2) return { error: `Simpson’s 1/3 rule needs an even number of intervals; ${n} is odd.` };
  if (method === 'simpson38' && n % 3) return { error: `Simpson’s 3/8 rule needs a number of intervals divisible by 3; ${n} is not.` };
  const h = (b - a) / n;
  const xs = Array.from({ length: n + 1 }, (_, i) => a + i * h);
  const ys = xs.map((x) => evalExpr(f, x));
  const badAt = ys.findIndex((y) => !Number.isFinite(y));
  if (badAt !== -1) return { error: `f(x) is not defined at x = ${r6(xs[badAt]!)}.` };
  const ends = ys[0]! + ys[n]!;
  const inner = ys.slice(1, n);
  const sumWhere = (keep: (i: number) => boolean) => inner.reduce((s, y, i) => (keep(i + 1) ? s + y : s), 0);
  const steps = [`h = (b − a) / n = (${r6(b)} − ${r6(a)}) / ${n} = ${r6(h)}.`, `y₀ + yₙ = ${r6(ys[0]!)} + ${r6(ys[n]!)} = ${r6(ends)}.`];
  let value: number;
  if (method === 'trapezoidal') {
    const s = sumWhere(() => true);
    value = (h / 2) * (ends + 2 * s);
    if (n > 1) steps.push(`Sum of the other ordinates = ${r6(s)}.`);
    steps.push(`∫ ≈ ${r6(h)}/2 · [${r6(ends)} + 2(${r6(s)})] = ${r6(value)}.`);
  } else if (method === 'simpson13') {
    const odd = sumWhere((i) => i % 2 === 1);
    const even = sumWhere((i) => i % 2 === 0);
    value = (h / 3) * (ends + 4 * odd + 2 * even);
    steps.push(`Odd ordinates (y₁, y₃, …) add up to ${r6(odd)}; even ordinates (y₂, y₄, …) add up to ${r6(even)}.`, `∫ ≈ ${r6(h)}/3 · [${r6(ends)} + 4(${r6(odd)}) + 2(${r6(even)})] = ${r6(value)}.`);
  } else {
    const threes = sumWhere((i) => i % 3 === 0);
    const rest = sumWhere((i) => i % 3 !== 0);
    value = ((3 * h) / 8) * (ends + 3 * rest + 2 * threes);
    steps.push(`Ordinates at multiples of 3 (y₃, y₆, …) add up to ${r6(threes)}; the others add up to ${r6(rest)}.`, `∫ ≈ 3(${r6(h)})/8 · [${r6(ends)} + 3(${r6(rest)}) + 2(${r6(threes)})] = ${r6(value)}.`);
  }
  // Reference: Simpson's 1/3 on a fine grid.
  const N = 2000;
  const H = (b - a) / N;
  let ref = evalExpr(f, a) + evalExpr(f, b);
  for (let i = 1; i < N; i++) ref += (i % 2 ? 4 : 2) * evalExpr(f, a + i * H);
  ref *= H / 3;
  return { result: { value, h, rows: xs.map((x, i) => [String(i), r6(x), r6(ys[i]!)]), steps, reference: ref } };
}

export type OdeMethod = 'euler' | 'heun' | 'rk4';
export const ODE_INFO: Record<OdeMethod, { name: string; formula: string }> = {
  euler: { name: 'Euler', formula: 'yₙ₊₁ = yₙ + h·f(xₙ, yₙ)' },
  heun: { name: 'Modified Euler', formula: 'y* = yₙ + h·f(xₙ, yₙ); yₙ₊₁ = yₙ + h/2 · [f(xₙ, yₙ) + f(xₙ₊₁, y*)]' },
  rk4: { name: 'Runge–Kutta (4th order)', formula: 'k₁ = h·f(x, y); k₂ = h·f(x + h/2, y + k₁/2); k₃ = h·f(x + h/2, y + k₂/2); k₄ = h·f(x + h, y + k₃); yₙ₊₁ = yₙ + (k₁ + 2k₂ + 2k₃ + k₄)/6' },
};

export interface OdeResult {
  x: number;
  y: number;
  header: string[];
  rows: string[][];
}

/** Solves y′ = f(x, y) from (x0, y0) to xEnd in steps of h. */
export function solveOde(f: Expr, method: OdeMethod, x0: number, y0: number, h: number, xEnd: number): { result?: OdeResult; error?: string } {
  if (![x0, y0, h, xEnd].every(Number.isFinite)) return { error: 'Write x₀, y₀, h and the final x as numbers.' };
  if (!(h > 0)) return { error: 'The step size h must be positive.' };
  if (xEnd <= x0) return { error: 'The final x must be greater than x₀.' };
  const stepsExact = (xEnd - x0) / h;
  const n = Math.round(stepsExact);
  if (Math.abs(stepsExact - n) > 1e-9 || n < 1) return { error: `The distance from x₀ to the final x (${r6(xEnd - x0)}) must be a whole number of steps of h = ${r6(h)}.` };
  if (n > NUM_LIMITS.maxOdeSteps) return { error: `That is ${n} steps; use at most ${NUM_LIMITS.maxOdeSteps} (choose a larger h).` };
  const F = (x: number, y: number) => evalExpr(f, x, y);
  const header = method === 'euler' ? ['n', 'xₙ', 'yₙ', 'f(xₙ, yₙ)', 'yₙ₊₁'] : method === 'heun' ? ['n', 'xₙ', 'yₙ', 'f(xₙ, yₙ)', 'y*', 'f(xₙ₊₁, y*)', 'yₙ₊₁'] : ['n', 'xₙ', 'yₙ', 'k₁', 'k₂', 'k₃', 'k₄', 'yₙ₊₁'];
  const rows: string[][] = [];
  let x = x0;
  let y = y0;
  for (let i = 0; i < n; i++) {
    let next: number;
    let cells: number[];
    if (method === 'euler') {
      const s = F(x, y);
      next = y + h * s;
      cells = [s];
    } else if (method === 'heun') {
      const s = F(x, y);
      const yp = y + h * s;
      const s2 = F(x + h, yp);
      next = y + (h / 2) * (s + s2);
      cells = [s, yp, s2];
    } else {
      const k1 = h * F(x, y);
      const k2 = h * F(x + h / 2, y + k1 / 2);
      const k3 = h * F(x + h / 2, y + k2 / 2);
      const k4 = h * F(x + h, y + k3);
      next = y + (k1 + 2 * k2 + 2 * k3 + k4) / 6;
      cells = [k1, k2, k3, k4];
    }
    if (!Number.isFinite(next)) return { error: `f(x, y) is not defined near x = ${r6(x)}, y = ${r6(y)}.` };
    rows.push([String(i), r6(x), r6(y), ...cells.map(r6), r6(next)]);
    x = x0 + (i + 1) * h;
    y = next;
  }
  return { result: { x, y, header, rows } };
}
