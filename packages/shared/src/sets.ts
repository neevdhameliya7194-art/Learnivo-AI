/**
 * Two finite sets and an optional universal set: union, intersection, differences, complements,
 * the subset and disjoint checks, inclusion-exclusion, the power set and the Cartesian product.
 * Deterministic, no AI.
 */

export const SET_LIMITS = { maxElements: 12, maxUniverse: 24, listPowerSetUpTo: 4, listProductUpTo: 16 } as const;

export function showSetItems(items: string[]): string {
  return items.length ? `{${items.join(', ')}}` : '∅';
}

/** "1 2 3", "{a, b, c}" or "1,2,3". An empty box, {} or ∅ is the empty set. Repeats are dropped. */
export function parseSetText(text: string, label: string, max: number = SET_LIMITS.maxElements): { items?: string[]; error?: string } {
  const parts = text.replace(/[{}[\]∅]/g, ' ').split(/[\s,;]+/).filter(Boolean);
  const items = [...new Set(parts)];
  if (items.length > max) return { error: `${label} has more than ${max} elements. Use a smaller set.` };
  const bad = items.find((x) => x.length > 6 || /[()]/.test(x));
  if (bad) return { error: `Keep each element of ${label} short and without brackets, like 1, a or x2.` };
  return { items };
}

export interface SetRow {
  id: 'union' | 'intersection' | 'aMinusB' | 'bMinusA' | 'symmetric' | 'notA' | 'notB' | 'notUnion' | 'notIntersection';
  name: string;
  meaning: string;
  items: string[];
}
export interface SetsResult {
  a: string[];
  b: string[];
  /** The universal set, or null when none was given (then there are no complements). */
  universe: string[] | null;
  rows: SetRow[];
  facts: string[];
  /** |A ∪ B| = |A| + |B| − |A ∩ B| with the numbers in. */
  inclusionExclusion: string;
  /** Number of subsets of A, and the subsets themselves when A is small. */
  powerSetCount: number;
  powerSet: string[] | null;
  productCount: number;
  product: string[] | null;
  /** De Morgan's laws checked on these sets; null without a universal set. */
  deMorgan: string[] | null;
}

function ordered(items: string[]): string[] {
  const numeric = items.every((x) => x.trim() !== '' && Number.isFinite(Number(x)));
  return numeric ? [...items].sort((x, y) => Number(x) - Number(y)) : items;
}

export function analyseSets(universeText: string, aText: string, bText: string): { result?: SetsResult; error?: string } {
  const pa = parseSetText(aText, 'A');
  if (pa.error) return { error: pa.error };
  const pb = parseSetText(bText, 'B');
  if (pb.error) return { error: pb.error };
  const pu = parseSetText(universeText, 'U', SET_LIMITS.maxUniverse);
  if (pu.error) return { error: pu.error };
  const a = pa.items!;
  const b = pb.items!;
  const hasU = pu.items!.length > 0;
  if (!a.length && !b.length && !hasU) return { error: 'Type the elements of A and B, like 1 2 3 4.' };
  if (hasU) {
    const stray = [...a, ...b].find((x) => !pu.items!.includes(x));
    if (stray !== undefined) return { error: `${stray} is in ${a.includes(stray) ? 'A' : 'B'} but not in the universal set U.` };
  }
  // One fixed order for every answer: the order of U when given, otherwise A then the rest of B.
  const base = hasU ? pu.items! : ordered([...a, ...b.filter((x) => !a.includes(x))]);
  const inA = new Set(a);
  const inB = new Set(b);
  const pick = (keep: (x: string) => boolean) => base.filter(keep);
  const A = pick((x) => inA.has(x));
  const Bs = pick((x) => inB.has(x));
  const union = pick((x) => inA.has(x) || inB.has(x));
  const inter = pick((x) => inA.has(x) && inB.has(x));
  const rows: SetRow[] = [
    { id: 'union', name: 'A ∪ B', meaning: 'in A or in B (or both)', items: union },
    { id: 'intersection', name: 'A ∩ B', meaning: 'in both A and B', items: inter },
    { id: 'aMinusB', name: 'A − B', meaning: 'in A but not in B', items: pick((x) => inA.has(x) && !inB.has(x)) },
    { id: 'bMinusA', name: 'B − A', meaning: 'in B but not in A', items: pick((x) => inB.has(x) && !inA.has(x)) },
    { id: 'symmetric', name: 'A ⊕ B', meaning: 'in exactly one of A and B', items: pick((x) => inA.has(x) !== inB.has(x)) },
  ];
  let deMorgan: string[] | null = null;
  if (hasU) {
    const notA = pick((x) => !inA.has(x));
    const notB = pick((x) => !inB.has(x));
    const notUnion = pick((x) => !inA.has(x) && !inB.has(x));
    const notInter = pick((x) => !(inA.has(x) && inB.has(x)));
    rows.push(
      { id: 'notA', name: 'A′', meaning: 'in U but not in A', items: notA },
      { id: 'notB', name: 'B′', meaning: 'in U but not in B', items: notB },
      { id: 'notUnion', name: '(A ∪ B)′', meaning: 'in neither A nor B', items: notUnion },
      { id: 'notIntersection', name: '(A ∩ B)′', meaning: 'not in both', items: notInter },
    );
    deMorgan = [
      `(A ∪ B)′ = A′ ∩ B′ = ${showSetItems(notUnion)}`,
      `(A ∩ B)′ = A′ ∪ B′ = ${showSetItems(notInter)}`,
    ];
  }
  const facts: string[] = [];
  const aInB = A.every((x) => inB.has(x));
  const bInA = Bs.every((x) => inA.has(x));
  if (aInB && bInA) facts.push('A = B: they have exactly the same elements.');
  else if (aInB) facts.push('A ⊂ B: every element of A is in B, and B has more.');
  else if (bInA) facts.push('B ⊂ A: every element of B is in A, and A has more.');
  else facts.push('Neither set is a subset of the other.');
  facts.push(inter.length ? `A and B are not disjoint: they share ${inter.length} element${inter.length === 1 ? '' : 's'}.` : 'A and B are disjoint: they share no element.');

  const powerSetCount = 2 ** A.length;
  let powerSet: string[] | null = null;
  if (A.length <= SET_LIMITS.listPowerSetUpTo) {
    const subsets: string[][] = [];
    for (let mask = 0; mask < powerSetCount; mask++) subsets.push(A.filter((_, i) => (mask >> i) & 1));
    subsets.sort((x, y) => x.length - y.length);
    powerSet = subsets.map(showSetItems);
  }
  const productCount = A.length * Bs.length;
  const product = productCount <= SET_LIMITS.listProductUpTo ? A.flatMap((x) => Bs.map((y) => `(${x}, ${y})`)) : null;
  return {
    result: {
      a: A,
      b: Bs,
      universe: hasU ? base : null,
      rows,
      facts,
      inclusionExclusion: `|A ∪ B| = |A| + |B| − |A ∩ B| = ${A.length} + ${Bs.length} − ${inter.length} = ${union.length}`,
      powerSetCount,
      powerSet,
      productCount,
      product,
      deMorgan,
    },
  };
}
