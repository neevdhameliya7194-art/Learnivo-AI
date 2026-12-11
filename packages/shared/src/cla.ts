/**
 * Carry-lookahead adder: propagate Pi = Ai XOR Bi and generate Gi = Ai AND Bi for every bit, every
 * carry Ci+1 = Gi + Pi·Ci with the bit that generated it, the sum bits, the 4-bit group P* and G*,
 * and when each carry and sum is ready in a ripple-carry adder, in 4-bit lookahead blocks that ripple
 * from block to block, and in a full one-level lookahead adder. Deterministic, no AI.
 *
 * Timing model (stated on the page): every AND, OR and XOR gate takes one gate delay Δ whatever its
 * fan-in. A ripple-carry full adder makes its carry out with a two-level AND–OR circuit straight from
 * its inputs, so each stage adds 2Δ.
 */

export interface ClaInput {
  /** Bits most significant first, both the same length. */
  a: string;
  b: string;
  cin: 0 | 1;
}

export interface ClaBit {
  i: number;
  a: 0 | 1;
  b: 0 | 1;
  p: 0 | 1;
  g: 0 | 1;
  /** Carry into this bit. */
  c: 0 | 1;
  s: 0 | 1;
}

export interface ClaCarry {
  /** Carry Ci (into bit i, or the carry out when i = n), i ≥ 1. */
  i: number;
  value: 0 | 1;
  /** The bit that generated it, or −1 when it is the carry-in passed along, or null when it is 0. */
  from: number | null;
  /** The expression with symbols, e.g. "C2 = G1 + P1·G0 + P1·P0·C0". */
  formula: string;
  /** The same with the numbers put in. */
  numbers: string;
  why: string;
}

export interface ClaScheme {
  id: 'ripple' | 'block' | 'full';
  name: string;
  /** Ready time in Δ of C1 … Cn (index 0 is C1). */
  carries: number[];
  /** Ready time in Δ of S0 … Sn−1. */
  sums: number[];
  carryOut: number;
  lastSum: number;
}

export interface ClaGroup {
  /** Lowest bit of the group. */
  lo: number;
  hi: number;
  p: 0 | 1;
  g: 0 | 1;
  line: string;
}

export interface ClaResult {
  input: ClaInput;
  n: number;
  /** Bits with index 0 the least significant. */
  bits: ClaBit[];
  carries: ClaCarry[];
  sum: string;
  cout: 0 | 1;
  aValue: number;
  bValue: number;
  total: number;
  groups: ClaGroup[];
  schemes: ClaScheme[];
  answer: string;
}

export const CLA_MAX_BITS = 16;

/** Groups of four from the right: 10110 → "1 0110". */
export function claBits(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 4 === 0) out += ' ';
    out += s[i];
  }
  return out;
}

export function parseCla(aText: string, bText: string, cin: 0 | 1): { values?: ClaInput; error?: string } {
  const clean = (t: string) => t.replace(/[\s_]/g, '').replace(/^0b/i, '');
  const a = clean(aText);
  const b = clean(bText);
  for (const [name, v, raw] of [['A', a, aText], ['B', b, bText]] as const) {
    if (v === '') return { error: `Type ${name} in binary, such as 1011.` };
    if (!/^[01]+$/.test(v)) return { error: `"${raw.trim()}" is not a binary number: ${name} may contain only 0s and 1s.` };
    if (v.length > CLA_MAX_BITS) return { error: `${name} has ${v.length} bits; this lab adds up to ${CLA_MAX_BITS} bits.` };
  }
  const n = Math.max(a.length, b.length);
  return { values: { a: a.padStart(n, '0'), b: b.padStart(n, '0'), cin } };
}

const bit = (x: number) => (x ? 1 : 0) as 0 | 1;

export function solveCla(input: ClaInput): ClaResult {
  const n = input.a.length;
  const A = input.a.split('').reverse().map(Number);
  const B = input.b.split('').reverse().map(Number);
  const bits: ClaBit[] = [];
  let c: 0 | 1 = input.cin;
  const carryIn: (0 | 1)[] = [c];
  for (let i = 0; i < n; i++) {
    const p = bit(A[i]! ^ B[i]!);
    const g = bit(A[i]! & B[i]!);
    bits.push({ i, a: bit(A[i]!), b: bit(B[i]!), p, g, c, s: bit(p ^ c) });
    c = bit(g | (p & c));
    carryIn.push(c);
  }
  const cout = c;

  // Ci = G(i−1) + P(i−1)G(i−2) + … + P(i−1)…P0·C0; the carry is 1 when one term is 1.
  const carries: ClaCarry[] = [];
  for (let i = 1; i <= n; i++) {
    const termsSym: string[] = [];
    const termsNum: string[] = [];
    let from: number | null = null;
    for (let j = i - 1; j >= -1; j--) {
      const ps: number[] = [];
      for (let k = i - 1; k > j; k--) ps.push(k);
      const head = j >= 0 ? `G${j}` : 'C0';
      const headVal = j >= 0 ? bits[j]!.g : input.cin;
      termsSym.push([...ps.map((k) => `P${k}`), head].join('·'));
      termsNum.push([...ps.map((k) => String(bits[k]!.p)), String(headVal)].join('·'));
      if (from === null && headVal === 1 && ps.every((k) => bits[k]!.p === 1)) from = j;
    }
    const value = carryIn[i]!;
    const through = (lo: number) => (lo <= i - 1 ? (lo === i - 1 ? `bit ${lo} propagates it (P${lo} = 1)` : `bits ${lo} ${lo === i - 2 ? 'and' : 'to'} ${i - 1} propagate it (all P = 1)`) : '');
    let why: string;
    if (value === 0) why = 'No bit below generates a carry that reaches here: every term is 0.';
    else if (from === -1) why = `The carry-in C0 = 1 travels all the way: ${through(0)}.`;
    else if (from === i - 1) why = `Bit ${from} generates it: A${from} = B${from} = 1, so G${from} = 1.`;
    else why = `Bit ${from} generates it (G${from} = 1) and ${through(from! + 1)}.`;
    carries.push({ i, value, from: value ? from : null, formula: `C${i} = ${termsSym.join(' + ')}`, numbers: `C${i} = ${termsNum.join(' + ')} = ${value}`, why });
  }

  const groups: ClaGroup[] = [];
  for (let lo = 0; lo < n; lo += 4) {
    const hi = Math.min(n - 1, lo + 3);
    let p = 1;
    for (let k = lo; k <= hi; k++) p &= bits[k]!.p;
    // G* = G(hi) + P(hi)G(hi−1) + … + P(hi)…P(lo+1)G(lo)
    let g = 0;
    let run = 1;
    for (let k = hi; k >= lo; k--) {
      g |= run & bits[k]!.g;
      run &= bits[k]!.p;
    }
    const ps = Array.from({ length: hi - lo + 1 }, (_, t) => `P${hi - t}`).join('·');
    groups.push({ lo, hi, p: bit(p), g: bit(g), line: `Bits ${lo}–${hi}: P* = ${ps} = ${p}; G* = ${g} (${g ? 'the group makes a carry by itself' : p ? 'the group only passes a carry along' : 'the group neither makes nor passes a carry'}).` });
  }

  const ripple: ClaScheme = {
    id: 'ripple',
    name: 'Ripple-carry',
    carries: Array.from({ length: n }, (_, k) => 2 * (k + 1)),
    sums: Array.from({ length: n }, (_, i) => 2 * i + 1),
    carryOut: 2 * n,
    lastSum: 2 * n - 1,
  };
  const blockC: number[] = [0];
  for (let i = 1; i <= n; i++) {
    const base = 4 * Math.floor((i - 1) / 4);
    blockC.push(Math.max(1, blockC[base]!) + 2);
  }
  const block: ClaScheme = {
    id: 'block',
    name: '4-bit lookahead blocks, rippling',
    carries: blockC.slice(1),
    sums: Array.from({ length: n }, (_, i) => Math.max(1, blockC[i]!) + 1),
    carryOut: blockC[n]!,
    lastSum: 0,
  };
  block.lastSum = Math.max(...block.sums);
  const full: ClaScheme = {
    id: 'full',
    name: 'Full lookahead (one level)',
    carries: Array.from({ length: n }, () => 3),
    sums: Array.from({ length: n }, (_, i) => (i === 0 ? 2 : 4)),
    carryOut: 3,
    lastSum: n === 1 ? 2 : 4,
  };

  const aValue = parseInt(input.a, 2);
  const bValue = parseInt(input.b, 2);
  const total = aValue + bValue + input.cin;
  const sum = bits
    .map((x) => x.s)
    .reverse()
    .join('');
  const answer =
    `${claBits(input.a)} + ${claBits(input.b)}${input.cin ? ' + 1' : ''} = ${cout} ${claBits(sum)} (${aValue} + ${bValue}${input.cin ? ' + 1' : ''} = ${total}). ` +
    `Carry-out ready after ${ripple.carryOut}Δ by ripple carry, ${full.carryOut}Δ with full lookahead${n > 4 ? `, ${block.carryOut}Δ with 4-bit blocks` : ''}.`;
  return { input, n, bits, carries, sum, cout, aValue, bValue, total, groups, schemes: [ripple, block, full], answer };
}
