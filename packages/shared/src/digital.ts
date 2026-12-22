/**
 * Digital-logic lab: Boolean simplification (Quine–McCluskey, shown on a Karnaugh map) and
 * number systems (base conversion with working, two's complement, IEEE 754 single precision).
 * Deterministic and offline.
 */

// ---------- Boolean functions ----------

export const BOOL_MAX_VARS = 4;

export interface BoolFunction {
  vars: string[];
  /** Row numbers where the output is 1. Variable 1 is the most significant bit. */
  ones: number[];
  dontCares: number[];
}

type Tok = { t: 'var'; v: string } | { t: 'const'; v: 0 | 1 } | { t: 'op'; v: '+' | '.' | '^' | '!' | "'" | '(' | ')' };

function tokenize(text: string): { toks?: Tok[]; error?: string } {
  const toks: Tok[] = [];
  for (const ch of text) {
    if (/\s/.test(ch)) continue;
    if (/[A-Za-z]/.test(ch)) toks.push({ t: 'var', v: ch.toUpperCase() });
    else if (ch === '0' || ch === '1') toks.push({ t: 'const', v: ch === '1' ? 1 : 0 });
    else if (ch === '+' || ch === '|') toks.push({ t: 'op', v: '+' });
    else if (ch === '.' || ch === '*' || ch === '&' || ch === '·') toks.push({ t: 'op', v: '.' });
    else if (ch === '^' || ch === '⊕') toks.push({ t: 'op', v: '^' });
    else if (ch === '!' || ch === '~' || ch === '¬') toks.push({ t: 'op', v: '!' });
    else if (ch === "'" || ch === '’' || ch === '′') toks.push({ t: 'op', v: "'" });
    else if (ch === '(' || ch === ')') toks.push({ t: 'op', v: ch });
    else return { error: `"${ch}" is not understood. Use letters, + for OR, a dot or nothing for AND, ' after a term for NOT, ^ for XOR, and brackets.` };
  }
  return { toks };
}

type Node = { k: 'var'; v: string } | { k: 'const'; v: 0 | 1 } | { k: 'not'; a: Node } | { k: 'and' | 'or' | 'xor'; a: Node; b: Node };

/** Precedence: NOT, then AND, then XOR, then OR. Writing two terms side by side means AND. */
function parseNodes(toks: Tok[]): { node?: Node; error?: string } {
  let i = 0;
  const peek = () => toks[i];
  const isOp = (v: string) => peek()?.t === 'op' && peek()!.v === v;
  const startsPrimary = () => {
    const p = peek();
    return !!p && (p.t === 'var' || p.t === 'const' || (p.t === 'op' && (p.v === '(' || p.v === '!')));
  };
  function primary(): Node {
    const p = peek();
    if (!p) throw new Error('The expression ends too early.');
    let n: Node;
    if (p.t === 'var') {
      i++;
      n = { k: 'var', v: p.v };
    } else if (p.t === 'const') {
      i++;
      n = { k: 'const', v: p.v };
    } else if (p.v === '(') {
      i++;
      n = or();
      if (!isOp(')')) throw new Error('A closing bracket ")" is missing.');
      i++;
    } else if (p.v === '!') {
      i++;
      n = { k: 'not', a: primary() };
    } else throw new Error(p.v === ')' ? 'There is a ")" without a matching "(".' : `"${p.v}" is in a place where a variable was expected.`);
    while (isOp("'")) {
      i++;
      n = { k: 'not', a: n };
    }
    return n;
  }
  function and(): Node {
    let n = primary();
    for (;;) {
      if (isOp('.')) {
        i++;
        n = { k: 'and', a: n, b: primary() };
      } else if (startsPrimary()) n = { k: 'and', a: n, b: primary() };
      else return n;
    }
  }
  function xor(): Node {
    let n = and();
    while (isOp('^')) {
      i++;
      n = { k: 'xor', a: n, b: and() };
    }
    return n;
  }
  function or(): Node {
    let n = xor();
    while (isOp('+')) {
      i++;
      n = { k: 'or', a: n, b: xor() };
    }
    return n;
  }
  try {
    const node = or();
    if (i < toks.length) throw new Error(isOp(')') ? 'There is a ")" without a matching "(".' : 'Part of the expression could not be read.');
    return { node };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

function evalNode(n: Node, env: Record<string, number>): number {
  switch (n.k) {
    case 'var':
      return env[n.v]!;
    case 'const':
      return n.v;
    case 'not':
      return 1 - evalNode(n.a, env);
    case 'and':
      return evalNode(n.a, env) & evalNode(n.b, env);
    case 'or':
      return evalNode(n.a, env) | evalNode(n.b, env);
    case 'xor':
      return evalNode(n.a, env) ^ evalNode(n.b, env);
  }
}

/** Reads an expression such as A'B + AC or (A + B)(A' + C) into its truth table. */
export function parseBoolExpr(text: string, maxVars: number = BOOL_MAX_VARS): { fn?: BoolFunction; error?: string } {
  if (!text.trim()) return { error: "Write an expression such as A'B + AC." };
  const t = tokenize(text);
  if (!t.toks) return { error: t.error };
  const vars = [...new Set(t.toks.flatMap((x) => (x.t === 'var' ? [x.v] : [])))].sort();
  if (!vars.length) return { error: 'Use at least one variable (a letter).' };
  if (vars.length > maxVars) return { error: `Use at most ${maxVars} different variables (found ${vars.join(', ')}).` };
  const p = parseNodes(t.toks);
  if (!p.node) return { error: p.error };
  const n = vars.length;
  const ones: number[] = [];
  for (let row = 0; row < 1 << n; row++) {
    const env: Record<string, number> = {};
    vars.forEach((v, i) => (env[v] = (row >> (n - 1 - i)) & 1));
    if (evalNode(p.node, env)) ones.push(row);
  }
  return { fn: { vars, ones, dontCares: [] } };
}

const VAR_NAMES = ['A', 'B', 'C', 'D'];

/** Reads minterms ("0, 1, 2, 5" or "Σm(0,1,2,5)") and optional don't-cares for 2 to 4 variables. */
export function parseMinterms(mintermText: string, dontCareText: string, varCount: number): { fn?: BoolFunction; error?: string } {
  const max = (1 << varCount) - 1;
  const read = (text: string, what: string): number[] | string => {
    const body = text.replace(/[Σ∑]?\s*[mMdD]?\s*\(/g, ' ').replace(/\)/g, ' ');
    const parts = body.split(/[\s,;]+/).filter(Boolean);
    if (parts.some((x) => !/^\d+$/.test(x))) return `Write the ${what} as whole numbers separated by commas.`;
    const nums = [...new Set(parts.map(Number))].sort((a, b) => a - b);
    const big = nums.find((x) => x > max);
    if (big !== undefined) return `${big} is too large: with ${varCount} variables the ${what} run from 0 to ${max}.`;
    return nums;
  };
  const ones = read(mintermText, 'minterms');
  if (typeof ones === 'string') return { error: ones };
  const dc = read(dontCareText, "don't-cares");
  if (typeof dc === 'string') return { error: dc };
  const both = ones.find((x) => dc.includes(x));
  if (both !== undefined) return { error: `${both} is listed both as a minterm and as a don't-care.` };
  return { fn: { vars: VAR_NAMES.slice(0, varCount), ones, dontCares: dc } };
}

export interface Implicant {
  /** Fixed bit values (bits under the mask are 0). */
  value: number;
  /** Bits that have been eliminated. */
  mask: number;
  cells: number[];
}

const popcount = (x: number) => x.toString(2).replace(/0/g, '').length;

function primeImplicants(n: number, cells: number[]): Implicant[] {
  let level: Implicant[] = cells.map((c) => ({ value: c, mask: 0, cells: [c] }));
  const primes: Implicant[] = [];
  while (level.length) {
    const used = new Set<number>();
    const next = new Map<string, Implicant>();
    for (let i = 0; i < level.length; i++) {
      for (let j = i + 1; j < level.length; j++) {
        const a = level[i]!;
        const b = level[j]!;
        if (a.mask !== b.mask) continue;
        const diff = a.value ^ b.value;
        if (popcount(diff) !== 1) continue;
        used.add(i);
        used.add(j);
        const imp = { value: a.value & ~diff, mask: a.mask | diff, cells: [...new Set([...a.cells, ...b.cells])].sort((x, y) => x - y) };
        next.set(`${imp.value}/${imp.mask}`, imp);
      }
    }
    level.forEach((imp, i) => {
      if (!used.has(i)) primes.push(imp);
    });
    level = [...next.values()];
  }
  return primes.sort((a, b) => a.cells[0]! - b.cells[0]! || b.cells.length - a.cells.length || a.value - b.value);
}

function combos<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (items.length < k) return [];
  const [first, ...rest] = items as [T, ...T[]];
  return [...combos(rest, k - 1).map((c) => [first, ...c]), ...combos(rest, k)];
}

const literals = (imp: Implicant, n: number) => n - popcount(imp.mask);

/** Fewest groups, then fewest literals, covering every required cell. */
function chooseCover(n: number, primes: Implicant[], required: number[]): { chosen: Implicant[]; essential: { imp: Implicant; cell: number }[] } {
  const essential: { imp: Implicant; cell: number }[] = [];
  for (const cell of required) {
    const covering = primes.filter((p) => p.cells.includes(cell));
    if (covering.length === 1 && !essential.some((e) => e.imp === covering[0])) essential.push({ imp: covering[0]!, cell });
  }
  const chosen = essential.map((e) => e.imp);
  const left = required.filter((c) => !chosen.some((p) => p.cells.includes(c)));
  if (left.length) {
    const pool = primes.filter((p) => !chosen.includes(p) && p.cells.some((c) => left.includes(c)));
    let best: Implicant[] | null = null;
    if (pool.length <= 18) {
      for (let k = 1; k <= pool.length && !best; k++) {
        for (const set of combos(pool, k)) {
          if (!left.every((c) => set.some((p) => p.cells.includes(c)))) continue;
          const cost = set.reduce((s, p) => s + literals(p, n), 0);
          if (!best || cost < best.reduce((s, p) => s + literals(p, n), 0)) best = set;
        }
      }
    }
    if (!best) {
      // Greedy fallback for unusually large pools.
      best = [];
      let rem = [...left];
      while (rem.length) {
        const pick = [...pool].sort((a, b) => b.cells.filter((c) => rem.includes(c)).length - a.cells.filter((c) => rem.includes(c)).length)[0]!;
        best.push(pick);
        rem = rem.filter((c) => !pick.cells.includes(c));
      }
    }
    chosen.push(...best);
  }
  return { chosen: chosen.sort((a, b) => b.cells.length - a.cells.length || a.cells[0]! - b.cells[0]! || a.value - b.value), essential };
}

const productTerm = (imp: Implicant, vars: string[]) => {
  const n = vars.length;
  const s = vars.map((v, i) => ((imp.mask >> (n - 1 - i)) & 1 ? '' : v + ((imp.value >> (n - 1 - i)) & 1 ? '' : "'"))).join('');
  return s || '1';
};
const sumTerm = (imp: Implicant, vars: string[]) => {
  const n = vars.length;
  const lits = vars.flatMap((v, i) => ((imp.mask >> (n - 1 - i)) & 1 ? [] : [v + ((imp.value >> (n - 1 - i)) & 1 ? "'" : '')]));
  return lits.length ? `(${lits.join(' + ')})` : '0';
};

const SIZE_NAME: Record<number, string> = { 1: 'a single cell', 2: 'a pair', 4: 'a quad', 8: 'an octet', 16: 'the whole map' };

export interface Minimised {
  sop: string;
  pos: string;
  /** Groups of the SOP answer, in the order they appear in it. */
  groups: { term: string; cells: number[]; essential: boolean }[];
  primes: { term: string; cells: number[] }[];
  canonical: string;
  literalsBefore: number;
  literalsAfter: number;
  steps: string[];
}

export function minimise(fn: BoolFunction): Minimised {
  const n = fn.vars.length;
  const all = Array.from({ length: 1 << n }, (_, i) => i);
  const zeros = all.filter((c) => !fn.ones.includes(c) && !fn.dontCares.includes(c));
  const list = (xs: number[]) => xs.join(', ');
  const steps: string[] = [`F(${fn.vars.join(', ')}) = Σm(${list(fn.ones)})${fn.dontCares.length ? ` + d(${list(fn.dontCares)})` : ''}.`];
  const canonical = `Σm(${list(fn.ones)})`;
  const literalsBefore = fn.ones.length * n;

  if (!fn.ones.length) {
    steps.push('There is no 1 on the map, so F = 0.');
    return { sop: '0', pos: '0', groups: [], primes: [], canonical, literalsBefore, literalsAfter: 0, steps };
  }
  if (!zeros.length) {
    steps.push(fn.dontCares.length ? "Every cell is 1 or a don't-care, so the whole map is one group and F = 1." : 'Every cell is 1, so the whole map is one group and F = 1.');
    return { sop: '1', pos: '1', groups: [{ term: '1', cells: all, essential: true }], primes: [{ term: '1', cells: all }], canonical, literalsBefore, literalsAfter: 0, steps };
  }

  const primes = primeImplicants(n, [...fn.ones, ...fn.dontCares]).filter((p) => p.cells.some((c) => fn.ones.includes(c)));
  const byTerm = (term: (p: Implicant) => string) => (a: Implicant, b: Implicant) => b.cells.length - a.cells.length || (term(a) < term(b) ? -1 : 1);
  const cover = chooseCover(n, primes, fn.ones);
  const essential = cover.essential;
  const chosen = cover.chosen.sort(byTerm((p) => productTerm(p, fn.vars)));
  steps.push(`Largest possible groups (prime implicants): ${primes.map((p) => `${productTerm(p, fn.vars)} = cells ${list(p.cells)} (${SIZE_NAME[p.cells.length]})`).join('; ')}.`);
  if (fn.dontCares.length) steps.push("A don't-care is used as 1 only where it makes a group bigger; it never needs a group of its own.");
  for (const e of essential) steps.push(`${productTerm(e.imp, fn.vars)} is essential: it is the only group that covers cell ${e.cell}.`);
  const extra = chosen.filter((p) => !essential.some((e) => e.imp === p));
  if (extra.length) steps.push(`${essential.length ? 'The cells still uncovered are' : 'No group is essential; all the 1s are'} covered with the fewest groups by adding ${extra.map((p) => productTerm(p, fn.vars)).join(', ')}.`);
  const unused = primes.filter((p) => !chosen.includes(p));
  if (unused.length) steps.push(`Not needed (their 1s are already covered): ${unused.map((p) => productTerm(p, fn.vars)).join(', ')}.`);
  const sop = chosen.map((p) => productTerm(p, fn.vars)).join(' + ');
  const literalsAfter = chosen.reduce((s, p) => s + literals(p, n), 0);
  steps.push(`Each group keeps only the variables that do not change inside it. F = ${sop}.`);

  // Product of sums: group the 0s, then each group gives one sum term.
  const zPrimes = primeImplicants(n, [...zeros, ...fn.dontCares]).filter((p) => p.cells.some((c) => zeros.includes(c)));
  const zChosen = chooseCover(n, zPrimes, zeros).chosen.sort(byTerm((p) => sumTerm(p, fn.vars)));
  const pos = zChosen.map((p) => sumTerm(p, fn.vars)).join('');
  steps.push(`Product of sums: group the 0s instead (${zChosen.map((p) => `cells ${list(p.cells)}`).join('; ')}); in each group a variable that stays 0 is written plain and one that stays 1 is written with a bar. F = ${pos}.`);

  return {
    sop,
    pos,
    groups: chosen.map((p) => ({ term: productTerm(p, fn.vars), cells: p.cells, essential: essential.some((e) => e.imp === p) })),
    primes: primes.map((p) => ({ term: productTerm(p, fn.vars), cells: p.cells })),
    canonical,
    literalsBefore,
    literalsAfter,
    steps,
  };
}

const GRAY2 = [0, 1, 3, 2];

/** Karnaugh-map layout in Gray-code order. `cells[r][c]` is the row number of the truth table. */
export function kmapLayout(vars: string[]): { rowVars: string; colVars: string; rowLabels: string[]; colLabels: string[]; cells: number[][] } {
  const n = vars.length;
  const rowBits = n <= 3 ? 1 : 2;
  const colBits = n - rowBits;
  const order = (bits: number) => (bits === 0 ? [0] : bits === 1 ? [0, 1] : GRAY2);
  const rows = order(rowBits);
  const cols = order(colBits);
  const label = (v: number, bits: number) => (bits ? v.toString(2).padStart(bits, '0') : '');
  return {
    rowVars: vars.slice(0, rowBits).join(''),
    colVars: vars.slice(rowBits).join(''),
    rowLabels: rows.map((r) => label(r, rowBits)),
    colLabels: cols.map((c) => label(c, colBits)),
    cells: rows.map((r) => cols.map((c) => (r << colBits) | c)),
  };
}

/** Truth-table rows as text, for display. */
export function boolTable(fn: BoolFunction): { inputs: string; out: '0' | '1' | 'X' }[] {
  const n = fn.vars.length;
  return Array.from({ length: 1 << n }, (_, row) => ({ inputs: row.toString(2).padStart(n, '0'), out: fn.ones.includes(row) ? '1' : fn.dontCares.includes(row) ? 'X' : '0' }));
}

// ---------- Number systems ----------

export type Base = 2 | 8 | 10 | 16;
export const BASE_NAME: Record<Base, string> = { 2: 'binary', 8: 'octal', 10: 'decimal', 16: 'hexadecimal' };
const DIGITS = '0123456789ABCDEF';
const FRACTION_DIGITS = 12;

export interface Conversion {
  /** The value in each base. A trailing … marks a fraction that does not end. */
  values: Record<Base, string>;
  steps: string[];
}

function fractionDigits(num: number, den: number, base: number): { digits: string; exact: boolean; lines: string[] } {
  let digits = '';
  const lines: string[] = [];
  let k = 0;
  while (num !== 0 && k < FRACTION_DIGITS) {
    const before = num;
    num *= base;
    const d = Math.floor(num / den);
    num -= d * den;
    digits += DIGITS[d];
    if (k < 6) lines.push(`${trimNum(before / den)} × ${base} = ${trimNum((before * base) / den)} → digit ${DIGITS[d]}`);
    k++;
  }
  return { digits, exact: num === 0, lines };
}

const trimNum = (x: number) => String(Math.round(x * 1e10) / 1e10);

/** Converts a non-negative number (with an optional fraction) between bases 2, 8, 10 and 16, showing the working. */
export function convertBase(text: string, from: Base, to: Base): { result?: Conversion; error?: string } {
  const t = text.trim().toUpperCase().replace(/_/g, '').replace(from === 16 ? /^0X/ : /^$/, '');
  if (!t) return { error: 'Write a number to convert.' };
  const m = /^([0-9A-F]*)(?:\.([0-9A-F]*))?$/.exec(t);
  if (!m || (!m[1] && !m[2])) return { error: `Write a ${BASE_NAME[from]} number using the digits ${DIGITS.slice(0, from).split('').join(' ')}, with an optional point.` };
  const intPart = m[1] || '0';
  const fracPart = (m[2] ?? '').replace(/0+$/, '');
  const bad = [...intPart, ...fracPart].find((ch) => DIGITS.indexOf(ch) >= from);
  if (bad) return { error: `${bad} is not a ${BASE_NAME[from]} digit. ${BASE_NAME[from][0]!.toUpperCase()}${BASE_NAME[from].slice(1)} uses ${from === 16 ? '0 to 9 and A to F' : `0 to ${from - 1}`}.` };
  if (fracPart.length > 10) return { error: 'Use at most 10 digits after the point.' };
  const whole = [...intPart].reduce((s, ch) => s * from + DIGITS.indexOf(ch), 0);
  if (whole > 2 ** 48) return { error: 'That number is too large for this tool (the limit is 2^48).' };
  // The fraction as an exact ratio num / den.
  const den = from ** fracPart.length;
  const num = [...fracPart].reduce((s, ch) => s * from + DIGITS.indexOf(ch), 0);

  const steps: string[] = [];
  const shown = `${intPart.replace(/^0+(?=.)/, '')}${fracPart ? `.${fracPart}` : ''}`;
  if (from !== 10) {
    const iDigits = [...intPart.replace(/^0+(?=.)/, '')];
    const terms = [...iDigits.map((ch, i) => `${DIGITS.indexOf(ch)}×${from}^${iDigits.length - 1 - i}`), ...[...fracPart].map((ch, i) => `${DIGITS.indexOf(ch)}×${from}^−${i + 1}`)];
    steps.push(`To decimal, multiply each digit by its place value: ${terms.join(' + ')} = ${trimNum(whole + num / den)}.`);
  }
  const values = {} as Record<Base, string>;
  for (const b of [2, 8, 10, 16] as Base[]) {
    const f = fractionDigits(num, den, b);
    values[b] = whole.toString(b).toUpperCase() + (f.digits ? `.${f.digits}${f.exact ? '' : '…'}` : '');
  }
  if (to !== 10) {
    if (whole === 0) steps.push('The whole part is 0.');
    else {
      const lines: string[] = [];
      for (let q = whole; q > 0; q = Math.floor(q / to)) lines.push(`${q} ÷ ${to} = ${Math.floor(q / to)} remainder ${DIGITS[q % to]}`);
      const cut = lines.length > 14 ? [...lines.slice(0, 13), '…'] : lines;
      steps.push(`Whole part to ${BASE_NAME[to]}, dividing by ${to} and keeping the remainders: ${cut.join('; ')}. Read the remainders from last to first: ${whole.toString(to).toUpperCase()}.`);
    }
    if (num) {
      const f = fractionDigits(num, den, to);
      steps.push(`Fraction to ${BASE_NAME[to]}, multiplying by ${to} and taking the whole part each time: ${f.lines.join('; ')}${f.digits.length > f.lines.length ? '; …' : ''}. Read the digits from first to last: .${f.digits}${f.exact ? '' : '… (it does not end, so it is cut here)'}.`);
    }
  }
  if ((from === 2 && (to === 8 || to === 16)) || (to === 2 && (from === 8 || from === 16))) {
    const other = from === 2 ? to : from;
    const size = other === 8 ? 3 : 4;
    steps.push(`Shortcut: one ${BASE_NAME[other]} digit is exactly ${size} binary digits, so group the bits in ${size}s starting from the point.`);
  }
  steps.push(`${shown} in ${BASE_NAME[from]} = ${values[to]} in ${BASE_NAME[to]}.`);
  return { result: { values, steps } };
}

export interface SignedBits {
  bits: string;
  hex: string;
  onesComplement: string | null;
  signMagnitude: string | null;
  min: number;
  max: number;
  steps: string[];
}

const group4 = (bits: string) => bits.replace(/(.{4})(?=.)/g, '$1 ');

/** Two's-complement form of a whole number in 4, 8, 16 or 32 bits. */
export function twosComplement(value: number, width: number): { result?: SignedBits; error?: string } {
  if (!Number.isInteger(value)) return { error: 'Write a whole number, such as -37.' };
  const min = -(2 ** (width - 1));
  const max = 2 ** (width - 1) - 1;
  if (value < min || value > max) return { error: `${value} does not fit in ${width} bits: the range is ${min.toLocaleString('en-US')} to ${max.toLocaleString('en-US')}.` };
  const mag = Math.abs(value).toString(2).padStart(width, '0');
  const steps: string[] = [];
  let bits = mag;
  if (value >= 0) steps.push(`${value} is not negative, so it is just its binary form padded to ${width} bits: ${group4(mag)}.`);
  else {
    const inverted = [...mag].map((b) => (b === '0' ? '1' : '0')).join('');
    bits = (2 ** width + value).toString(2).padStart(width, '0');
    steps.push(`Write +${-value} in ${width} bits: ${group4(mag)}.`, `Invert every bit (one's complement): ${group4(inverted)}.`, `Add 1: ${group4(bits)}.`, `Check: the leading bit is worth −${(2 ** (width - 1)).toLocaleString('en-US')}; adding the other set bits gives ${value}.`);
  }
  const fitsOther = value !== min;
  return {
    result: {
      bits: group4(bits),
      hex: parseInt(bits, 2).toString(16).toUpperCase().padStart(width / 4, '0'),
      onesComplement: fitsOther ? group4(value >= 0 ? mag : [...mag].map((b) => (b === '0' ? '1' : '0')).join('')) : null,
      signMagnitude: fitsOther ? group4((value < 0 ? '1' : '0') + mag.slice(1)) : null,
      min,
      max,
      steps,
    },
  };
}

/** Reads a bit pattern as a two's-complement number. */
export function fromTwosComplement(bitText: string): { value?: number; steps?: string[]; error?: string } {
  const bits = bitText.replace(/[\s_]/g, '');
  if (!/^[01]+$/.test(bits)) return { error: 'Write the pattern using only 0 and 1.' };
  if (bits.length < 2 || bits.length > 32) return { error: 'Use 2 to 32 bits.' };
  const unsigned = parseInt(bits, 2);
  if (bits[0] === '0') return { value: unsigned, steps: [`The leading bit is 0, so the number is positive: ${unsigned}.`] };
  const value = unsigned - 2 ** bits.length;
  const inverted = [...bits].map((b) => (b === '0' ? '1' : '0')).join('');
  return { value, steps: [`The leading bit is 1, so the number is negative.`, `Invert the bits: ${inverted}; add 1: ${(parseInt(inverted, 2) + 1).toString(2).padStart(bits.length, '0')} = ${-value}.`, `So the value is ${value}. (Same thing: ${unsigned} − 2^${bits.length} = ${value}.)`] };
}

export interface Ieee754 {
  sign: string;
  exponent: string;
  mantissa: string;
  hex: string;
  /** The value actually stored, which can differ slightly from what was typed. */
  stored: number;
  exact: boolean;
  kind: 'normal' | 'zero' | 'subnormal' | 'infinity' | 'nan';
  steps: string[];
}

/** IEEE 754 single precision (32 bits): sign, 8-bit exponent with bias 127, 23-bit fraction. */
export function ieee754Single(value: number): Ieee754 {
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, value);
  const raw = view.getUint32(0);
  const bits = raw.toString(2).padStart(32, '0');
  const sign = bits[0]!;
  const exponent = bits.slice(1, 9);
  const mantissa = bits.slice(9);
  const stored = view.getFloat32(0);
  const e = parseInt(exponent, 2);
  const kind: Ieee754['kind'] = Number.isNaN(value) ? 'nan' : !Number.isFinite(stored) ? 'infinity' : stored === 0 ? 'zero' : e === 0 ? 'subnormal' : 'normal';
  const steps: string[] = [`Sign bit: ${sign} (${sign === '1' ? 'negative' : 'positive'}).`];
  if (kind === 'normal') {
    const abs = Math.abs(stored);
    const exp = e - 127;
    const whole = Math.floor(abs);
    const frac = fractionDigits(Math.round((abs - whole) * 2 ** 30), 2 ** 30, 2);
    if (abs < 2 ** 24) steps.push(`${trimNum(Math.abs(value))} in binary is ${whole.toString(2)}${frac.digits ? `.${frac.digits}${frac.exact ? '' : '…'}` : ''}.`);
    steps.push(`Move the point so one 1 is in front of it: 1.${mantissa.replace(/0+$/, '') || '0'} × 2^${exp}.`);
    steps.push(`Exponent: ${exp} + 127 (the bias) = ${e} = ${exponent} in 8 bits.`);
    steps.push(`Fraction: the digits after the point, padded to 23 bits (the leading 1 is not stored): ${mantissa}.`);
  } else if (kind === 'zero') steps.push('Zero is stored with all exponent and fraction bits 0.');
  else if (kind === 'subnormal') steps.push('This number is too small for the normal form, so the exponent bits are all 0 and there is no hidden leading 1 (a subnormal number).');
  else if (kind === 'infinity') steps.push(Number.isFinite(value) ? 'This number is too large for single precision, so it is stored as infinity: exponent all 1s, fraction all 0s.' : 'Infinity: exponent all 1s, fraction all 0s.');
  else steps.push('Not a number (NaN): exponent all 1s and a non-zero fraction.');
  const exact = Number.isNaN(value) || stored === value;
  if (!exact && kind !== 'infinity') steps.push(`${value} cannot be written exactly in 23 fraction bits. The nearest value that can be stored is ${stored}.`);
  return { sign, exponent, mantissa, hex: raw.toString(16).toUpperCase().padStart(8, '0'), stored, exact, kind, steps };
}
