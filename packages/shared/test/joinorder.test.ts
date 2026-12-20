import { describe, expect, it } from 'vitest';
import { JO_EXAMPLES, joinSize, parseJoinOrder, planCost, showJo, solveJoinOrder, type JoPlan, type JoRelation, type JoShape } from '../src/joinorder';

const solve = (text: string, shape: JoShape = 'left') => solveJoinOrder(parseJoinOrder(text, shape).values!);

/** Every left-deep and every bushy plan over the relations, by brute force. */
function allPlans(n: number, shape: JoShape): JoPlan[] {
  const leaves = Array.from({ length: n }, (_, i) => i);
  if (shape === 'left') {
    const out: JoPlan[] = [];
    const perm = (pre: number[], left: number[]) => {
      if (!left.length) out.push(pre.slice(1).reduce<JoPlan>((acc, i) => ({ k: 'join', l: acc, r: { k: 'leaf', i } }), { k: 'leaf', i: pre[0]! }));
      left.forEach((x, k) => perm([...pre, x], [...left.slice(0, k), ...left.slice(k + 1)]));
    };
    perm([], leaves);
    return out;
  }
  const trees = (set: number[]): JoPlan[] => {
    if (set.length === 1) return [{ k: 'leaf', i: set[0]! }];
    const out: JoPlan[] = [];
    for (let m = 1; m < (1 << set.length) - 1; m++) {
      const L = set.filter((_, k) => m & (1 << k));
      const R = set.filter((_, k) => !(m & (1 << k)));
      for (const l of trees(L)) for (const r of trees(R)) out.push({ k: 'join', l, r });
    }
    return out;
  };
  return trees(leaves);
}

describe('join order', () => {
  it('reproduces the four-relation textbook table', () => {
    const r = solve(JO_EXAMPLES[0].text);
    const row = (names: string) => r.table.find((t) => t.names.join(',') === names)!;
    expect([5000, 1e6, 2000, 10000, 1e6, 1000]).toEqual(['R,S', 'R,T', 'S,T', 'R,U', 'S,U', 'T,U'].map((x) => row(x).size));
    expect([row('R,S,T'), row('R,S,U'), row('R,T,U'), row('S,T,U')].map((t) => [t.size, t.cost, t.text])).toEqual([
      [10000, 2000, '(S ⋈ T) ⋈ R'],
      [50000, 5000, '(R ⋈ S) ⋈ U'],
      [10000, 1000, '(T ⋈ U) ⋈ R'],
      [2000, 1000, '(T ⋈ U) ⋈ S'],
    ]);
    expect(r.answer).toBe('Best left-deep plan: ((T ⋈ U) ⋈ S) ⋈ R, with intermediate results totalling 3,000 tuples.');
    expect(r.lines[3]).toBe('For comparison: the order typed (((R ⋈ S) ⋈ T) ⋈ U) costs 15,000, and the worst left-deep order (((S ⋈ U) ⋈ R) ⋈ T) costs 1,050,000.');
    expect(row('R,T').cross).toBe(true);
    expect(r.best.size).toBe(100);
  });

  it('finds a cheaper bushy plan when there is one', () => {
    const left = solve(JO_EXAMPLES[1].text, 'left');
    const bushy = solve(JO_EXAMPLES[1].text, 'bushy');
    expect(left.best.cost).toBe(11000);
    expect(bushy.best.cost).toBe(2000);
    expect(bushy.best.text).toBe('(R ⋈ S) ⋈ (T ⋈ U)');
  });

  it('matches brute force over every plan on random catalogues', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const R = (k: number) => Math.floor(rnd() * k);
    for (let trial = 0; trial < 150; trial++) {
      const n = 2 + R(4);
      const attrs = ['a', 'b', 'c', 'd'];
      const lines = Array.from({ length: n }, (_, i) => {
        const size = 10 * (1 + R(500));
        const mine = attrs.filter(() => rnd() < 0.45);
        if (!mine.length) mine.push(attrs[R(4)]!);
        return `R${i} ${size} ${mine.map((a) => `${a}=${1 + R(size)}`).join(' ')}`;
      });
      for (const shape of ['left', 'bushy'] as const) {
        const p = parseJoinOrder(lines.join('\n'), shape);
        expect(p.error).toBeUndefined();
        const rels: JoRelation[] = p.values!.relations;
        const r = solveJoinOrder(p.values!);
        const costs = allPlans(n, shape).map((pl) => planCost(rels, pl));
        const min = Math.min(...costs);
        expect(r.best.cost).toBeCloseTo(min, 6);
        expect(planCost(rels, r.best.plan)).toBeCloseTo(r.best.cost, 6);
        if (shape === 'left') expect(r.worstCost).toBeCloseTo(Math.max(...costs), 6);
      }
      // Joining one relation at a time, T(S ⋈ r) = T(S)·T(r) / Π max(V(S, a), V(r, a)) with V(S, a) the smallest V so far,
      // gives the same size in any order.
      const rels = parseJoinOrder(lines.join('\n'), 'left').values!.relations;
      const order = [...rels.keys()].sort(() => rnd() - 0.5);
      let size = rels[order[0]!]!.size;
      const v = new Map(Object.entries(rels[order[0]!]!.v));
      for (const i of order.slice(1)) {
        size *= rels[i]!.size;
        for (const [a, x] of Object.entries(rels[i]!.v)) {
          if (v.has(a)) size /= Math.max(v.get(a)!, x);
          v.set(a, Math.min(v.get(a) ?? x, x));
        }
      }
      expect(joinSize(rels, (1 << n) - 1)).toBeCloseTo(size, 6);
    }
  });

  it('formats numbers', () => {
    expect(showJo(1050000)).toBe('1,050,000');
    expect(showJo(12.345)).toBe('12.35');
    expect(showJo(5.35e7)).toBe('5.35 × 10^7');
    expect(showJo(0.5)).toBe('0.5');
  });

  it('explains every mistake', () => {
    const e = (t: string) => parseJoinOrder(t, 'left').error;
    expect(e('R 10 a=5')).toBe('Type at least 2 relations, one per line, like R 1000 a=100 b=200.');
    expect(e(Array.from({ length: 7 }, (_, i) => `R${i} 10 a=5`).join('\n'))).toBe('Use 6 relations or fewer.');
    expect(e('1R 10 a=5\nS 10 a=5')).toBe('"1R" is not a relation name. Start with a letter and use up to 8 letters or digits.');
    expect(e('R 10 a=5\nR 10 a=5')).toBe('R appears twice. Give every relation its own name.');
    expect(e('R x a=5\nS 10 a=5')).toBe('R: after the name, type the number of tuples (a whole number of at least 1).');
    expect(e('R 0 a=5\nS 10 a=5')).toBe('R: after the name, type the number of tuples (a whole number of at least 1).');
    expect(e('R 2000000000 a=5\nS 10 a=5')).toBe('R: use at most 1,000,000,000 tuples.');
    expect(e('R 10\nS 10 a=5')).toBe('R: list its attributes with their distinct values, like a=100.');
    expect(e('R 10 a=1 b=1 c=1 d=1 e=1 f=1 g=1\nS 10 a=5')).toBe('R: use at most 6 attributes.');
    expect(e('R 10 a:5\nS 10 a=5')).toBe('R: "a:5" should look like a=100 (an attribute and its number of distinct values).');
    expect(e('R 10 a=5 a=3\nS 10 a=5')).toBe('R: attribute a appears twice.');
    expect(e('R 10 a=50\nS 10 a=5')).toBe('R: V(a) = 50 must be between 1 and the number of tuples, 10.');
    expect(e('R 10 a=0\nS 10 a=5')).toBe('R: V(a) = 0 must be between 1 and the number of tuples, 10.');
  });
});
