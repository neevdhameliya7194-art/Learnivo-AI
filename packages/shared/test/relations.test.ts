import { describe, expect, it } from 'vitest';
import { analyseRelation, parseRelation } from '../src/relations';

const rel = (set: string, pairs: string) => analyseRelation(parseRelation(set, pairs).relation!);
const holds = (r: ReturnType<typeof rel>) => r.properties.filter((p) => p.holds).map((p) => p.id);
const reason = (r: ReturnType<typeof rel>, id: string) => r.properties.find((p) => p.id === id)!.reason;

describe('relations on a set', () => {
  it('an equivalence relation with its classes', () => {
    const r = rel('1 2 3 4', '(1,1), (2,2), (3,3), (4,4), (1,2), (2,1), (3,4), (4,3)');
    expect(holds(r)).toEqual(['reflexive', 'symmetric', 'transitive']);
    expect(r.equivalence).toBe(true);
    expect(r.classes).toEqual([['1', '2'], ['3', '4']]);
    expect(r.verdict).toBe('An equivalence relation (reflexive, symmetric and transitive) with 2 equivalence classes.');
    expect(reason(r, 'antisymmetric')).toBe('(1, 2) and (2, 1) are both in the relation.');
    expect(r.closures.transitive.added).toEqual([]);
  });
  it('a partial order: divides on {1, 2, 3, 6}', () => {
    const r = rel('1 2 3 6', '(1,1),(2,2),(3,3),(6,6),(1,2),(1,3),(1,6),(2,6),(3,6)');
    expect(holds(r)).toEqual(['reflexive', 'antisymmetric', 'transitive']);
    expect(r.partialOrder).toBe(true);
    expect(r.verdict).toBe('A partial order (reflexive, antisymmetric and transitive).');
    expect(reason(r, 'symmetric')).toBe('(1, 2) is in the relation but (2, 1) is not.');
    expect(r.closures.symmetric.added).toEqual(['(2, 1)', '(3, 1)', '(6, 1)', '(6, 2)', '(6, 3)']);
  });
  it('closures of a chain, with counterexamples for what is missing', () => {
    const r = rel('1 2 3 4', '(1,2), (2,3), (3,4)');
    expect(holds(r)).toEqual(['irreflexive', 'antisymmetric', 'asymmetric']);
    expect(reason(r, 'reflexive')).toBe('(1, 1) is missing.');
    expect(reason(r, 'transitive')).toBe('(1, 2) and (2, 3) are in the relation but (1, 3) is not.');
    expect(r.verdict).toBe('Neither an equivalence relation nor a partial order: it is not reflexive, symmetric or transitive.');
    expect(r.closures.reflexive.added).toEqual(['(1, 1)', '(2, 2)', '(3, 3)', '(4, 4)']);
    expect(r.closures.transitive.added).toEqual(['(1, 3)', '(1, 4)', '(2, 4)']);
    expect(r.closures.transitive.size).toBe(6);
    expect(r.transitiveMatrix[0]).toEqual([false, true, true, true]);
  });
  it('less than, the empty relation and equality', () => {
    const less = rel('1 2 3', '(1,2),(1,3),(2,3)');
    expect(less.verdict).toBe('A strict partial order (irreflexive, antisymmetric and transitive).');
    const empty = rel('a b', '');
    expect(holds(empty)).toEqual(['irreflexive', 'symmetric', 'antisymmetric', 'asymmetric', 'transitive']);
    expect(empty.verdict).toBe('A strict partial order (irreflexive, antisymmetric and transitive).');
    const equal = rel('a b', '(a,a),(b,b)');
    expect(equal.verdict).toContain('equality relation');
    expect(equal.classes).toEqual([['a'], ['b']]);
    const loopOnly = rel('1 2', '(1,1), (1,2), (2,1)');
    expect(reason(loopOnly, 'asymmetric')).toBe('(1, 2) and its reverse are both in the relation.');
    expect(reason(loopOnly, 'irreflexive')).toBe('(1, 1) is in the relation.');
    expect(reason(loopOnly, 'transitive')).toBe('(2, 1) and (1, 2) are in the relation but (2, 2) is not.');
    expect(reason(rel('1 2', '(1,1), (1,2)'), 'asymmetric')).toBe('(1, 1) is its own reverse.');
  });
  it('reads sets and pairs, and explains mistakes', () => {
    expect(parseRelation('{a, b, c}', 'a b; b c; a b').relation).toEqual({ elements: ['a', 'b', 'c'], pairs: [[0, 1], [1, 2]] });
    expect(parseRelation('', '(1,2)').error).toBe('Type the elements of the set, like 1 2 3 4.');
    expect(parseRelation('1 2 2', '').error).toBe('An element is listed twice in the set.');
    expect(parseRelation('1 2', '(1,5)').error).toBe('5 is in a pair but not in the set.');
    expect(parseRelation('1 2', '(1,2,1)').error).toBe('"1,2,1" is not a pair. Write each pair as (a, b).');
    expect(parseRelation('1 2', '(1,2) 3').error).toBe('Something is written outside the brackets. Write the pairs as (a, b), (c, d).');
    expect(parseRelation('1 2 3 4 5 6 7 8 9', '').error).toBe('Use at most 8 elements.');
  });
  it('random relations: closures are the smallest relations with the property', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 5);
      const elements = Array.from({ length: n }, (_, i) => String(i + 1));
      const pairs: [number, number][] = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (rnd() < 0.3) pairs.push([i, j]);
      const r = analyseRelation({ elements, pairs });
      // The transitive closure is transitive, contains the relation, and equals reachability.
      const again = analyseRelation({ elements, pairs: r.transitiveMatrix.flatMap((row, i) => row.flatMap((v, j) => (v ? [[i, j] as [number, number]] : []))) });
      expect(again.properties.find((p) => p.id === 'transitive')!.holds).toBe(true);
      expect(again.closures.transitive.added).toEqual([]);
      for (const [a, b] of pairs) expect(r.transitiveMatrix[a]![b]).toBe(true);
      const reach = (from: number) => {
        const seen = new Set<number>();
        const stack = pairs.filter((p) => p[0] === from).map((p) => p[1]);
        while (stack.length) {
          const x = stack.pop()!;
          if (seen.has(x)) continue;
          seen.add(x);
          for (const p of pairs) if (p[0] === x) stack.push(p[1]);
        }
        return seen;
      };
      for (let i = 0; i < n; i++) expect(r.transitiveMatrix[i]!.flatMap((v, j) => (v ? [j] : []))).toEqual([...reach(i)].sort((x, y) => x - y));
      expect(r.closures.transitive.size).toBe(pairs.length + r.closures.transitive.added.length);
      if (r.equivalence) expect(r.classes!.flat().sort()).toEqual([...elements].sort());
      const asym = r.properties.find((p) => p.id === 'asymmetric')!.holds;
      expect(asym).toBe(r.properties.find((p) => p.id === 'antisymmetric')!.holds && r.properties.find((p) => p.id === 'irreflexive')!.holds);
    }
  });
});
