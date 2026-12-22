import { describe, expect, it } from 'vitest';
import { parseMaxFlow, solveMaxFlow, type MaxFlowInput } from '../src/maxflow';

const CLRS = 'S V1 16\nS V2 13\nV1 V3 12\nV2 V1 4\nV3 V2 9\nV2 V4 14\nV4 V3 7\nV3 T 20\nV4 T 4';
const run = (edges: string, source = 'S', sink = 'T') => {
  const p = parseMaxFlow({ edges, source, sink });
  if (!p.values) throw new Error(p.error);
  return solveMaxFlow(p.values);
};

/** The smallest cut found by trying every set of nodes. */
function bruteCut(g: MaxFlowInput): number {
  const inner = g.nodes.filter((n) => n !== g.source && n !== g.sink);
  let best = Infinity;
  for (let mask = 0; mask < 1 << inner.length; mask++) {
    const side = new Set([g.source, ...inner.filter((_, i) => mask & (1 << i))]);
    best = Math.min(best, g.edges.filter((e) => side.has(e.from) && !side.has(e.to)).reduce((a, e) => a + e.capacity, 0));
  }
  return best;
}

describe('Maximum flow', () => {
  it('the well-known six-node network carries 23', () => {
    const r = run(CLRS);
    expect(r.answer).toBe('Maximum flow from S to T = 23.');
    expect(r.paths.map((p) => p.bottleneck)).toEqual([12, 4, 7]);
    expect(r.sourceSide).toEqual(['S', 'V1', 'V2', 'V4']);
    expect(r.lines[2]).toBe('Pipes across the cut: V1 → V3 (12), V4 → V3 (7), V4 → T (4). Capacity 12 + 7 + 4 = 23.');
  });

  it('takes flow back along a used pipe when that helps', () => {
    // The first shortest path uses A → D; a later one must undo it.
    const r = run('S A 1\nA D 1\nD T 1\nS C 1\nC D 1\nA E 1\nE F 1\nF T 1');
    expect(r.value).toBe(2);
    expect(r.paths[1]!.hops.some((h) => h.back)).toBe(true);
    expect(r.steps[2]!.note).toBe('Path 2: S → C → D ⇠ A → E → F → T. Least room = min(1, 1, 1, 1, 1, 1) = 1. It takes 1 back from A → D. Total flow 2.');
    expect(r.flows[1]).toBe(0);
  });

  it('matches the smallest of all cuts on random networks, and every flow is legal', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let k = 0; k < 300; k++) {
      const nodes = ['S', 'A', 'B', 'C', 'D', 'E', 'T'].slice(0, 3 + Math.floor(rnd() * 4)).concat('T').filter((x, i, a) => a.indexOf(x) === i);
      const edges: MaxFlowInput['edges'] = [];
      for (const from of nodes) for (const to of nodes) if (from !== to && rnd() < 0.4) edges.push({ from, to, capacity: 1 + Math.floor(rnd() * 20) });
      const g = { nodes, edges, source: 'S', sink: 'T' };
      const r = solveMaxFlow(g);
      expect(r.value).toBe(bruteCut(g));
      expect(r.cut.reduce((a, i) => a + edges[i]!.capacity, 0)).toBe(r.value);
      for (const s of r.steps) {
        s.flows.forEach((f, i) => {
          expect(f).toBeGreaterThanOrEqual(0);
          expect(f).toBeLessThanOrEqual(edges[i]!.capacity);
        });
        for (const n of nodes) {
          const net = edges.reduce((a, e, i) => a + (e.from === n ? s.flows[i]! : 0) - (e.to === n ? s.flows[i]! : 0), 0);
          expect(net).toBe(n === 'S' ? s.total : n === 'T' ? 0 - s.total : 0);
        }
      }
      // Edmonds–Karp: path lengths never shrink.
      for (let i = 1; i < r.paths.length; i++) expect(r.paths[i]!.hops.length).toBeGreaterThanOrEqual(r.paths[i - 1]!.hops.length);
    }
  });

  it('an unreachable sink and a single pipe', () => {
    const none = run('S A 4\nB T 3');
    expect(none.value).toBe(0);
    expect(none.lines).toEqual(['No path leads from S to T.', 'Minimum cut: {S, A} | {B, T}.', 'No pipe crosses the cut, so its capacity is 0.']);
    const one = run('a b 7', 'a', 'B');
    expect(one.steps[1]!.note).toBe('Path 1: A → B. Room 7. Total flow 7.');
    expect(one.lines[0]).toBe('1 augmenting path: 7.');
  });

  it('explains every mistake', () => {
    const err = (edges: string, source = 'S', sink = 'T') => parseMaxFlow({ edges, source, sink }).error;
    expect(err(' ')).toBe('Type at least one pipe, such as "S A 10".');
    expect(err(Array.from({ length: 17 }, (_, i) => `S A${i} 1`).join('\n'))).toBe('Up to 16 pipes fit on this page.');
    expect(err('S T')).toBe('Line 1 must be from, to and capacity, such as "S A 10".');
    expect(err('S T 5\nS LONG 2')).toBe('Line 2 must be from, to and capacity, such as "S A 10".');
    expect(err('S T 0')).toBe('Line 1: the capacity must be a whole number from 1 to 999.');
    expect(err('S T 2.5')).toContain('whole number');
    expect(err('S S 5')).toBe('Line 1 joins S to itself.');
    expect(err('S T 5\ns t 6')).toBe('S → T is listed twice. Add the two capacities together instead.');
    expect(err('S A 1\nB C 1\nD E 1\nF G 1\nH T 1')).toBe('Up to 8 nodes fit on this page; this network has 10.');
    expect(err('S T 5', 'X')).toBe('The source must be one of the nodes in the list.');
    expect(err('S T 5', 'S', '')).toBe('The sink must be one of the nodes in the list.');
    expect(err('S T 5', 'T', 'T')).toBe('The source and the sink must be different nodes.');
  });
});
