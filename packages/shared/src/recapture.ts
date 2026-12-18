/**
 * Capture–recapture estimate of the defects in a document or program after two independent inspections.
 *   Inspector A finds a defects, inspector B finds b, and c of them are found by both.
 *   Lincoln–Petersen: N ≈ a·b/c (undefined when c = 0).
 *   Chapman (less biased for small counts, defined when c = 0): N ≈ (a + 1)(b + 1)/(c + 1) − 1.
 *   Found so far D = a + b − c; remaining ≈ N − D; effectiveness of the inspection D/N, of A a/N, of B b/N.
 * The defects are listed by ID, so the overlap is counted, not typed. Deterministic, no AI.
 */

export const RECAP_LIMITS = { maxIds: 60 } as const;

export interface RecapInput {
  a: string[];
  b: string[];
}

export interface RecapResult {
  input: RecapInput;
  onlyA: string[];
  onlyB: string[];
  both: string[];
  nA: number;
  nB: number;
  c: number;
  found: number;
  lincoln: number | null;
  chapman: number;
  /** Estimate used for the remaining count: Lincoln–Petersen when c > 0, else Chapman. */
  estimate: number;
  remaining: number;
  effA: number;
  effB: number;
  effAll: number;
  answer: string;
}

export function fmtRecap(v: number): string {
  const s = String(Number(v.toPrecision(4)));
  return s === '-0' ? '0' : s.replace('-', '−');
}

function parseIds(text: string, who: string): { ids?: string[]; error?: string } {
  const ids = text.split(/[\s,;]+/).filter(Boolean);
  if (!ids.length) return { error: `List the defects inspector ${who} found, by ID, such as D1 D4 D7.` };
  if (ids.length > RECAP_LIMITS.maxIds) return { error: `Inspector ${who} can list at most ${RECAP_LIMITS.maxIds} defects.` };
  const seen = new Set<string>();
  for (const id of ids) {
    if (!/^[A-Za-z0-9_-]{1,12}$/.test(id)) return { error: `"${id}" is not a defect ID; use letters, digits, - or _ (up to 12).` };
    const k = id.toUpperCase();
    if (seen.has(k)) return { error: `Inspector ${who} lists ${id} twice.` };
    seen.add(k);
  }
  return { ids: ids.map((s) => s.toUpperCase()) };
}

export function parseRecap(aText: string, bText: string): { values?: RecapInput; error?: string } {
  const a = parseIds(aText, 'A');
  if (a.error) return { error: a.error };
  const b = parseIds(bText, 'B');
  if (b.error) return { error: b.error };
  return { values: { a: a.ids!, b: b.ids! } };
}

export function solveRecap(input: RecapInput): RecapResult {
  const f = fmtRecap;
  const inB = new Set(input.b);
  const inA = new Set(input.a);
  const both = input.a.filter((d) => inB.has(d));
  const onlyA = input.a.filter((d) => !inB.has(d));
  const onlyB = input.b.filter((d) => !inA.has(d));
  const nA = input.a.length;
  const nB = input.b.length;
  const c = both.length;
  const found = nA + nB - c;
  const lincoln = c > 0 ? (nA * nB) / c : null;
  const chapman = ((nA + 1) * (nB + 1)) / (c + 1) - 1;
  const estimate = lincoln ?? chapman;
  const remaining = Math.max(0, estimate - found);
  const effA = nA / estimate;
  const effB = nB / estimate;
  const effAll = found / estimate;
  const answer =
    c === 0
      ? `A found ${nA}, B found ${nB}, none in common, so Lincoln–Petersen a·b/c cannot be used. Chapman estimates ${f(chapman)} defects in all, about ${f(remaining)} still hidden after ${found} found; with no overlap the estimate is very uncertain: inspect again.`
      : `A found ${nA}, B found ${nB}, ${c} in common. Estimated defects N ≈ ${nA}·${nB}/${c} = ${f(lincoln!)} (Chapman ${f(chapman)}). ${found} found so far, about ${f(remaining)} still hidden; the inspection found ${f(effAll * 100)}% of them.`;
  return { input, onlyA, onlyB, both, nA, nB, c, found, lincoln, chapman, estimate, remaining, effA, effB, effAll, answer };
}
