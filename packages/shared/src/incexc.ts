/**
 * Inclusion–exclusion on multiples: how many of 1, 2, …, N are divisible by at least one, none, or exactly m
 * of the numbers d1, …, dk (k = 2 to 4). Each intersection "divisible by every number in S" has
 * ⌊N / lcm(S)⌋ members, so
 *   |A1 ∪ … ∪ Ak| = S1 − S2 + S3 − …,  Sj = Σ over j-element subsets of ⌊N / lcm⌋,
 *   exactly m = Σ_{j ≥ m} (−1)^(j − m) C(j, m) Sj.
 * Deterministic, no AI.
 */

export const INCEXC_LIMITS = { maxN: 1_000_000_000_000, minK: 2, maxK: 4, maxD: 1_000_000 } as const;

export interface IncExcInput {
  n: number;
  divisors: number[];
}

export interface IncExcTerm {
  /** Indices into the divisors, in order. */
  set: number[];
  /** lcm of the chosen divisors, or Infinity once it passes N. */
  lcm: number;
  /** ⌊N / lcm⌋. */
  count: number;
  /** +1 for odd-sized sets, −1 for even. */
  sign: 1 | -1;
}

export interface IncExcResult {
  input: IncExcInput;
  terms: IncExcTerm[];
  /** S1 … Sk. */
  sums: number[];
  union: number;
  none: number;
  /** exactly[m] for m = 0 … k. */
  exactly: number[];
  /** Venn regions: for each non-empty membership pattern (bit mask over the divisors), the numbers in exactly those sets. */
  regions: { mask: number; count: number }[];
  answer: string;
}

const show = (v: number) => String(v);

function gcdOf(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** lcm of the values, or Infinity once it exceeds the cap. */
function lcmCapped(values: number[], cap: number): number {
  let l = 1;
  for (const v of values) {
    l = (l / gcdOf(l, v)) * v;
    if (l > cap) return Infinity;
  }
  return l;
}

function binom(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

export function parseIncExc(n: string, divisors: string): { values?: IncExcInput; error?: string } {
  const L = INCEXC_LIMITS;
  const t = n.trim().replace(/,/g, '');
  if (!/^\d+$/.test(t) || Number(t) < 1 || Number(t) > L.maxN) return { error: `N is a whole number from 1 to ${L.maxN}.` };
  const parts = divisors
    .split(/[,\s]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < L.minK || parts.length > L.maxK) return { error: `Enter ${L.minK} to ${L.maxK} divisors, separated by commas.` };
  const ds: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p) || Number(p) < 2 || Number(p) > L.maxD) return { error: `Each divisor is a whole number from 2 to ${L.maxD}; “${p}” is not.` };
    const d = Number(p);
    if (ds.includes(d)) return { error: `${d} is listed twice; each divisor appears once.` };
    ds.push(d);
  }
  return { values: { n: Number(t), divisors: ds } };
}

export function solveIncExc(input: IncExcInput): IncExcResult {
  const { n, divisors } = input;
  const k = divisors.length;
  const terms: IncExcTerm[] = [];
  const countOf = new Map<number, number>();
  for (let mask = 1; mask < 1 << k; mask++) {
    const set = divisors.map((_, i) => i).filter((i) => mask & (1 << i));
    const lcm = lcmCapped(
      set.map((i) => divisors[i]!),
      n,
    );
    const count = lcm === Infinity ? 0 : Math.floor(n / lcm);
    countOf.set(mask, count);
    terms.push({ set, lcm, count, sign: set.length % 2 ? 1 : -1 });
  }
  terms.sort((a, b) => a.set.length - b.set.length || a.set.join().localeCompare(b.set.join()));
  const sums = Array.from({ length: k }, (_, j) => terms.filter((t) => t.set.length === j + 1).reduce((s, t) => s + t.count, 0));
  const union = sums.reduce((s, v, j) => s + (j % 2 ? -v : v), 0);
  const none = n - union;
  const exactly = [none];
  for (let m = 1; m <= k; m++) {
    let e = 0;
    for (let j = m; j <= k; j++) e += ((j - m) % 2 ? -1 : 1) * binom(j, m) * sums[j - 1]!;
    exactly.push(e);
  }
  // Region with exactly the sets in `mask`: Σ over supersets T ⊇ mask of (−1)^(|T| − |mask|) ⌊N / lcm(T)⌋.
  const pop = (x: number) => x.toString(2).replace(/0/g, '').length;
  const regions: { mask: number; count: number }[] = [];
  for (let mask = 1; mask < 1 << k; mask++) {
    let c = 0;
    for (let t = 1; t < 1 << k; t++) if ((t & mask) === mask) c += ((pop(t) - pop(mask)) % 2 ? -1 : 1) * countOf.get(t)!;
    regions.push({ mask, count: c });
  }
  const list = divisors.length === 2 ? `${divisors[0]} or ${divisors[1]}` : `${divisors.slice(0, -1).join(', ')} or ${divisors[k - 1]}`;
  const signs = sums.map((s, j) => `${j === 0 ? '' : j % 2 ? ' − ' : ' + '}${show(s)}`).join('');
  const answer = `${show(union)} of the numbers 1 to ${show(n)} are multiples of ${list} (${signs} = ${show(union)}), so ${show(none)} are multiples of none of them and ${show(exactly[1]!)} of exactly one.`;
  return { input, terms, sums, union, none, exactly, regions, answer };
}
