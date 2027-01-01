import { describe, expect, it } from 'vitest';
import { VCOVER_EXAMPLES, parseVcover, solveVcover, vcoverMissed } from '../src/vcover';

const run = (text: string) => {
  const p = parseVcover(text);
  if (!p.values) throw new Error(p.error);
  return solveVcover(p.values);
};

describe('vertex cover', () => {
  it('known graphs', () => {
    const [six, star, ring, petersen] = VCOVER_EXAMPLES.map((e) => run(e.edges));
    expect(six!.answer).toBe('The smallest vertex cover has 3 vertices: A, C, E. The other 3 (B, D, F) form a largest independent set.');
    expect(star!.answer).toBe('The smallest vertex cover has 1 vertex: A. The other 5 (B, C, D, E, F) form a largest independent set.');
    expect(star!.quick).toHaveLength(2);
    expect([ring!.best.length, ring!.matching, ring!.bipartite, ring!.ways]).toEqual([3, 2, false, 5]);
    expect(petersen!.input.names).toHaveLength(10);
    expect(petersen!.input.edges).toHaveLength(15);
    expect([petersen!.best.length, petersen!.rest.length, petersen!.matching]).toEqual([6, 4, 5]);
  });

  it('random graphs: branching gives the same size, and the theory holds', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    // Take one end of the first edge or the other.
    const branch = (e: [number, number][]): number => (e.length ? 1 + Math.min(...e[0]!.map((v) => branch(e.filter((x) => !x.includes(v))))) : 0);
    let even = 0;
    for (let t = 0; t < 300; t++) {
      const n = 3 + Math.floor(rnd() * 6);
      const text: string[] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rnd() < 0.4 && text.length < 24) text.push(`${'ABCDEFGH'[i]}-${'ABCDEFGH'[j]}`);
      if (!text.length) continue;
      const r = run(text.join(' '));
      expect(r.best.length).toBe(branch(r.input.edges));
      expect(vcoverMissed(r.input, r.best)).toEqual([]);
      expect(vcoverMissed(r.input, r.quick)).toEqual([]);
      expect(r.input.edges.some((e) => e.every((v) => r.rest.includes(v)))).toBe(false);
      expect(r.matching).toBeLessThanOrEqual(r.best.length);
      expect(r.quick.length).toBeLessThanOrEqual(2 * r.best.length);
      expect(r.quick.length / 2).toBeLessThanOrEqual(r.matching);
      if (r.bipartite) {
        even++;
        // König: equal in a bipartite graph.
        expect(r.matching).toBe(r.best.length);
      }
    }
    expect(even).toBeGreaterThan(30);
  });

  it('clear mistakes', () => {
    expect(parseVcover('').error).toBe('Type the edges, such as A-B B-C.');
    expect(parseVcover('A-BC').error).toBe('"A-BC" is not an edge. Use one letter or digit for each vertex, such as A-B.');
    expect(parseVcover('A-A').error).toBe('The edge A-A joins a vertex to itself.');
    expect(parseVcover('A-B b-a').error).toBe('The edge A-B is there twice.');
    expect(parseVcover('A-B C-D E-F G-H I-J K-L').error).toBe('Use at most 10 vertices.');
    const all: string[] = [];
    for (const [i, a] of [...'ABCDEFGH'].entries()) for (const b of 'ABCDEFGH'.slice(i + 1)) all.push(`${a}-${b}`);
    expect(parseVcover(all.join(' ')).error).toBe('Use at most 24 edges.');
  });
});
