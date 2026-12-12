import { describe, expect, it } from 'vitest';
import { parseWaitFor, solveWaitFor } from '../src/waitfor';

const run = (...a: Parameters<typeof parseWaitFor>) => {
  const p = parseWaitFor(...a);
  if (!p.values) throw new Error(p.error);
  return solveWaitFor(p.values);
};

describe('Deadlock detection with a wait-for graph', () => {
  it('finds the textbook three-process cycle and a process stuck behind it', () => {
    const r = run('P1: R1, P2: R2, P3: R3, P4: R4', 'P1: R2, P2: R3, P3: R1, P4: R1');
    expect(r.edges.map((e) => `${e.from}>${e.to}:${e.resource}`)).toEqual(['P1>P2:R2', 'P2>P3:R3', 'P3>P1:R1', 'P4>P1:R1']);
    expect(r.deadlocked).toEqual(['P1', 'P2', 'P3', 'P4']);
    expect(r.cycle).toEqual(['P1', 'P2', 'P3', 'P1']);
    expect(r.behind).toEqual(['P4']);
    expect(r.order).toEqual([]);
    expect(r.answer).toBe('Deadlock: P1, P2, P3 and P4 are deadlocked, with the cycle P1 → P2 → P3 → P1. P4 is stuck waiting behind it.');
  });

  it('reduces a chain with no cycle and reports the finishing order', () => {
    const r = run('P1: R1, P2: R2, P3: R3', 'P1: R2, P2: R3');
    expect(r.order).toEqual(['P3', 'P2', 'P1']);
    expect(r.steps.map((s) => s.note)).toEqual([
      'P3 can finish: it waits for nothing. It releases R3.',
      'P2 can finish: its requests (R3) can now be granted. It releases R2.',
      'P1 can finish: its requests (R2) can now be granted. It releases R1.',
    ]);
    expect(r.answer).toBe('No deadlock: the wait-for graph has no cycle, so the processes can finish in the order P3, P2, P1.');
  });

  it('a cycle that starts later is found from the lowest deadlocked process, and others still finish', () => {
    const r = run('P1: R1, P2: R2, P3: R3, P5: R5', 'P1: R5, P2: R3, P3: R2');
    expect(r.order).toEqual(['P5', 'P1']);
    expect(r.deadlocked).toEqual(['P2', 'P3']);
    expect(r.cycle).toEqual(['P2', 'P3', 'P2']);
    expect(r.steps.at(-1)!.note).toBe('No other process can finish: P2 and P3 each wait for a resource held by another of them. Cycle: P2 → P3 → P2.');
  });

  it('a process holding several resources and waiting on several', () => {
    const r = run('P1: R1 R2, P2: R3', 'P2: R1 R2');
    expect(r.edges).toHaveLength(2);
    expect(r.order).toEqual(['P1', 'P2']);
    expect(r.steps[0]!.note).toBe('P1 can finish: it waits for nothing. It releases R1, R2.');
    expect(r.steps[1]!.note).toBe('P2 can finish: its requests (R1, R2) can now be granted. It releases R3.');
  });

  it('agrees with a brute-force cycle check on random graphs', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const holds = Array.from({ length: n }, (_, i) => `P${i + 1}: R${i + 1}`);
      const reqs: string[] = [];
      for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) if (i !== j && rnd() < 0.25) reqs.push(`P${i}: R${j}`);
      const r = run(holds.join(', '), reqs.join(', '));
      // Brute force: p is deadlocked iff it can reach a cycle in the wait-for graph.
      const adj = new Map<number, number[]>();
      for (const s of reqs) {
        const [a, b] = s.match(/\d+/g)!.map(Number);
        adj.set(a!, [...(adj.get(a!) ?? []), b!]);
      }
      const reach = (from: number) => {
        const seen = new Set<number>();
        const stack = [...(adj.get(from) ?? [])];
        while (stack.length) {
          const x = stack.pop()!;
          if (seen.has(x)) continue;
          seen.add(x);
          stack.push(...(adj.get(x) ?? []));
        }
        return seen;
      };
      const onCycle = (p: number) => reach(p).has(p);
      const stuck = Array.from({ length: n }, (_, i) => i + 1).filter((p) => onCycle(p) || [...reach(p)].some(onCycle));
      expect(r.deadlocked).toEqual(stuck.map((p) => `P${p}`));
      expect(r.order.length + r.deadlocked.length).toBe(n);
      if (r.cycle.length) {
        for (let k = 0; k + 1 < r.cycle.length; k++) expect(r.edges.some((e) => e.from === r.cycle[k] && e.to === r.cycle[k + 1])).toBe(true);
        expect(r.cycle[0]).toBe(r.cycle.at(-1));
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseWaitFor('', 'P1: R1').error).toBe('Say which process holds which resource, such as P1: R1, P2: R2.');
    expect(parseWaitFor('P1 holds R1', '').error).toBe('"P1 holds R1" is not understood in "holds". Write a process then resources, such as P1: R2.');
    expect(parseWaitFor('P1: R1', 'X: R1').error).toBe('"X: R1" is not understood in "waits for". Write a process then resources, such as P1: R2.');
    expect(parseWaitFor('P1: R1, P2: R1', '').error).toBe('R1 is held by both P1 and P2, but each resource here has one instance.');
    expect(parseWaitFor('P1: R1', 'P2: R7').error).toBe('P2 waits for R7, but no process holds R7, so it would be granted at once. List only requests for held resources.');
    expect(parseWaitFor('P1: R1', 'P1: R1').error).toBe('P1 already holds R1, so it cannot wait for it.');
    const many = Array.from({ length: 11 }, (_, i) => `P${i + 1}: R${i + 1}`).join(', ');
    expect(parseWaitFor(many, '').error).toBe('Use at most 10 processes.');
    expect(parseWaitFor('P1: R1 R2 R3 R4 R5 R6 R7 R8 R9 R10 R11', '').error).toBe('Use at most 10 resources.');
  });
});
