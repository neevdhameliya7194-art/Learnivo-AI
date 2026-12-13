/**
 * Static-1 hazards in a two-level AND-OR (sum-of-products) circuit. Two neighbouring 1-cells of
 * the K-map (one variable changes) that no single product term covers give a hazard: while the
 * variable changes, one AND gate turns off before the other turns on and the output can glitch
 * to 0. The fix adds the consensus term of the two products. A unit-delay simulation (inverter,
 * AND and OR one unit each) shows the glitch. Up to 4 variables A–D. Deterministic, no AI.
 */

export interface SthazardInput {
  /** Variable names, A first (the most significant bit of a minterm number). */
  vars: string[];
  /** Product terms: for each variable 1 (true), 0 (complemented) or null (absent). */
  terms: (0 | 1 | null)[][];
}

export interface StaticHazard {
  /** The changing variable's index. */
  variable: number;
  /** Minterm with the variable 1 and with it 0. */
  high: number;
  low: number;
  /** Terms (indices into the original list) covering each side. */
  fromTerm: number;
  toTerm: number;
  /** The consensus term that covers both cells. */
  consensus: (0 | 1 | null)[];
}

export interface SthazardTrace {
  /** Times 0…T. */
  times: number[];
  input: number[];
  output: number[];
  /** Times when the output is 0 although it should stay 1. */
  glitch: number[];
}

export interface SthazardResult {
  input: SthazardInput;
  /** Minterms where F = 1. */
  ones: number[];
  hazards: StaticHazard[];
  /** Consensus terms added (deduplicated, in the order needed). */
  added: (0 | 1 | null)[][];
  fixed: (0 | 1 | null)[][];
  /** The first hazard's transition simulated before and after the fix. */
  before: SthazardTrace | null;
  after: SthazardTrace | null;
  lines: string[];
  answer: string;
}

export const STHAZARD_VARS = ['A', 'B', 'C', 'D'];

/** A product term as text: AB'C; the constant 1 when every variable is absent. */
export function sthazardTerm(term: (0 | 1 | null)[], vars: string[]): string {
  const s = term.map((v, i) => (v === null ? '' : `${vars[i]}${v === 0 ? "'" : ''}`)).join('');
  return s || '1';
}

export const sthazardSop = (terms: (0 | 1 | null)[][], vars: string[]) => terms.map((t) => sthazardTerm(t, vars)).join(' + ');

const bit = (m: number, i: number, n: number) => (m >> (n - 1 - i)) & 1;
const covers = (t: (0 | 1 | null)[], m: number, n: number) => t.every((v, i) => v === null || v === bit(m, i, n));
const cell = (m: number, vars: string[]) => vars.map((_, i) => bit(m, i, vars.length)).join('');

export function parseSthazard(text: string): { values?: SthazardInput; error?: string } {
  const clean = text.replace(/[’′`]/g, "'").replace(/\s+/g, '').toUpperCase();
  if (!clean) return { error: "Type a sum of products, such as AB' + BC." };
  if (!/^[A-D'+]+$/.test(clean)) return { error: "Use only the variables A to D, ' for NOT and + between terms." };
  const parts = clean.split('+');
  if (parts.some((p) => !p)) return { error: 'Every + needs a product term on both sides.' };
  if (parts.length > 8) return { error: 'Use at most 8 product terms.' };
  const seen = parts.flatMap((p) => [...p.replace(/'/g, '')]);
  const n = Math.max(2, ...seen.map((ch) => ch.charCodeAt(0) - 64));
  const vars = STHAZARD_VARS.slice(0, n);
  const terms: (0 | 1 | null)[][] = [];
  for (const p of parts) {
    if (p.startsWith("'")) return { error: `"${p}": put ' after a variable, as in B'.` };
    const t: (0 | 1 | null)[] = vars.map(() => null);
    const lits = [...p.matchAll(/([A-D])('*)/g)];
    for (const m of lits) {
      const i = m[1]!.charCodeAt(0) - 65;
      const v: 0 | 1 = m[2]!.length % 2 === 1 ? 0 : 1;
      if (t[i] !== null && t[i] !== v) return { error: `"${p}" has both ${m[1]} and ${m[1]}', so it is always 0. Remove it.` };
      t[i] = v;
    }
    terms.push(t);
  }
  return { values: { vars, terms } };
}

/** Unit-delay simulation: x' = NOT x one unit later, each AND one unit, the OR one unit. */
export function sthazardSimulate(terms: (0 | 1 | null)[][], n: number, from: number, to: number, end = 8, at = 2): SthazardTrace {
  const times = Array.from({ length: end + 1 }, (_, t) => t);
  const inputAt = (t: number) => (t < at ? from : to);
  // Before t = 0 everything has settled on `from`; each stage reads the stage before it one unit earlier.
  const lit = (t: number, i: number, v: 0 | 1) => (v === 1 ? bit(inputAt(t), i, n) : 1 - bit(inputAt(t - 1), i, n));
  const and = (t: number, term: (0 | 1 | null)[]) => (term.every((v, i) => v === null || lit(t - 1, i, v) === 1) ? 1 : 0);
  const or = (t: number) => (terms.some((term) => and(t - 1, term) === 1) ? 1 : 0);
  const changing = [...Array(n).keys()].find((i) => bit(from, i, n) !== bit(to, i, n)) ?? 0;
  const output = times.map(or);
  const glitch = times.filter((t) => output[t] === 0);
  return { times, input: times.map((t) => bit(inputAt(t), changing, n)), output, glitch };
}

export function solveSthazard(input: SthazardInput): SthazardResult {
  const { vars, terms } = input;
  const n = vars.length;
  const size = 1 << n;
  const ones = [...Array(size).keys()].filter((m) => terms.some((t) => covers(t, m, n)));
  const hazards: StaticHazard[] = [];
  for (const high of ones) {
    for (let i = 0; i < n; i++) {
      if (bit(high, i, n) !== 1) continue;
      const low = high ^ (1 << (n - 1 - i));
      if (!ones.includes(low)) continue;
      if (terms.some((t) => covers(t, high, n) && covers(t, low, n))) continue;
      const fromTerm = terms.findIndex((t) => covers(t, high, n));
      const toTerm = terms.findIndex((t) => covers(t, low, n));
      const a = terms[fromTerm]!;
      const b = terms[toTerm]!;
      const consensus = vars.map((_, j) => (j === i ? null : a[j] ?? b[j] ?? null));
      hazards.push({ variable: i, high, low, fromTerm, toTerm, consensus });
    }
  }
  // Add consensus terms until every hazard pair is covered by one term.
  const added: (0 | 1 | null)[][] = [];
  for (const h of hazards) {
    const all = [...terms, ...added];
    if (all.some((t) => covers(t, h.high, n) && covers(t, h.low, n))) continue;
    added.push(h.consensus);
  }
  const fixed = [...terms, ...added];
  const first = hazards[0];
  // The glitch shows when the variable falls: the term with the plain literal turns off first.
  const before = first ? sthazardSimulate(terms, n, first.high, first.low) : null;
  const after = first ? sthazardSimulate(fixed, n, first.high, first.low) : null;
  const sop = sthazardSop(terms, vars);
  const describe = (h: StaticHazard) => {
    const others = vars
      .map((v, j) => (j === h.variable ? null : `${v} = ${bit(h.high, j, n)}`))
      .filter((x): x is string => x !== null)
      .join(', ');
    return `${vars[h.variable]} changes with ${others} (${vars.join('')} = ${cell(h.high, vars)} ↔ ${cell(h.low, vars)}): ${sthazardTerm(terms[h.fromTerm]!, vars)} covers one cell and ${sthazardTerm(terms[h.toTerm]!, vars)} the other`;
  };
  const lines = [
    `F = ${sop} is 1 on minterms ${ones.length ? ones.join(', ') : 'none'}`,
    hazards.length
      ? `${hazards.length} pair${hazards.length === 1 ? '' : 's'} of neighbouring 1-cells ${hazards.length === 1 ? 'is' : 'are'} not covered by a single term, so the output can glitch to 0 there (a static-1 hazard)`
      : 'Every pair of neighbouring 1-cells is covered by one term, so this circuit has no static-1 hazard',
    ...hazards.map((h, k) => `Hazard ${k + 1}: ${describe(h)}`),
  ];
  if (added.length) lines.push(`Add the consensus term${added.length === 1 ? '' : 's'} ${added.map((t) => sthazardTerm(t, vars)).join(', ')}: F = ${sthazardSop(fixed, vars)} is the same function with no static-1 hazard`);
  if (before && first) {
    lines.push(
      before.glitch.length
        ? `Simulated with 1 unit per gate: when ${vars[first.variable]} falls at t = 2, the output drops to 0 at t = ${before.glitch.join(', ')} before returning to 1${after && after.glitch.length === 0 ? '; with the consensus term it stays 1' : ''}`
        : `Simulated with 1 unit per gate: no glitch shows when ${vars[first.variable]} falls`,
    );
  }
  const answer = hazards.length
    ? `${hazards.length} static-1 hazard${hazards.length === 1 ? '' : 's'}; add ${added.map((t) => sthazardTerm(t, vars)).join(' + ')}: F = ${sthazardSop(fixed, vars)}.`
    : `No static-1 hazard in F = ${sop}.`;
  return { input, ones, hazards, added, fixed, before, after, lines, answer };
}
