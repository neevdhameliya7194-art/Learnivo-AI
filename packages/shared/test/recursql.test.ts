import { describe, expect, it } from 'vitest';
import { parseRecursql, solveRecursql } from '../src/recursql';

const base = { edges: 'A B, A C, B D, C D, D E', start: 'A', all: false, depth: false, limit: '' };
const run = (f: Partial<typeof base>) => {
  const p = parseRecursql({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveRecursql(p.values);
};
const rng = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

describe('Recursive SQL', () => {
  it('UNION finds each name once and drops D the second time', () => {
    const r = run({});
    expect(r.rounds.map((x) => x.added.map((y) => y.node).join(''))).toEqual(['A', 'BC', 'D', 'E', '']);
    expect(r.rounds[2]!.dropped.map((x) => x.node)).toEqual(['D']);
    expect(r.answer).toBe('The query stops after 4 rounds with 5 rows: A, B, C, D, E.');
  });

  it('UNION ALL keeps one row for each path', () => {
    expect(run({ all: true }).rows.map((x) => x.node).join('')).toBe('ABCDDEE');
  });

  it('a loop: UNION stops, UNION ALL and a depth column do not, a limit does', () => {
    const loop = { edges: 'A B, B C, C A, C D' };
    expect(run(loop).endless).toBe(false);
    expect(run({ ...loop, all: true }).endless).toBe(true);
    expect(run({ ...loop, depth: true }).endless).toBe(true);
    expect(run({ ...loop, all: true, depth: true, limit: '4' }).endless).toBe(false);
    expect(run({ ...loop, all: true }).answer).toBe('This query never stops: A → B → C → A is a loop. The lab shows the first 8 rounds.');
    // The loop is not on the way when the start is behind it.
    expect(run({ ...loop, start: 'D', all: true }).loop).toBeNull();
  });

  it('matches a plain search and the number of paths on 600 random tables', () => {
    const rnd = rng(11);
    let endless = 0;
    for (let t = 0; t < 600; t++) {
      const names = ['A', 'B', 'C', 'D', 'E', 'F'];
      const set = new Set<string>();
      const m = 2 + Math.floor(rnd() * 8);
      for (let i = 0; i < m; i++) set.add(`${names[Math.floor(rnd() * 6)]} ${names[Math.floor(rnd() * 6)]}`);
      const edges = [...set].map((e) => e.split(' ') as [string, string]);
      const start = edges[0]![0];
      const text = [...set].join(', ');
      // Breadth-first search.
      const reach = new Set([start]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const [a, b] of edges) if (reach.has(a) && !reach.has(b)) grew = !!reach.add(b);
      }
      expect(new Set(run({ edges: text, start }).rows.map((x) => x.node))).toEqual(reach);
      expect(run({ edges: text, start }).rows.length).toBe(reach.size);
      // Walks counted by a vector times the table, one step at a time.
      const limit = 1 + Math.floor(rnd() * 5);
      let walks = new Map([[start, 1]]);
      let total = 1;
      let pairs = 1;
      for (let k = 0; k < limit; k++) {
        const next = new Map<string, number>();
        for (const [a, b] of edges) if (walks.has(a)) next.set(b, (next.get(b) ?? 0) + walks.get(a)!);
        walks = next;
        total += [...walks.values()].reduce((x, y) => x + y, 0);
        pairs += walks.size;
      }
      const all = run({ edges: text, start, all: true, depth: true, limit: String(limit) });
      if (!all.tooMany) expect(all.rows.length).toBe(total);
      expect(run({ edges: text, start, depth: true, limit: String(limit) }).rows.length).toBe(pairs);
      // Endless exactly when a walk longer than the number of names exists.
      let live = new Set([start]);
      for (let k = 0; k < 7; k++) live = new Set(edges.filter((e) => live.has(e[0])).map((e) => e[1]));
      const u = run({ edges: text, start, all: true });
      expect(u.endless).toBe(live.size > 0);
      if (u.endless) endless++;
    }
    expect(endless).toBeGreaterThan(100);
    expect(endless).toBeLessThan(500);
  });

  it('gives up politely when the rows explode', () => {
    const edges = Array.from({ length: 8 }, (_, i) => `N${i} a${i}, N${i} b${i}, a${i} N${i + 1}`).join(', ');
    expect(run({ edges, start: 'N0', all: true }).tooMany).toBe(false);
    const twice = Array.from({ length: 6 }, (_, i) => `N${i} a${i}, N${i} b${i}, a${i} N${i + 1}, b${i} N${i + 1}`).join(', ');
    expect(run({ edges: twice, start: 'N0', all: true }).rows.length).toBeLessThanOrEqual(400);
  });

  it('writes the query', () => {
    expect(run({ all: true, depth: true, limit: '3' }).sql).toBe("WITH RECURSIVE reach(node, depth) AS (\n  SELECT 'A', 0\n  UNION ALL\n  SELECT e.child, r.depth + 1\n  FROM reach r JOIN edge e ON e.parent = r.node\n  WHERE r.depth < 3\n)\nSELECT * FROM reach;");
  });

  it('clear mistakes', () => {
    const e = (f: Partial<typeof base>) => parseRecursql({ ...base, ...f }).error;
    expect(e({ edges: ' ' })).toBe('Type at least one row of the table, such as A B.');
    expect(e({ edges: 'A B, C' })).toBe('"C" is not a row. Write two short names, such as A B.');
    expect(e({ edges: 'A B, A->B' })).toBe('The row A B is there twice.');
    expect(e({ edges: Array.from({ length: 25 }, (_, i) => `A x${i}`).join(',') })).toBe('Use at most 24 rows.');
    expect(e({ start: '' })).toBe('Type the name to start from.');
    expect(e({ start: 'Z' })).toBe('"Z" is not in the table.');
    expect(e({ depth: true, limit: '0' })).toBe('The depth limit must be a whole number from 1 to 12, or empty.');
  });
});
