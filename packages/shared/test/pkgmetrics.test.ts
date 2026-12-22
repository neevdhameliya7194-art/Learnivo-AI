import { describe, expect, it } from 'vitest';
import { parsePkgMetrics, solvePkgMetrics, type PkgIn } from '../src/pkgmetrics';

const run = (t: string) => {
  const p = parsePkgMetrics(t);
  if (!p.values) throw new Error(p.error);
  return solvePkgMetrics(p.values);
};
const SHOP = 'UI 0/12 -> Orders, Core\nOrders 2/8 -> Core, Store\nStore 1/10 -> Core\nCore 6/8\nReports 0/5 -> Orders, Store';

describe('Package coupling metrics', () => {
  it('Ca, Ce, I, A and D by hand', () => {
    const r = run(SHOP);
    const orders = r.packages[1]!;
    expect([orders.ca, orders.ce, orders.i, orders.a, orders.d]).toEqual([2, 2, 0.5, 0.25, 0.25]);
    expect(orders.usedBy).toEqual(['UI', 'Reports']);
    const core = r.packages[3]!;
    expect([core.ca, core.ce, core.i, core.a, core.d]).toEqual([3, 0, 0, 0.75, 0.25]);
    expect(r.packages.map((p) => p.i)).toEqual([1, 0.5, 1 / 3, 0, 1]);
    expect(r.worst!.name).toBe('Store');
    expect(r.answer).toBe('Store is farthest from the main sequence: D = 0.567. The average distance is 0.213.');
    expect([r.sdp, r.cycles]).toEqual([[], []]);
  });

  it('the corners: pain, uselessness and a package on its own', () => {
    const r = run('A 0/4 -> Db\nB 0/4 -> Db\nDb 0/20\nPlan 5/5 -> Db\nAlone 1/2');
    const zone = Object.fromEntries(r.packages.map((p) => [p.name, [p.zone, p.d]]));
    expect(zone).toEqual({ A: ['near', 0], B: ['near', 0], Db: ['pain', 1], Plan: ['useless', 1], Alone: ['none', null] });
    expect(r.packages[2]!.note).toContain('D = |0 + 0 − 1| = 1. Zone of pain');
    expect(r.packages[4]!.note).toContain('I = —');
    expect(run('A 1/2\nB 1/2').answer).toBe('No package uses another, so there is no coupling to measure.');
    expect(run('A 0/2 -> B\nB 3/3').answer).toBe('Every package lies exactly on the main sequence, A + I = 1.');
  });

  it('finds dependencies on less stable packages, and cycles', () => {
    const r = run('X 0/1 -> S\nY 0/1 -> S\nS 1/2 -> U\nU 0/3 -> P, Q\nP 1/1\nQ 1/1');
    expect(r.sdp).toEqual([{ from: 'S', to: 'U' }]);
    const c = run('A 0/1 -> B\nB 0/1 -> C\nC 0/1 -> A\nD 0/1 -> E, A\nE 0/1 -> D\nF 0/1 -> E');
    expect(c.cycles).toEqual([['A', 'B', 'C'], ['D', 'E']]);
  });

  it('holds its bounds on random systems, and cycles match walking the graph', () => {
    let seed = 77;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 8);
      const input: PkgIn[] = Array.from({ length: n }, (_, i) => {
        const classes = 1 + Math.floor(rnd() * 12);
        return { name: `P${i}`, classes, abstract: Math.floor(rnd() * (classes + 1)), uses: Array.from({ length: n }, (_, j) => `P${j}`).filter((_, j) => j !== i && rnd() < 0.2) };
      });
      const r = solvePkgMetrics(input);
      expect(r.packages.reduce((a, p) => a + p.ca, 0)).toBe(r.packages.reduce((a, p) => a + p.ce, 0));
      for (const p of r.packages) {
        if (p.d === null) continue;
        expect(p.i! >= 0 && p.i! <= 1 && p.d >= 0 && p.d <= 1).toBe(true);
      }
      // Transitive closure by repeated squaring of the adjacency matrix.
      const m = input.map((p) => input.map((q) => p.uses.includes(q.name)));
      for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (m[i]![k] && m[k]![j]) m[i]![j] = true;
      expect(new Set(r.cycles.flat())).toEqual(new Set(input.filter((_, i) => m[i]![i]).map((p) => p.name)));
      for (const c of r.cycles) for (const a of c) for (const b of c) expect(m[Number(a.slice(1))]![Number(b.slice(1))]).toBe(true);
      // If every dependency points to a strictly more stable package there can be no cycle.
      if (r.packages.every((p) => p.uses.every((u) => r.packages.find((q) => q.name === u)!.i! < p.i!))) expect(r.cycles).toEqual([]);
    }
  });

  it('explains every mistake', () => {
    expect(parsePkgMetrics('A 0/1').error).toBe('Describe 2 to 10 packages, one on each line.');
    expect(parsePkgMetrics('A 0/1\nB').error).toBe('"B" should look like: Orders 2/8 -> Core, Utils (abstract classes / all classes, then what it uses).');
    expect(parsePkgMetrics('A 0/0\nB 0/1').error).toBe('A needs 1 to 500 classes.');
    expect(parsePkgMetrics('A 3/2\nB 0/1').error).toBe('A cannot have more abstract classes (3) than classes (2).');
    expect(parsePkgMetrics('A 0/1\nA 0/1').error).toBe('A is described twice.');
    expect(parsePkgMetrics('A 0/1 -> A\nB 0/1').error).toBe('A cannot use itself.');
    expect(parsePkgMetrics('A 0/1 -> C\nB 0/1').error).toBe('A uses C, but C has no line of its own.');
  });
});
