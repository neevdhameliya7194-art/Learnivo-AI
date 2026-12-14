/**
 * The Quine–McCluskey tabulation method, shown the way it is written in an exam:
 *   1. list the minterms and don't-cares in binary, grouped by the number of 1s;
 *   2. combine terms in neighbouring groups that differ in one bit (writing − there), tick the
 *      terms used, and repeat column after column;
 *   3. the unticked terms are the prime implicants; build the prime implicant chart;
 *   4. take the essential prime implicants, then cover what is left with Petrick's method
 *      (fewest prime implicants, then fewest literals).
 * Variables are A, B, C… with A the most significant bit. Deterministic, no AI.
 */

export const QM_LIMITS = { minVars: 2, maxVars: 5, maxProducts: 20000 } as const;

export interface QmInput {
  n: number;
  minterms: number[];
  dontCares: number[];
}

export interface QmTerm {
  /** e.g. "01-1": 0, 1 or − for each variable, A first. */
  bits: string;
  cells: number[];
  /** Combined into a bigger term in the next column (ticked). */
  ticked: boolean;
}

export interface QmPrime {
  /** P1, P2… in the order the tabulation found them. */
  name: string;
  bits: string;
  cells: number[];
  term: string;
  literals: number;
}

export interface QmResult {
  input: QmInput;
  vars: string[];
  /** columns[k] = groups (by number of 1s) of terms with k dashes. */
  columns: QmTerm[][][];
  primes: QmPrime[];
  /** Minterm → names of the primes that cover it. */
  chart: { minterm: number; primes: string[] }[];
  essential: { prime: string; because: number }[];
  /** Minterms left after the essential primes. */
  left: number[];
  /** Petrick's product of sums, e.g. "(P1 + P2)(P2 + P3)", and its simplest products. */
  petrick: string;
  petrickOptions: string[];
  chosen: string[];
  sop: string;
  literals: number;
  answer: string;
}

const VARS = ['A', 'B', 'C', 'D', 'E'];

function parseList(text: string, n: number, what: string): { values?: number[]; error?: string } {
  const parts = text
    .replace(/^\s*[Σ∑]?\s*[md]?\s*\(?/i, '')
    .replace(/\)\s*$/, '')
    .split(/[\s,]+/)
    .filter(Boolean);
  const out: number[] = [];
  const top = 2 ** n - 1;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { error: `"${p.slice(0, 10)}" is not a ${what} number.` };
    const v = Number(p);
    if (v > top) return { error: `${what === 'minterm' ? 'Minterm' : "Don't-care"} ${v} is too big: with ${n} variables they go from 0 to ${top}.` };
    if (out.includes(v)) return { error: `${what === 'minterm' ? 'Minterm' : "Don't-care"} ${v} is listed twice.` };
    out.push(v);
  }
  return { values: out.sort((a, b) => a - b) };
}

export function parseQm(varsText: string, mintermText: string, dontCareText: string): { values?: QmInput; error?: string } {
  const n = Number(varsText.trim());
  if (!Number.isInteger(n) || n < QM_LIMITS.minVars || n > QM_LIMITS.maxVars) return { error: `Use ${QM_LIMITS.minVars} to ${QM_LIMITS.maxVars} variables.` };
  const m = parseList(mintermText, n, 'minterm');
  if (!m.values) return { error: m.error };
  if (!m.values.length) return { error: 'Type at least one minterm, such as 0, 1, 2, 5.' };
  const d = parseList(dontCareText, n, "don't-care");
  if (!d.values) return { error: d.error };
  const both = d.values.find((v) => m.values!.includes(v));
  if (both !== undefined) return { error: `${both} cannot be both a minterm and a don't-care.` };
  return { values: { n, minterms: m.values, dontCares: d.values } };
}

const ones = (bits: string) => [...bits].filter((b) => b === '1').length;
const toBits = (v: number, n: number) => v.toString(2).padStart(n, '0');

/** A'B C'… for a term such as "010-". */
export function qmTerm(bits: string, vars: readonly string[] = VARS): string {
  const s = [...bits].map((b, i) => (b === '-' ? '' : vars[i]! + (b === '0' ? "'" : ''))).join('');
  return s || '1';
}

/** Combine two terms that differ in exactly one fixed bit, or return null. */
function combine(a: string, b: string): string | null {
  let diff = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (a[i] === '-' || b[i] === '-' || diff >= 0) return null;
    diff = i;
  }
  return diff < 0 ? null : a.slice(0, diff) + '-' + a.slice(diff + 1);
}

/** Multiply out Petrick's product of sums, keeping only products that no other product contains (absorption). */
function petrickProducts(sums: string[][]): string[][] | null {
  let products: Set<string>[] = [new Set()];
  for (const sum of sums) {
    const next: Set<string>[] = [];
    for (const p of products)
      for (const x of sum) {
        const q = new Set(p);
        q.add(x);
        next.push(q);
      }
    // Absorption: drop duplicates and supersets.
    next.sort((a, b) => a.size - b.size);
    const kept: Set<string>[] = [];
    for (const q of next) if (!kept.some((k) => [...k].every((x) => q.has(x)))) kept.push(q);
    if (kept.length > QM_LIMITS.maxProducts) return null;
    products = kept;
  }
  return products.map((p) => [...p]);
}

export function solveQm(input: QmInput): QmResult {
  const { n, minterms, dontCares } = input;
  const vars = VARS.slice(0, n);
  const all = [...minterms, ...dontCares].sort((a, b) => a - b);
  const columns: QmTerm[][][] = [];
  let current: QmTerm[][] = Array.from({ length: n + 1 }, () => []);
  for (const v of all) current[ones(toBits(v, n))]!.push({ bits: toBits(v, n), cells: [v], ticked: false });
  const found: QmTerm[] = [];
  for (;;) {
    columns.push(current);
    const next: QmTerm[][] = Array.from({ length: n + 1 }, () => []);
    const seen = new Set<string>();
    let any = false;
    for (let g = 0; g < current.length - 1; g++)
      for (const a of current[g]!)
        for (const b of current[g + 1]!) {
          const c = combine(a.bits, b.bits);
          if (!c) continue;
          a.ticked = true;
          b.ticked = true;
          any = true;
          if (seen.has(c)) continue; // the same term found from another pair
          seen.add(c);
          next[g]!.push({ bits: c, cells: [...a.cells, ...b.cells].sort((x, y) => x - y), ticked: false });
        }
    for (const group of current) for (const t of group) if (!t.ticked) found.push(t);
    if (!any) break;
    current = next;
  }
  // Primes that cover at least one real minterm.
  const primes: QmPrime[] = found
    .filter((t) => t.cells.some((c) => minterms.includes(c)))
    .map((t, i) => ({ name: `P${i + 1}`, bits: t.bits, cells: t.cells, term: qmTerm(t.bits, vars), literals: [...t.bits].filter((b) => b !== '-').length }));
  const byName = new Map(primes.map((p) => [p.name, p]));
  const chart = minterms.map((m) => ({ minterm: m, primes: primes.filter((p) => p.cells.includes(m)).map((p) => p.name) }));
  const essential: { prime: string; because: number }[] = [];
  for (const row of chart) if (row.primes.length === 1 && !essential.some((e) => e.prime === row.primes[0])) essential.push({ prime: row.primes[0]!, because: row.minterm });
  const ess = new Set(essential.map((e) => e.prime));
  const left = minterms.filter((m) => !primes.some((p) => ess.has(p.name) && p.cells.includes(m)));
  const sums = left.map((m) => chart.find((r) => r.minterm === m)!.primes);
  let petrick = '';
  let petrickOptions: string[] = [];
  let extra: string[] = [];
  if (left.length) {
    // Merge identical sums so the printed product stays short.
    const uniq = [...new Map(sums.map((s) => [s.join(','), s])).values()];
    petrick = uniq.map((s) => `(${s.join(' + ')})`).join('');
    const cost = (ps: string[]) => [ps.length, ps.reduce((t, p) => t + byName.get(p)!.literals, 0)] as const;
    const order = (ps: string[]) => [...ps].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    const products = petrickProducts(uniq);
    if (products) {
      const ranked = products.map(order).sort((a, b) => cost(a)[0] - cost(b)[0] || cost(a)[1] - cost(b)[1] || a.join().localeCompare(b.join(), 'en', { numeric: true }));
      const best = cost(ranked[0]!);
      petrickOptions = ranked.filter((p) => cost(p)[0] === best[0] && cost(p)[1] === best[1]).map((p) => p.join(' '));
      extra = ranked[0]!;
    } else {
      // Too many products to list: fall back to a greedy cover (never reached with 5 variables in practice).
      const need = new Set(left);
      while (need.size) {
        const bestP = primes.filter((p) => !ess.has(p.name) && !extra.includes(p.name)).sort((a, b) => b.cells.filter((c) => need.has(c)).length - a.cells.filter((c) => need.has(c)).length || a.literals - b.literals)[0]!;
        extra.push(bestP.name);
        for (const c of bestP.cells) need.delete(c);
      }
    }
  }
  const chosen = [...essential.map((e) => e.prime), ...extra].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const chosenPrimes = chosen.map((c) => byName.get(c)!);
  const sop = chosenPrimes.length === 1 && chosenPrimes[0]!.term === '1' ? '1' : chosenPrimes.map((p) => p.term).join(' + ');
  const literals = chosenPrimes.reduce((t, p) => t + p.literals, 0);
  const answer = `F = ${sop}: ${primes.length} prime implicant${primes.length === 1 ? '' : 's'}, ${essential.length} essential, ${chosen.length} used, ${literals} literal${literals === 1 ? '' : 's'}.`;
  return { input, vars, columns, primes, chart, essential, left, petrick, petrickOptions, chosen, sop, literals, answer };
}
