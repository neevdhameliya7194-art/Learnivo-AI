import { describe, expect, it } from 'vitest';
import { parseLinkState, solveLinkState, type LsLink } from '../src/linkstate';

const run = (links: string, source: string) => {
  const p = parseLinkState(links, source);
  if (!p.values) throw new Error(p.error);
  return solveLinkState(p.values);
};

const TEXTBOOK = 'u-v 2, u-x 1, u-w 5, v-x 2, v-w 3, x-w 3, x-y 1, w-y 1, w-z 5, y-z 2';

/** Seeded random numbers so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** All-pairs least costs by Floyd–Warshall, written separately from the solver. */
function floyd(names: string[], links: LsLink[]) {
  const i = new Map(names.map((n, k) => [n, k]));
  const d = names.map((_, a) => names.map((__, b) => (a === b ? 0 : Infinity)));
  for (const l of links) {
    const a = i.get(l.a)!;
    const b = i.get(l.b)!;
    d[a]![b] = Math.min(d[a]![b]!, l.cost);
    d[b]![a] = Math.min(d[b]![a]!, l.cost);
  }
  for (let k = 0; k < names.length; k++)
    for (let a = 0; a < names.length; a++) for (let b = 0; b < names.length; b++) if (d[a]![k]! + d[k]![b]! < d[a]![b]!) d[a]![b] = d[a]![k]! + d[k]![b]!;
  return (a: string, b: string) => d[i.get(a)!]![i.get(b)!]!;
}

describe('Link-state routing', () => {
  it('the usual six-router example from u', () => {
    const r = run(TEXTBOOK, 'u');
    expect(r.answer).toBe('Least costs from u: x 1, v 2, y 2, w 3, z 4. Forwarding table of u: v → v; w, x, y, z → x.');
    expect(r.steps.map((s) => s.nPrime.join(''))).toEqual(['u', 'ux', 'uxv', 'uxvy', 'uxvyw', 'uxvywz']);
    expect(r.steps[0]!.note).toBe('Start: N′ = {u}. Neighbours of u get the link cost (D(v) = 2, D(w) = 5, D(x) = 1); every other router starts at ∞.');
    expect(r.steps[1]!.note).toBe('x has the least cost outside N′, D(x) = 1, so x joins N′. Through x: D(v) stays 2; D(w) 5 → 4 via x; D(y) ∞ → 2 via x.');
    expect(r.steps[2]!.note).toBe('v has the least cost outside N′, D(v) = 2 (tied with y; the first name is taken), so v joins N′. Through v: D(w) stays 4.');
    expect(r.steps[3]!.note).toBe('y has the least cost outside N′, D(y) = 2, so y joins N′. Through y: D(w) 4 → 3 via y; D(z) ∞ → 4 via y.');
    expect(r.steps.at(-1)!.prev).toEqual({ v: 'u', w: 'y', x: 'u', y: 'x', z: 'y' });
    expect(r.routes.find((x) => x.dest === 'z')!.path).toEqual(['u', 'x', 'y', 'z']);
  });

  it('a later, cheaper path replaces the direct link', () => {
    const r = run('A-B 4, A-C 1, C-B 2, B-D 5, C-D 8, D-E 3', 'A');
    expect(r.answer).toBe('Least costs from A: C 1, B 3, D 8, E 11. Forwarding table of A: B, C, D, E → C.');
    expect(r.steps[2]!.note).toBe('B has the least cost outside N′, D(B) = 3, so B joins N′. Through B: D(D) 9 → 8 via B.');
  });

  it('equal-cost paths keep the first one found', () => {
    const r = run('s-a 1, s-b 1, a-t 1, b-t 1', 's');
    expect(r.steps[2]!.note).toBe('b has the least cost outside N′, D(b) = 1, so b joins N′. Through b: D(t) stays 2 (a tie through b is ignored).');
    expect(r.routes.find((x) => x.dest === 't')!.nextHop).toBe('a');
  });

  it('routers that cannot be reached and a source with every router as a neighbour', () => {
    const r = run('a-b 1, c-d 2', 'a');
    expect(r.answer).toBe('Least costs from a: b 1. Forwarding table of a: b → b. Not reachable: c, d.');
    expect(r.steps.at(-1)!.note).toBe('b has the least cost outside N′, D(b) = 1, so b joins N′. b has no neighbours left outside N′. Every router left outside N′ (c, d) is still at ∞: no path reaches them, so the algorithm stops.');
    expect(run('a-b 1, c-d 2', 'c').answer).toBe('Least costs from c: d 2. Forwarding table of c: d → d. Not reachable: a, b.');
    expect(run('h-a 3, h-b 1', 'h').steps[0]!.note).toBe('Start: N′ = {h}. Neighbours of h get the link cost (D(a) = 3, D(b) = 1); every other router is a neighbour.');
  });

  it('random networks: costs match Floyd–Warshall, paths add up, next hops are neighbours', () => {
    const r = rng(7);
    const pool = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(r() * 7);
      const names = pool.slice(0, n);
      const links: LsLink[] = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (r() < 0.45 && links.length < 20) links.push({ a: names[a]!, b: names[b]!, cost: 1 + Math.floor(r() * 9) });
      if (!links.length) continue;
      const used = [...new Set(links.flatMap((l) => [l.a, l.b]))];
      const source = used[Math.floor(r() * used.length)]!;
      const out = solveLinkState({ links, source });
      const d = floyd(used, links);
      const cost = (a: string, b: string) => links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))!.cost;
      for (const v of used) {
        if (v === source) continue;
        const route = out.routes.find((x) => x.dest === v);
        if (!Number.isFinite(d(source, v))) {
          expect(route).toBeUndefined();
          expect(out.unreachable).toContain(v);
          continue;
        }
        expect(route!.cost).toBe(d(source, v));
        expect(route!.path.slice(1).reduce((s, x, k) => s + cost(route!.path[k]!, x), 0)).toBe(route!.cost);
        expect(route!.nextHop).toBe(route!.path[1]);
      }
      // Routers join N′ in order of least cost.
      const order = out.steps.slice(1).map((s) => out.steps.at(-1)!.dist[s.added!]!);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  });

  it('every error message', () => {
    expect(parseLinkState(' ', 'u').error).toBe('Type the links, such as u-v 2, u-w 5.');
    expect(parseLinkState(Array.from({ length: 21 }, (_, i) => `a${i}-b 1`).join(', '), 'b').error).toBe('Use at most 20 links.');
    expect(parseLinkState('u-v', 'u').error).toBe('"u-v" is not a link. Write two router names and a cost, such as u-v 2.');
    expect(parseLinkState('u-u 2', 'u').error).toBe('A link joins two different routers (u-u).');
    expect(parseLinkState('u-v 0', 'u').error).toBe('The cost of u-v must be a whole number from 1 to 999.');
    expect(parseLinkState('u-v 2.5', 'u').error).toBe('The cost of u-v must be a whole number from 1 to 999.');
    expect(parseLinkState('u-v 2, v-u 3', 'u').error).toBe('The link v-u is given twice.');
    expect(parseLinkState('a-b 1, c-d 1, e-f 1, g-h 1, i-j 1, k-l 1', 'a').error).toBe('Use at most 10 routers.');
    expect(parseLinkState('u-v 2', ' ').error).toBe('Type the router that runs the algorithm (the source).');
    expect(parseLinkState('u-v 2', 'w').error).toBe('Router "w" is not in any link.');
    expect(parseLinkState('u v 2; v–w: 3\nw-x=4', 'u').values!.links).toEqual([
      { a: 'u', b: 'v', cost: 2 },
      { a: 'v', b: 'w', cost: 3 },
      { a: 'w', b: 'x', cost: 4 },
    ]);
  });
});
