/**
 * A partially ordered set of positive whole numbers under divisibility (x ≤ y when x divides y):
 * the covering pairs that make the Hasse diagram, each element's level, minimal and maximal
 * elements, least and greatest elements, a longest chain, the upper and lower bounds of two
 * chosen elements with their least upper bound and greatest lower bound, and whether the
 * poset is a lattice. "D30" is shorthand for the divisors of 30. Deterministic, no AI.
 */

export const POSET_LIMITS = { minSize: 2, maxSize: 16, maxValue: 10000 } as const;

export interface PosetInput {
  /** The elements in increasing order. */
  els: number[];
  a: number;
  b: number;
}

export interface PosetResult {
  input: PosetInput;
  /** Hasse diagram edges [lower, upper]: upper covers lower. */
  covers: [number, number][];
  /** Level of each element (0 for minimal), by the longest chain below it; same order as els. */
  levels: number[];
  /** Ordered pairs (x, y) with x dividing y, including x = y. */
  relationCount: number;
  minimal: number[];
  maximal: number[];
  least: number | null;
  greatest: number | null;
  /** A longest chain, from bottom to top. */
  chain: number[];
  upper: number[];
  lower: number[];
  lub: number | null;
  glb: number | null;
  isLattice: boolean;
  /** The first pair (in order) that has no least upper bound or no greatest lower bound. */
  failure: { x: number; y: number; missing: 'lub' | 'glb' } | null;
  answer: string;
  lines: string[];
}

const leq = (x: number, y: number) => y % x === 0;

function divisors(n: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= n; d++) if (n % d === 0) out.push(d);
  return out;
}

export function parsePoset(setText: string, aText: string, bText: string): { values?: PosetInput; error?: string } {
  const t = setText.trim();
  if (!t) return { error: 'Type the elements, such as 1 2 3 6, or D30 for the divisors of 30.' };
  let els: number[];
  const d = /^d\s*(\d+)$/i.exec(t);
  if (d) {
    const n = Number(d[1]);
    if (n < 2 || n > POSET_LIMITS.maxValue) return { error: `Use Dn with n from 2 to ${POSET_LIMITS.maxValue}.` };
    els = divisors(n);
    if (els.length > POSET_LIMITS.maxSize) return { error: `D${n} has ${els.length} divisors: pick a number with at most ${POSET_LIMITS.maxSize}.` };
  } else {
    els = [];
    for (const part of t.split(/[\s,]+/).filter(Boolean)) {
      if (!/^\d+$/.test(part) || Number(part) < 1 || Number(part) > POSET_LIMITS.maxValue) return { error: `"${part}" is not a whole number from 1 to ${POSET_LIMITS.maxValue}.` };
      const v = Number(part);
      if (els.includes(v)) return { error: `${v} is listed twice: give each element once.` };
      els.push(v);
    }
    if (els.length < POSET_LIMITS.minSize || els.length > POSET_LIMITS.maxSize) return { error: `Use ${POSET_LIMITS.minSize} to ${POSET_LIMITS.maxSize} elements.` };
    els.sort((x, y) => x - y);
  }
  const pick = (text: string, name: 'a' | 'b'): number | string => {
    const v = Number(text.trim());
    if (text.trim() === '' || !els.includes(v)) return `Pick ${name} from the set: ${els.join(', ')}.`;
    return v;
  };
  const a = pick(aText, 'a');
  if (typeof a === 'string') return { error: a };
  const b = pick(bText, 'b');
  if (typeof b === 'string') return { error: b };
  return { values: { els, a, b } };
}

/** The least element of xs in the order, if one divides all the others. */
const leastOf = (xs: number[]) => xs.find((u) => xs.every((v) => leq(u, v))) ?? null;
const greatestOf = (xs: number[]) => xs.find((u) => xs.every((v) => leq(v, u))) ?? null;

export function solvePoset(input: PosetInput): PosetResult {
  const { els, a, b } = input;
  const covers: [number, number][] = [];
  for (const x of els)
    for (const y of els) if (x !== y && leq(x, y) && !els.some((z) => z !== x && z !== y && leq(x, z) && leq(z, y))) covers.push([x, y]);
  // Levels and a longest chain: elements in increasing order, so every divisor comes first.
  const level = new Map<number, number>();
  const prev = new Map<number, number | null>();
  for (const y of els) {
    let best = 0;
    let from: number | null = null;
    for (const [x, z] of covers)
      if (z === y && level.get(x)! + 1 > best) {
        best = level.get(x)! + 1;
        from = x;
      }
    level.set(y, best);
    prev.set(y, from);
  }
  const levels = els.map((x) => level.get(x)!);
  let top = els[0]!;
  for (const x of els) if (level.get(x)! > level.get(top)!) top = x;
  const chain: number[] = [];
  for (let cur: number | null = top; cur !== null; cur = prev.get(cur)!) chain.unshift(cur);
  let relationCount = 0;
  for (const x of els) for (const y of els) if (leq(x, y)) relationCount++;
  const minimal = els.filter((x) => !els.some((z) => z !== x && leq(z, x)));
  const maximal = els.filter((x) => !els.some((z) => z !== x && leq(x, z)));
  const least = leastOf(els);
  const greatest = greatestOf(els);
  const ubs = (x: number, y: number) => els.filter((u) => leq(x, u) && leq(y, u));
  const lbs = (x: number, y: number) => els.filter((l) => leq(l, x) && leq(l, y));
  const upper = ubs(a, b);
  const lower = lbs(a, b);
  const lub = leastOf(upper);
  const glb = greatestOf(lower);
  let failure: PosetResult['failure'] = null;
  outer: for (const [i, x] of els.entries())
    for (const y of els.slice(i + 1)) {
      if (leastOf(ubs(x, y)) === null) {
        failure = { x, y, missing: 'lub' };
        break outer;
      }
      if (greatestOf(lbs(x, y)) === null) {
        failure = { x, y, missing: 'glb' };
        break outer;
      }
    }
  const isLattice = failure === null;
  const list = (xs: number[]) => (xs.length ? xs.join(', ') : 'none');
  const boundLine = (kind: 'Upper' | 'Lower', xs: number[], best: number | null, name: string) =>
    `${kind} bounds of {${a}, ${b}}: ${list(xs)}. ${name}: ${
      best !== null ? String(best) : xs.length ? `none, because no ${kind === 'Upper' ? 'upper bound divides all the others' : 'lower bound is divisible by all the others'}` : `none, because there is no ${kind.toLowerCase()} bound at all`
    }.`;
  let latticeLine: string;
  if (failure) {
    const bounds = failure.missing === 'lub' ? ubs(failure.x, failure.y) : lbs(failure.x, failure.y);
    latticeLine = `Not a lattice: {${failure.x}, ${failure.y}} has no ${failure.missing === 'lub' ? 'least upper bound' : 'greatest lower bound'} (${failure.missing === 'lub' ? 'upper' : 'lower'} bounds: ${list(bounds)}).`;
  } else latticeLine = 'Every pair has a least upper bound and a greatest lower bound, so this poset is a lattice.';
  const lines = [
    `Order: x ≤ y when x divides y. Reflexive, antisymmetric and transitive, so a partial order: ${relationCount} ordered pairs, ${relationCount - els.length} with x ≠ y.`,
    `Hasse diagram (y covers x: x divides y with nothing in between): ${covers.map(([x, y]) => `${x}–${y}`).join(', ')}. ${covers.length} edge${covers.length === 1 ? '' : 's'}.`,
    `Minimal: ${list(minimal)}; maximal: ${list(maximal)}. Least element: ${least ?? 'none'}; greatest element: ${greatest ?? 'none'}.`,
    `A longest chain: ${chain.join(' < ')} (${chain.length} element${chain.length === 1 ? '' : 's'}).`,
    boundLine('Upper', upper, lub, `Least upper bound (join) ${a} ∨ ${b}`),
    boundLine('Lower', lower, glb, `Greatest lower bound (meet) ${a} ∧ ${b}`),
    latticeLine,
  ];
  const answer = `${a} ∨ ${b} = ${lub ?? 'none'}, ${a} ∧ ${b} = ${glb ?? 'none'}; ${isLattice ? 'a lattice' : 'not a lattice'}, ${covers.length} Hasse edge${covers.length === 1 ? '' : 's'}.`;
  return { input, covers, levels, relationCount, minimal, maximal, least, greatest, chain, upper, lower, lub, glb, isLattice, failure, answer, lines };
}
