/**
 * Counting necklaces and bracelets with Burnside's lemma:
 *   number of distinct colourings = (1/|G|) · Σ over g in G of k^(cycles of g)
 * for n beads on a circle and k colours.
 *   Rotations (cyclic group, |G| = n): rotating by r places has gcd(n, r) cycles.
 *   Rotations and flips (dihedral group, |G| = 2n): n odd → n flips with (n + 1)/2 cycles;
 *   n even → n/2 flips through two beads with n/2 + 1 cycles and n/2 through two gaps with n/2 cycles.
 * Counts use BigInt, so large answers are exact. Deterministic, no AI.
 */

export const BURNSIDE_LIMITS = { minN: 1, maxN: 30, maxK: 10, maxList: 5000 } as const;

export type BurnsideGroup = 'rotations' | 'dihedral';

export interface BurnsideInput {
  n: number;
  k: number;
  group: BurnsideGroup;
}

export interface BurnsideElement {
  label: string;
  /** How many group elements share this row. */
  count: number;
  cycles: number;
  /** k^cycles colourings left unchanged by each element. */
  fixed: bigint;
}

export interface BurnsideResult {
  input: BurnsideInput;
  order: number;
  elements: BurnsideElement[];
  total: bigint;
  answer: bigint;
  /** k^n colourings before symmetry is taken into account. */
  all: bigint;
  /** One representative (the smallest word) of each orbit, when k^n is small enough to list. */
  listed: number[][] | null;
  working: string;
  sentence: string;
}

function gcdOf(a: number, b: number): number {
  return b === 0 ? a : gcdOf(b, a % b);
}

export function parseBurnside(nText: string, kText: string, group: BurnsideGroup): { values?: BurnsideInput; error?: string } {
  const lim = BURNSIDE_LIMITS;
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < lim.minN || n > lim.maxN) return { error: `The number of beads is a whole number from ${lim.minN} to ${lim.maxN}.` };
  const k = Number(kText.trim());
  if (!kText.trim() || !Number.isInteger(k) || k < 1 || k > lim.maxK) return { error: `The number of colours is a whole number from 1 to ${lim.maxK}.` };
  if (group !== 'rotations' && group !== 'dihedral') return { error: 'Choose rotations only, or rotations and flips.' };
  return { values: { n, k, group } };
}

/** The group elements as permutations of bead positions (for brute-force checks and listing). */
export function burnsidePermutations(n: number, group: BurnsideGroup): number[][] {
  const perms: number[][] = [];
  for (let r = 0; r < n; r++) perms.push(Array.from({ length: n }, (_, i) => (i + r) % n));
  if (group === 'dihedral') for (let r = 0; r < n; r++) perms.push(Array.from({ length: n }, (_, i) => (((r - i) % n) + n) % n));
  return perms;
}

function cyclesOf(p: readonly number[]): number {
  const seen = new Array<boolean>(p.length).fill(false);
  let c = 0;
  for (let i = 0; i < p.length; i++) {
    if (seen[i]) continue;
    c++;
    for (let j = i; !seen[j]; j = p[j]!) seen[j] = true;
  }
  return c;
}

/** Count orbits by brute force: the number of words that are the smallest in their orbit. */
export function burnsideBrute(n: number, k: number, group: BurnsideGroup): { count: number; reps: number[][] } {
  const perms = burnsidePermutations(n, group);
  const reps: number[][] = [];
  const total = Math.pow(k, n);
  const word = new Array<number>(n).fill(0);
  for (let x = 0; x < total; x++) {
    let v = x;
    for (let i = n - 1; i >= 0; i--) {
      word[i] = v % k;
      v = Math.floor(v / k);
    }
    let smallest = true;
    for (const p of perms) {
      const img = p.map((j) => word[j]!);
      // Compare lexicographically; the representative is the smallest image.
      for (let i = 0; i < n; i++) {
        if (img[i]! < word[i]!) {
          smallest = false;
          break;
        }
        if (img[i]! > word[i]!) break;
      }
      if (!smallest) break;
    }
    if (smallest) reps.push([...word]);
  }
  return { count: reps.length, reps };
}

const pow = (k: number, c: number) => BigInt(k) ** BigInt(c);

/** Group a big number in threes with commas for reading. */
export function fmtBig(v: bigint): string {
  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function solveBurnside(input: BurnsideInput): BurnsideResult {
  const { n, k, group } = input;
  const elements: BurnsideElement[] = [];
  for (let r = 0; r < n; r++) {
    const c = gcdOf(n, r);
    elements.push({ label: r === 0 ? 'no turn' : `turn ${r}`, count: 1, cycles: c, fixed: pow(k, c) });
  }
  if (group === 'dihedral') {
    if (n === 1) elements.push({ label: 'flip', count: 1, cycles: 1, fixed: pow(k, 1) });
    else if (n % 2 === 1) elements.push({ label: 'flip on a bead', count: n, cycles: (n + 1) / 2, fixed: pow(k, (n + 1) / 2) });
    else {
      elements.push({ label: 'flip on beads', count: n / 2, cycles: n / 2 + 1, fixed: pow(k, n / 2 + 1) });
      elements.push({ label: 'flip on gaps', count: n / 2, cycles: n / 2, fixed: pow(k, n / 2) });
    }
  }
  const order = group === 'rotations' ? n : 2 * n;
  const total = elements.reduce((s, e) => s + BigInt(e.count) * e.fixed, 0n);
  const answer = total / BigInt(order);
  const all = pow(k, n);
  const listed = Math.pow(k, n) <= BURNSIDE_LIMITS.maxList ? burnsideBrute(n, k, group).reps : null;
  // Rotations with the same number of cycles are grouped, largest first, then the flips.
  const rot = new Map<number, number>();
  for (const e of elements.slice(0, n)) rot.set(e.cycles, (rot.get(e.cycles) ?? 0) + 1);
  const grouped = [...[...rot.entries()].sort((a, b) => b[0] - a[0]).map(([cycles, count]) => ({ cycles, count })), ...elements.slice(n).map((e) => ({ cycles: e.cycles, count: e.count }))];
  const terms = grouped.map((e) => (e.count === 1 ? `${k}^${e.cycles}` : `${e.count}·${k}^${e.cycles}`));
  const working = `(1/${order})(${terms.join(' + ')}) = ${fmtBig(total)} / ${order} = ${fmtBig(answer)}`;
  const one = answer === 1n;
  const what = group === 'rotations' ? `necklace${one ? '' : 's'} (turning allowed)` : `bracelet${one ? '' : 's'} (turning and flipping allowed)`;
  const sentence =
    `With ${k} colour${k === 1 ? '' : 's'} there ${one ? 'is' : 'are'} ${fmtBig(answer)} different ${what} of ${n} bead${n === 1 ? '' : 's'}, out of ${fmtBig(all)} colourings of the beads in a fixed row. ` +
    `Burnside’s lemma averages the colourings each of the ${order} symmetries leaves unchanged: ${working}.`;
  return { input, order, elements, total, answer, all, listed, working, sentence };
}
