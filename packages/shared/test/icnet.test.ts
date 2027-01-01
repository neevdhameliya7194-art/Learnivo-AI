import { describe, expect, it } from 'vitest';
import { ICNET_KINDS, icnetEdges, icnetNodes, icnetStats, parseIcnet, solveIcnet, type IcnetKind } from '../src/icnet';

const run = (...a: Parameters<typeof parseIcnet>) => {
  const p = parseIcnet(...a);
  if (!p.values) throw new Error(p.error);
  return solveIcnet(p.values);
};

/** Distances by breadth-first search over the links only. */
function bfs(n: number, edges: [number, number][], from: number): number[] {
  const d = Array(n).fill(-1) as number[];
  d[from] = 0;
  const q = [from];
  while (q.length) {
    const v = q.shift()!;
    for (const [a, b] of edges) {
      const w = a === v ? b : b === v ? a : -1;
      if (w >= 0 && d[w]! < 0) {
        d[w] = d[v]! + 1;
        q.push(w);
      }
    }
  }
  return d;
}

describe('Interconnection networks', () => {
  it('textbook figures for 16 nodes', () => {
    expect(icnetStats('ring', 16)).toMatchObject({ nodes: 16, links: 16, maxDegree: 2, diameter: 8, bisection: 2 });
    expect(icnetStats('mesh', 4)).toMatchObject({ nodes: 16, links: 24, minDegree: 2, maxDegree: 4, diameter: 6, bisection: 4 });
    expect(icnetStats('torus', 4)).toMatchObject({ nodes: 16, links: 32, maxDegree: 4, diameter: 4, bisection: 8 });
    expect(icnetStats('cube', 4)).toMatchObject({ nodes: 16, links: 32, maxDegree: 4, diameter: 4, bisection: 8 });
    // A hypercube's average over different nodes is d·2^(d−1)/(2^d − 1).
    expect(icnetStats('cube', 4).average).toBeCloseTo(32 / 15, 12);
  });

  it('every size agrees with breadth-first search on the links', () => {
    for (const k of ICNET_KINDS)
      for (let size = k.min; size <= k.max; size++) {
        const s = icnetStats(k.id, size);
        const e = icnetEdges(k.id, size);
        expect(e.length).toBe(s.links);
        expect(new Set(e.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`)).size).toBe(s.links);
        const deg = Array(s.nodes).fill(0) as number[];
        for (const [a, b] of e) {
          deg[a]!++;
          deg[b]!++;
        }
        expect([Math.min(...deg), Math.max(...deg)]).toEqual([s.minDegree, s.maxDegree]);
        const all = Array.from({ length: s.nodes }, (_, v) => bfs(s.nodes, e, v)).flat();
        expect(Math.max(...all)).toBe(s.diameter);
        expect(all.reduce((a, b) => a + b, 0) / (s.nodes * (s.nodes - 1))).toBeCloseTo(s.average, 10);
      }
  });

  it('bisection width against every balanced split, for up to 16 nodes', () => {
    const cases: [IcnetKind, number][] = [['ring', 5], ['ring', 8], ['mesh', 2], ['mesh', 3], ['mesh', 4], ['torus', 3], ['torus', 4], ['cube', 1], ['cube', 2], ['cube', 3], ['cube', 4]];
    for (const [kind, size] of cases) {
      const n = icnetNodes(kind, size);
      const e = icnetEdges(kind, size);
      let best = Infinity;
      for (let m = 0; m < 1 << n; m++) {
        let ones = 0;
        for (let x = m; x; x &= x - 1) ones++;
        if (ones !== Math.floor(n / 2)) continue;
        let cut = 0;
        for (const [a, b] of e) cut += ((m >> a) ^ (m >> b)) & 1;
        if (cut < best) best = cut;
      }
      expect(icnetStats(kind, size).bisection, `${kind} ${size}`).toBe(best);
    }
  });

  it('every route is a shortest path along real links', () => {
    for (const [kind, size] of [['ring', 7], ['ring', 8], ['mesh', 4], ['torus', 4], ['torus', 5], ['cube', 4]] as [IcnetKind, number][]) {
      const n = icnetNodes(kind, size);
      const e = icnetEdges(kind, size);
      const link = new Set(e.flatMap(([a, b]) => [`${a}-${b}`, `${b}-${a}`]));
      for (let a = 0; a < n; a++) {
        const d = bfs(n, e, a);
        for (let b = 0; b < n; b++) {
          const r = solveIcnet({ kind, size, from: a, to: b });
          expect(r.route[0]).toBe(a);
          expect(r.route[r.route.length - 1]).toBe(b);
          expect(r.route.length - 1).toBe(d[b]);
          expect(r.notes.length).toBe(r.route.length);
          for (let i = 1; i < r.route.length; i++) expect(link.has(`${r.route[i - 1]}-${r.route[i]}`)).toBe(true);
        }
      }
    }
  });

  it('e-cube and wrap-around wording', () => {
    const c = run('cube', '4', '2', '13');
    expect(c.route).toEqual([2, 3, 1, 5, 13]);
    expect(c.notes[0]).toBe('Start at 0010. 0010 XOR 1101 = 1111: 4 bits differ, so the route has 4 hops.');
    expect(c.notes[1]).toBe('Hop 1: flip bit 0 to 0011.');
    expect(c.notes[4]).toBe('Hop 4: flip bit 3 to 1101. Arrived.');
    expect(c.answer).toBe('4-dimensional hypercube: 16 nodes, 32 links, diameter 4, bisection width 8. From 0010 to 1101 takes 4 hops.');
    const t = run('torus', '4', '0', '15');
    expect(t.route).toEqual([0, 3, 15]);
    expect(t.notes[1]).toBe('Hop 1: left over the wrap-around link to (0, 3).');
    expect(run('mesh', '4', '0', '15').route).toEqual([0, 1, 2, 3, 7, 11, 15]);
    expect(run('ring', '8', '1', '7').route).toEqual([1, 0, 7]);
    expect(run('ring', '8', '3', '3').notes).toEqual(['Source and destination are the same node, 3: no link is used.']);
    expect(run('cube', '1', '0', '1').notes[0]).toBe('Start at 0. 0 XOR 1 = 1: 1 bit differs, so the route has 1 hop.');
  });

  it('clear mistakes', () => {
    expect(parseIcnet('ring', '2', '0', '1').error).toBe('Ring: the number of nodes must be a whole number from 3 to 24.');
    expect(parseIcnet('mesh', '7', '0', '1').error).toBe('Mesh: the nodes along one side must be a whole number from 2 to 6.');
    expect(parseIcnet('torus', 'x', '0', '1').error).toBe('Torus: the nodes along one side must be a whole number from 3 to 6.');
    expect(parseIcnet('cube', '6', '0', '1').error).toBe('Hypercube: the number of dimensions must be a whole number from 1 to 5.');
    expect(parseIcnet('cube', '3', '8', '1').error).toBe('The source must be a node number from 0 to 7.');
    expect(parseIcnet('cube', '3', '0', '-1').error).toBe('The destination must be a node number from 0 to 7.');
  });
});
