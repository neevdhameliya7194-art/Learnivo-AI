import { describe, expect, it } from 'vitest';
import { countInfTruth, parseCountInf, solveCountInf, type CountInfLink, type CountInfMethod } from '../src/countinf';

const run = (links: string, change: string, dest: string, infinity: string, method: CountInfMethod) => {
  const p = parseCountInf({ links, change, dest, infinity, method });
  if (!p.values) throw new Error(p.error);
  return solveCountInf(p.values);
};

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Count to infinity', () => {
  it('textbook triangle: a cost rise from 4 to 60 takes 47 rounds plainly and 3 with poisoned reverse', () => {
    const p = run('A B 4\nB C 1\nA C 50', 'A B 60', 'A', '100', 'plain');
    expect(p.before).toEqual({ dist: [0, 4, 5], next: [-1, 0, 1] });
    expect(p.settleRounds).toBe(47);
    expect(p.loopRounds).toBe(45);
    expect(p.rounds[1]!.note).toBe('Round 1: B → 6 via C. Routing loop: B, C.');
    expect(p.rounds.at(-1)!.dist).toEqual([0, 51, 50]);
    expect(p.answer).toBe(
      'With plain distance vector, after the link A–B changes cost to 60 the routes to A settle in 47 rounds: every router still has a route. Bad news travels slowly: B’s distance rose 24 times (4 → 6 → 8 → 10 → 12 → 14 → … → 51), the count-to-infinity problem. A routing loop existed in 45 rounds.',
    );
    const q = run('A B 4\nB C 1\nA C 50', 'A B 60', 'A', '100', 'poison');
    expect(q.rounds.map((r) => r.note)).toEqual(['Routes to A have settled. Now the link A–B changes cost to 60.', 'Round 1: B → 60 via A.', 'Round 2: C → 50 via A.', 'Round 3: B → 51 via C.']);
    expect(q.answer).toBe('With poisoned reverse, after the link A–B changes cost to 60 the routes to A settle in 3 rounds: every router still has a route. No router’s distance rose more than once.');
  });

  it('a chain after a failure counts to 16 plainly; poisoned reverse stops it at once', () => {
    const p = run('A B 1\nB C 1', 'A B fail', 'A', '16', 'plain');
    expect(p.settleRounds).toBe(15);
    expect(p.climb).toBe('1 → 3 → 5 → 7 → 9 → 11 → … → ∞');
    expect(p.answer).toContain('B, C end with no route (16 = infinity)');
    const q = run('A B 1\nB C 1', 'A B fail', 'A', '16', 'poison');
    expect(q.settleRounds).toBe(2);
    expect(q.rises).toBe(1);
    expect(q.after).toEqual([{ a: 'B', b: 'C', cost: 1 }]);
  });

  it('poisoned reverse does not help a loop of three routers', () => {
    const q = run('D A 1\nA B 1\nA C 1\nB C 1', 'D A fail', 'D', '16', 'poison');
    expect(q.settleRounds).toBe(15);
    expect(q.rises).toBeGreaterThanOrEqual(2);
    expect(q.answer).toContain('the count-to-infinity problem');
    expect(q.rounds[2]!.note).toBe('Round 2: B → 3 via C, C → 3 via B. Routing loop: B, C.');
    expect(q.rounds.at(-1)!.dist).toEqual([0, 16, 16, 16]);
  });

  it('a change that moves no route, and good news that travels fast', () => {
    const none = run('A B 1\nB C 1\nA C 5', 'A C 9', 'A', '16', 'plain');
    expect(none.settleRounds).toBe(0);
    expect(none.answer).toBe('With plain distance vector, no route to A changes when the link A–C changes cost to 9.');
    const good = run('A B 1\nB C 1\nC D 1\nA D 9', 'A D 1', 'A', '16', 'plain');
    expect(good.rises).toBe(0);
    expect(good.settleRounds).toBe(1);
    expect(good.rounds.at(-1)!.dist).toEqual([0, 1, 2, 1]);
  });

  it('300 random networks settle on the true shortest distances (Dijkstra, capped) with both methods', () => {
    const r = seeded(5);
    const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    for (let t = 0; t < 300; t++) {
      const n = int(2, 7);
      const names = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
      const links: CountInfLink[] = [];
      for (let i = 1; i < n; i++) links.push({ a: names[int(0, i - 1)]!, b: names[i]!, cost: int(1, 6) });
      for (let k = 0; k < int(0, 4); k++) {
        const a = int(0, n - 1);
        const b = int(0, n - 1);
        if (a !== b && !links.some((l) => [l.a, l.b].sort().join() === [names[a]!, names[b]!].sort().join())) links.push({ a: names[a]!, b: names[b]!, cost: int(1, 6) });
      }
      const which = links[int(0, links.length - 1)]!;
      const newCost = r() < 0.5 ? null : which.cost === 1 ? int(2, 9) : int(1, which.cost - 1);
      const dest = names[int(0, n - 1)]!;
      const infinity = int(10, 40);
      for (const method of ['plain', 'poison'] as const) {
        const res = solveCountInf({ links, change: { a: which.a, b: which.b, newCost }, dest, infinity, method });
        expect(res.settled).toBe(true);
        const nodes = res.nodes;
        expect(res.before.dist).toEqual(countInfTruth(nodes, links, dest, infinity));
        expect(res.rounds.at(-1)!.dist).toEqual(countInfTruth(nodes, res.after, dest, infinity));
        // Every next hop at the end is a neighbour on a shortest path.
        const end = res.rounds.at(-1)!;
        end.next.forEach((v, u) => {
          if (v < 0) return;
          const link = res.after.find((l) => (l.a === nodes[u] && l.b === nodes[v]) || (l.b === nodes[u] && l.a === nodes[v]))!;
          expect(link.cost + end.dist[v]!).toBe(end.dist[u]);
        });
      }
    }
  });

  it('reports every mistake', () => {
    const base = { links: 'A B 1\nB C 1', change: 'A B fail', dest: 'A', infinity: '16', method: 'plain' as const };
    const err = (o: Partial<typeof base>) => parseCountInf({ ...base, ...o }).error;
    expect(err({ links: ' ' })).toBe('Type the links, one per line: two router names and a cost, such as A B 1.');
    expect(err({ links: Array.from({ length: 21 }, (_, i) => `A N${i} 1`).join('\n') })).toBe('Use at most 20 links.');
    expect(err({ links: 'A B' })).toBe('Link 1: write two router names (a letter, then up to 3 letters or digits) and a whole-number cost, such as A B 1.');
    expect(err({ links: 'A A 1' })).toBe('Link 1: a link joins two different routers.');
    expect(err({ links: 'A B 0' })).toBe('Link 1: the cost must be from 1 to 1000.');
    expect(err({ links: 'A B 1\nB A 2' })).toBe('Link 2: B–A is listed twice.');
    expect(err({ links: Array.from({ length: 10 }, (_, i) => `A R${i} 1`).join('\n') })).toBe('Use at most 10 routers.');
    expect(err({ dest: 'Z' })).toBe('The destination must be one of the routers: A, B, C.');
    expect(err({ change: 'A B' })).toBe('Write the change as two routers and a new cost, or the word fail, such as B C fail.');
    expect(err({ change: 'A C fail' })).toBe('There is no link A–C to change.');
    expect(err({ change: 'A B 0' })).toBe('The new cost must be from 1 to 1000, or fail.');
    expect(err({ change: 'B A 1' })).toBe('The link B–A already costs 1: give a different cost, or fail.');
    expect(err({ infinity: '1' })).toBe('Infinity must be a whole number from 2 to 1000 (RIP uses 16).');
    expect(parseCountInf({ ...base, links: 'A B 1; B C 1', change: 'b a FAIL' }).error).toBe('There is no link b–a to change.');
    expect(parseCountInf({ ...base, links: 'A B 1; B C 1', change: 'B A Fail' }).values!.change).toEqual({ a: 'A', b: 'B', newCost: null });
  });
});
