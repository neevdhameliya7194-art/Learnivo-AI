/**
 * Programmable logic: several output functions of the same inputs, built in a PLA, a PAL or a PROM.
 *   1. a PLA has a programmable AND array and a programmable OR array, so one product term can feed
 *      several outputs. The fewest product terms are found exactly: candidates are the prime
 *      implicants of every product of outputs (multiple-output primes), and a branch-and-bound
 *      search picks the fewest terms, then the fewest literals, then the fewest OR connections;
 *   2. a PAL has a fixed OR array: every output has its own product terms, so nothing is shared and
 *      each output is minimised alone (Quine–McCluskey, qm.ts);
 *   3. a PROM has a fixed AND array (a full decoder, all 2ⁿ minterms) and a programmable OR array.
 * Variables are A, B, C, D with A the most significant bit. Deterministic, no AI.
 */
import { qmTerm, solveQm } from './qm';

export const PLA_LIMITS = { minVars: 2, maxVars: 4, maxOutputs: 4, maxNodes: 200000 } as const;

export interface PlaInput {
  n: number;
  outputs: { name: string; minterms: number[] }[];
}

export interface PlaTerm {
  /** T1, T2… in the order the outputs first use them. */
  name: string;
  /** e.g. "1-0": 1 (true input), 0 (complemented input) or − (not connected), A first. */
  bits: string;
  term: string;
  literals: number;
  /** Names of the outputs whose OR gate takes this term. */
  usedBy: string[];
}

export interface PlaOutput {
  name: string;
  minterms: number[];
  /** The sum of products this output gets from the PLA's shared terms. */
  sop: string;
  /** Names of the PLA terms this output uses. */
  terms: string[];
  /** The output minimised on its own (as a PAL builds it) and how many terms that takes. */
  alone: string;
  aloneTerms: number;
}

export interface PlaResult {
  input: PlaInput;
  vars: string[];
  outputs: PlaOutput[];
  terms: PlaTerm[];
  /** Terms used by two or more outputs. */
  shared: number;
  /** Product terms a PAL needs: each output's own minimal terms, nothing shared. */
  palTerms: number;
  /** Connections programmed in the AND array (one per literal) and the OR array (one per use). */
  andLinks: number;
  orLinks: number;
  /** Size n × k × m as textbooks write it. */
  plaSize: string;
  /** PROM: 2ⁿ words of m bits. */
  promWords: number;
  promBits: number;
  /** False only if the search hit its node limit and shows the best PLA found. */
  exact: boolean;
  answer: string;
}

const VARS = ['A', 'B', 'C', 'D'];

export function parsePla(varsText: string, functionsText: string): { values?: PlaInput; error?: string } {
  const n = Number(varsText.trim());
  if (!Number.isInteger(n) || n < PLA_LIMITS.minVars || n > PLA_LIMITS.maxVars) return { error: `Use ${PLA_LIMITS.minVars} to ${PLA_LIMITS.maxVars} input variables.` };
  const parts = functionsText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type at least one output function, such as F1: 1 3 5 7.' };
  if (parts.length > PLA_LIMITS.maxOutputs) return { error: `Use at most ${PLA_LIMITS.maxOutputs} output functions, separated by semicolons.` };
  const top = 2 ** n - 1;
  const outputs: PlaInput['outputs'] = [];
  for (const [i, part] of parts.entries()) {
    const named = /^([A-Za-z][A-Za-z0-9]{0,5})\s*[:=]\s*(.*)$/.exec(part);
    const name = named ? named[1]! : `F${i + 1}`;
    if (outputs.some((o) => o.name.toLowerCase() === name.toLowerCase())) return { error: `Two outputs are both called ${name}.` };
    const list = (named ? named[2]! : part)
      .replace(/^\s*[Σ∑]?\s*m?\s*\(?/i, '')
      .replace(/\)\s*$/, '')
      .split(/[\s,]+/)
      .filter(Boolean);
    const minterms: number[] = [];
    for (const p of list) {
      if (!/^\d+$/.test(p)) return { error: `In ${name}, "${p.slice(0, 10)}" is not a minterm number.` };
      const v = Number(p);
      if (v > top) return { error: `In ${name}, minterm ${v} is too big: with ${n} variables they go from 0 to ${top}.` };
      if (minterms.includes(v)) return { error: `In ${name}, minterm ${v} is listed twice.` };
      minterms.push(v);
    }
    outputs.push({ name, minterms: minterms.sort((a, b) => a - b) });
  }
  return { values: { n, outputs } };
}

/** True when the term with these bits is 1 for input value v. */
export function plaTermCovers(bits: string, v: number): boolean {
  const n = bits.length;
  for (let i = 0; i < n; i++) {
    const bit = (v >> (n - 1 - i)) & 1;
    if (bits[i] !== '-' && Number(bits[i]) !== bit) return false;
  }
  return true;
}

interface Cube {
  bits: string;
  mask: number;
  literals: number;
}

function allCubes(n: number): Cube[] {
  const out: Cube[] = [];
  const total = 3 ** n;
  for (let k = 0; k < total; k++) {
    let bits = '';
    let x = k;
    for (let i = 0; i < n; i++) {
      bits = '01-'[x % 3]! + bits;
      x = Math.floor(x / 3);
    }
    let mask = 0;
    for (let v = 0; v < 2 ** n; v++) if (plaTermCovers(bits, v)) mask |= 1 << v;
    out.push({ bits, mask, literals: [...bits].filter((b) => b !== '-').length });
  }
  return out;
}

/** Multiple-output primes: the prime implicants of the AND of every non-empty set of outputs. */
function candidates(n: number, on: number[]): { cube: Cube; implies: number }[] {
  const cubes = allCubes(n);
  const byBits = new Map(cubes.map((c) => [c.bits, c]));
  const found = new Map<string, Cube>();
  for (let sub = 1; sub < 1 << on.length; sub++) {
    let g = (1 << (2 ** n)) - 1;
    for (let f = 0; f < on.length; f++) if (sub & (1 << f)) g &= on[f]!;
    if (!g) continue;
    for (const c of cubes) {
      if ((c.mask & g) !== c.mask) continue;
      // Prime for g: freeing any one bound input leaves g.
      const maximal = [...c.bits].every((b, i) => b === '-' || (byBits.get(c.bits.slice(0, i) + '-' + c.bits.slice(i + 1))!.mask & g) !== byBits.get(c.bits.slice(0, i) + '-' + c.bits.slice(i + 1))!.mask);
      if (maximal) found.set(c.bits, c);
    }
  }
  return [...found.values()]
    .map((cube) => ({ cube, implies: on.reduce((s, f, i) => ((cube.mask & f) === cube.mask ? s | (1 << i) : s), 0) }))
    .sort((a, b) => a.cube.literals - b.cube.literals || (a.cube.bits < b.cube.bits ? 1 : a.cube.bits > b.cube.bits ? -1 : 0));
}

type Cost = [number, number, number];
const less = (a: Cost, b: Cost) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Fewest shared terms covering every output; returns, for each chosen candidate, the outputs that use it. */
function minimise(n: number, on: number[]): { cands: { cube: Cube; implies: number }[]; use: Map<number, number>; exact: boolean } {
  const cands = candidates(n, on);
  let best: { cost: Cost; use: Map<number, number> } | null = null;
  let nodes = 0;
  let exact = true;
  const use = new Map<number, number>();
  const covered = on.map(() => 0);
  const rec = (cost: Cost) => {
    if (++nodes > PLA_LIMITS.maxNodes) {
      exact = false;
      return;
    }
    if (best && less(cost, best.cost) >= 0) return;
    let pick: { f: number; opts: number[] } | null = null;
    for (let f = 0; f < on.length && (!pick || pick.opts.length > 1); f++) {
      const left = on[f]! & ~covered[f]!;
      for (let v = 0; v < 2 ** n && left; v++) {
        if (!(left & (1 << v))) continue;
        const opts = cands.map((_, i) => i).filter((i) => cands[i]!.implies & (1 << f) && cands[i]!.cube.mask & (1 << v));
        if (!pick || opts.length < pick.opts.length) pick = { f, opts };
        if (opts.length === 1) break;
      }
    }
    if (!pick) {
      best = { cost: [...cost], use: new Map(use) };
      return;
    }
    const { f } = pick;
    // Terms already built first: reusing one adds only an OR connection.
    const opts = [...pick.opts].sort((a, b) => Number(use.has(b)) - Number(use.has(a)));
    for (const i of opts) {
      const had = use.get(i);
      const before = covered[f]!;
      use.set(i, (had ?? 0) | (1 << f));
      covered[f] = before | cands[i]!.cube.mask;
      rec([cost[0] + (had === undefined ? 1 : 0), cost[1] + (had === undefined ? cands[i]!.cube.literals : 0), cost[2] + 1]);
      covered[f] = before;
      if (had === undefined) use.delete(i);
      else use.set(i, had);
      if (nodes > PLA_LIMITS.maxNodes) break;
    }
  };
  rec([0, 0, 0]);
  return { cands, use: best ? (best as { use: Map<number, number> }).use : new Map(), exact };
}

export function solvePla(input: PlaInput): PlaResult {
  const { n } = input;
  const vars = VARS.slice(0, n);
  const on = input.outputs.map((o) => o.minterms.reduce((s, v) => s | (1 << v), 0));
  const { cands, use, exact } = minimise(n, on);
  const chosen = [...use.keys()].sort((a, b) => a - b);
  const terms: PlaTerm[] = [];
  const nameOf = new Map<number, string>();
  const outputs: PlaOutput[] = input.outputs.map((o, f) => {
    const mine = chosen.filter((i) => use.get(i)! & (1 << f));
    for (const i of mine)
      if (!nameOf.has(i)) {
        const cube = cands[i]!.cube;
        nameOf.set(i, `T${terms.length + 1}`);
        terms.push({ name: `T${terms.length + 1}`, bits: cube.bits, term: qmTerm(cube.bits, vars), literals: cube.literals, usedBy: [] });
      }
    const q = o.minterms.length ? solveQm({ n, minterms: o.minterms, dontCares: [] }) : null;
    return {
      name: o.name,
      minterms: o.minterms,
      sop: mine.length ? mine.map((i) => qmTerm(cands[i]!.cube.bits, vars)).join(' + ') : '0',
      terms: mine.map((i) => nameOf.get(i)!),
      alone: q ? q.sop : '0',
      aloneTerms: q ? q.chosen.length : 0,
    };
  });
  for (const o of outputs) for (const t of o.terms) terms.find((x) => x.name === t)!.usedBy.push(o.name);
  const k = terms.length;
  const m = outputs.length;
  const shared = terms.filter((t) => t.usedBy.length > 1).length;
  const palTerms = outputs.reduce((s, o) => s + o.aloneTerms, 0);
  const andLinks = terms.reduce((s, t) => s + t.literals, 0);
  const orLinks = outputs.reduce((s, o) => s + o.terms.length, 0);
  const plaSize = `${n} × ${k} × ${m}`;
  const promWords = 2 ** n;
  const promBits = promWords * m;
  const answer = `The PLA needs ${k} product term${k === 1 ? '' : 's'} (${plaSize}), ${shared} shared by more than one output; a PAL needs ${palTerms}, and a PROM stores ${promWords} × ${m} = ${promBits} bits.`;
  return { input, vars, outputs, terms, shared, palTerms, andLinks, orLinks, plaSize, promWords, promBits, exact, answer };
}
