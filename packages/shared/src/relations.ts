/**
 * A relation on a small set: which properties it has (with a counterexample for each one it
 * lacks), whether it is an equivalence relation or a partial order, and its reflexive,
 * symmetric and transitive closures. Deterministic, no AI.
 */

export const RELATION_LIMITS = { maxElements: 8, maxPairs: 64 } as const;

export interface Relation {
  elements: string[];
  /** Pairs as [from, to] indexes into `elements`, without repeats, in the order typed. */
  pairs: [number, number][];
}

/** Set: "1 2 3 4" or "{a, b, c}". Pairs: "(1,1), (1,2), (2,1)" or "1 1; 1 2". */
export function parseRelation(setText: string, pairsText: string): { relation?: Relation; error?: string } {
  const elements = setText.replace(/[{}[\]]/g, ' ').split(/[\s,;]+/).filter(Boolean);
  if (!elements.length) return { error: 'Type the elements of the set, like 1 2 3 4.' };
  if (elements.length > RELATION_LIMITS.maxElements) return { error: `Use at most ${RELATION_LIMITS.maxElements} elements.` };
  if (new Set(elements).size !== elements.length) return { error: 'An element is listed twice in the set.' };
  if (elements.some((e) => /[()]/.test(e) || e.length > 6)) return { error: 'Keep each element short and without brackets, like 1, a or x2.' };
  const clean = pairsText.replace(/[{}]/g, ' ').trim();
  const groups = clean.includes('(') ? [...clean.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!) : clean.split(/[;\n]+/);
  const pairs: [number, number][] = [];
  const seen = new Set<string>();
  for (const g of groups.map((x) => x.trim()).filter(Boolean)) {
    const parts = g.split(/[\s,]+/).filter(Boolean);
    if (parts.length !== 2) return { error: `"${g.slice(0, 16)}" is not a pair. Write each pair as (a, b).` };
    const [a, b] = [elements.indexOf(parts[0]!), elements.indexOf(parts[1]!)];
    if (a < 0) return { error: `${parts[0]!.slice(0, 8)} is in a pair but not in the set.` };
    if (b < 0) return { error: `${parts[1]!.slice(0, 8)} is in a pair but not in the set.` };
    if (!seen.has(`${a},${b}`)) {
      seen.add(`${a},${b}`);
      pairs.push([a, b]);
    }
  }
  if (clean.includes('(') && clean.replace(/\([^()]*\)/g, '').replace(/[\s,;]/g, '')) return { error: 'Something is written outside the brackets. Write the pairs as (a, b), (c, d).' };
  return { relation: { elements, pairs } };
}

export type RelationProperty = 'reflexive' | 'irreflexive' | 'symmetric' | 'antisymmetric' | 'asymmetric' | 'transitive';
export interface PropertyCheck {
  id: RelationProperty;
  name: string;
  holds: boolean;
  reason: string;
}
export interface Closure {
  name: string;
  added: string[];
  size: number;
}
export interface RelationResult {
  /** matrix[i][j] is true when (element i, element j) is in the relation. */
  matrix: boolean[][];
  properties: PropertyCheck[];
  equivalence: boolean;
  /** The equivalence classes when it is an equivalence relation. */
  classes: string[][] | null;
  partialOrder: boolean;
  /** One sentence naming what kind of relation this is. */
  verdict: string;
  closures: { reflexive: Closure; symmetric: Closure; transitive: Closure };
  transitiveMatrix: boolean[][];
}

const joinOr = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);

export function analyseRelation(r: Relation): RelationResult {
  const n = r.elements.length;
  const e = r.elements;
  const m = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  for (const [a, b] of r.pairs) m[a]![b] = true;
  const pair = (a: number, b: number) => `(${e[a]}, ${e[b]})`;
  const idx = Array.from({ length: n }, (_, i) => i);

  const missingLoop = idx.find((i) => !m[i]![i]);
  const loop = idx.find((i) => m[i]![i]);
  let oneWay: [number, number] | undefined;
  let bothWays: [number, number] | undefined;
  for (const [a, b] of r.pairs) {
    if (a !== b && !m[b]![a] && !oneWay) oneWay = [a, b];
    if (a !== b && m[b]![a] && !bothWays) bothWays = [a, b];
  }
  let broken: [number, number, number] | undefined;
  outer: for (const [a, b] of r.pairs) for (const c of idx) if (m[b]![c] && !m[a]![c]) {
    broken = [a, b, c];
    break outer;
  }
  const reflexive = missingLoop === undefined;
  const irreflexive = loop === undefined;
  const symmetric = oneWay === undefined;
  const antisymmetric = bothWays === undefined;
  const asymmetric = antisymmetric && irreflexive;
  const transitive = broken === undefined;
  const properties: PropertyCheck[] = [
    { id: 'reflexive', name: 'Reflexive', holds: reflexive, reason: reflexive ? 'Every element is related to itself.' : `${pair(missingLoop!, missingLoop!)} is missing.` },
    { id: 'irreflexive', name: 'Irreflexive', holds: irreflexive, reason: irreflexive ? 'No element is related to itself.' : `${pair(loop!, loop!)} is in the relation.` },
    { id: 'symmetric', name: 'Symmetric', holds: symmetric, reason: symmetric ? 'Every pair has its reverse.' : `${pair(oneWay![0], oneWay![1])} is in the relation but ${pair(oneWay![1], oneWay![0])} is not.` },
    { id: 'antisymmetric', name: 'Antisymmetric', holds: antisymmetric, reason: antisymmetric ? 'No two different elements are related both ways.' : `${pair(bothWays![0], bothWays![1])} and ${pair(bothWays![1], bothWays![0])} are both in the relation.` },
    { id: 'asymmetric', name: 'Asymmetric', holds: asymmetric, reason: asymmetric ? 'No pair has its reverse, and there are no loops.' : !antisymmetric ? `${pair(bothWays![0], bothWays![1])} and its reverse are both in the relation.` : `${pair(loop!, loop!)} is its own reverse.` },
    { id: 'transitive', name: 'Transitive', holds: transitive, reason: transitive ? 'Whenever (a, b) and (b, c) are in the relation, so is (a, c).' : `${pair(broken![0], broken![1])} and ${pair(broken![1], broken![2])} are in the relation but ${pair(broken![0], broken![2])} is not.` },
  ];
  const equivalence = reflexive && symmetric && transitive;
  const partialOrder = reflexive && antisymmetric && transitive;
  let classes: string[][] | null = null;
  if (equivalence) {
    classes = [];
    const done = new Set<number>();
    for (const i of idx) {
      if (done.has(i)) continue;
      const cls = idx.filter((j) => m[i]![j]);
      cls.forEach((j) => done.add(j));
      classes.push(cls.map((j) => e[j]!));
    }
  }
  const verdict =
    equivalence && partialOrder
      ? 'Both an equivalence relation and a partial order: it is the equality relation, with only the pairs (a, a).'
      : equivalence
        ? `An equivalence relation (reflexive, symmetric and transitive) with ${classes!.length} equivalence class${classes!.length === 1 ? '' : 'es'}.`
        : partialOrder
          ? 'A partial order (reflexive, antisymmetric and transitive).'
          : irreflexive && antisymmetric && transitive
            ? 'A strict partial order (irreflexive, antisymmetric and transitive).'
            : `Neither an equivalence relation nor a partial order: it is not ${joinOr([!reflexive && 'reflexive', !symmetric && 'symmetric', !antisymmetric && 'antisymmetric', !transitive && 'transitive'].filter((x): x is string => !!x))}.`;

  const closureOf = (name: string, full: boolean[][]): Closure => {
    const added: string[] = [];
    let size = 0;
    for (const i of idx) for (const j of idx) if (full[i]![j]) {
      size++;
      if (!m[i]![j]) added.push(pair(i, j));
    }
    return { name, added, size };
  };
  const refl = m.map((row, i) => row.map((v, j) => v || i === j));
  const symm = m.map((row, i) => row.map((v, j) => v || m[j]![i]!));
  // Warshall's algorithm.
  const trans = m.map((row) => [...row]);
  for (const k of idx) for (const i of idx) if (trans[i]![k]) for (const j of idx) if (trans[k]![j]) trans[i]![j] = true;
  return {
    matrix: m,
    properties,
    equivalence,
    classes,
    partialOrder,
    verdict,
    closures: { reflexive: closureOf('Reflexive closure', refl), symmetric: closureOf('Symmetric closure', symm), transitive: closureOf('Transitive closure', trans) },
    transitiveMatrix: trans,
  };
}
