import { describe, expect, it } from 'vitest';
import { HALL_EXAMPLES, parseHall, solveHall, type HallInput } from '../src/hall';

const run = (text: string) => {
  const p = parseHall(text);
  if (!p.values) throw new Error(p.error);
  return solveHall(p.values);
};

/** Brute force: the largest set of edges with no shared vertex. */
function bruteMax(g: HallInput): number {
  let best = 0;
  const go = (i: number, used: Set<string>, size: number) => {
    if (i === g.left.length) {
      best = Math.max(best, size);
      return;
    }
    go(i + 1, used, size);
    for (const v of g.adj[g.left[i]!]!)
      if (!used.has(v)) {
        used.add(v);
        go(i + 1, used, size + 1);
        used.delete(v);
      }
  };
  go(0, new Set(), 0);
  return best;
}

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe("Bipartite matching and Hall's theorem", () => {
  it('finds a perfect matching through a long augmenting path', () => {
    const r = run(HALL_EXAMPLES[0].text);
    expect(r.answer).toBe("Every left vertex is matched: A–Y, B–X, C–W, D–Z (4 edges). Hall's condition holds: every set of k left vertices has at least k neighbours.");
    expect(r.steps[3]!.path).toEqual(['D', 'Z', 'B', 'X', 'A', 'Y', 'C', 'W']);
    expect(r.steps[1]!.note).toBe('B: augmenting path B–X–A–Y ends at the free vertex Y. Flip it: B–X, A–Y are now matched. The matching has 2 edges.');
    expect(r.deficiency).toBe(0);
    expect(r.witness).toBeNull();
    expect(r.rows.every((x) => x.ok)).toBe(true);
    expect(r.cover).toHaveLength(4);
  });

  it('names the set that breaks Hall and a König cover', () => {
    const r = run(HALL_EXAMPLES[1].text);
    expect(r.answer).toBe("The largest matching has 3 edges: A–X, B–Y, D–Z; C is left unmatched. Hall's condition fails: {A, C} has 2 vertices but only 1 neighbour {X}, a deficiency of 1.");
    expect(r.steps[2]!.note).toBe('C: no augmenting path. Every alternating route reaches only {X}, all matched, so C stays unmatched.');
    expect(r.cover).toEqual(['B', 'D', 'X']);
    expect(r.rows.map((x) => `${x.k} ${x.set.join('')} ${x.neighbours.join('')} ${x.ok}`)).toEqual(['1 A X true', '2 AC X false', '3 ABC XY false', '4 ABCD XYZ false']);
  });

  it('handles the jobs example and a vertex with no neighbours', () => {
    expect(run(HALL_EXAMPLES[3].text).answer).toBe("The largest matching has 4 edges: J1–W2, J2–W1, J3–W3, J5–W4; J4 is left unmatched. Hall's condition fails: {J1, J2, J3, J4} has 4 vertices but only 3 neighbours {W1, W2, W3}, a deficiency of 1.");
    const r = run('A: X\nB:\nC: X');
    expect(r.steps[1]!.note).toBe('B has no neighbours, so it cannot be matched.');
    expect(r.answer).toBe("The largest matching has 1 edge: A–X; B, C are left unmatched. Hall's condition fails: {A, B, C} has 3 vertices but only 1 neighbour {X}, a deficiency of 2.");
    expect(run('A:\nB: X').answer).toBe("The largest matching has 1 edge: B–X; A is left unmatched. Hall's condition fails: {A} has 1 vertex but only 0 neighbours, a deficiency of 1.");
  });

  it('agrees with brute force, defect Hall and König on random graphs', () => {
    const r = rng(42);
    for (let t = 0; t < 300; t++) {
      const nl = 1 + Math.floor(r() * 6);
      const nr = 1 + Math.floor(r() * 6);
      const R = Array.from({ length: nr }, (_, i) => `R${i + 1}`);
      const lines = Array.from({ length: nl }, (_, i) => `L${i + 1}: ${R.filter(() => r() < 0.4).join(' ')}`);
      if (!lines.some((l) => /R/.test(l.split(':')[1]!))) lines[0] = 'L1: R1';
      const p = parseHall(lines.join('\n'));
      const out = solveHall(p.values!);
      expect(out.size).toBe(bruteMax(p.values!));
      expect(out.size).toBe(p.values!.left.length - out.deficiency);
      expect(out.cover).toHaveLength(out.size);
      // The cover touches every edge.
      for (const u of p.values!.left) for (const v of p.values!.adj[u]!) expect(out.cover.includes(u) || out.cover.includes(v)).toBe(true);
      // The matching uses real edges with no shared vertex.
      const used = Object.values(out.matching);
      expect(new Set(used).size).toBe(used.length);
      for (const [u, v] of Object.entries(out.matching)) expect(p.values!.adj[u]).toContain(v);
      if (out.witness) expect(out.witness.set.length - out.witness.neighbours.length).toBe(out.deficiency);
    }
  });

  it('accepts commas and lower case', () => {
    const p = parseHall('a: x, y\nb: y');
    expect(p.values).toEqual({ left: ['A', 'B'], right: ['X', 'Y'], adj: { A: ['X', 'Y'], B: ['Y'] } });
  });

  it('explains every mistake', () => {
    expect(parseHall('  ').error).toBe('Type one left vertex per line with its neighbours, such as A: X Y.');
    expect(parseHall('A X Y').error).toBe('"A X Y" needs a colon after the left vertex, such as A: X Y.');
    expect(parseHall('1: X').error).toBe('"1" is not a vertex name. Use a letter followed by up to 3 letters or digits.');
    expect(parseHall('A: X$').error).toBe('"X$" is not a vertex name. Use a letter followed by up to 3 letters or digits.');
    expect(parseHall('A: X\nA: Y').error).toBe('A is listed twice on the left.');
    expect(parseHall('A: X X').error).toBe('A lists X twice.');
    expect(parseHall('A: B\nB: X').error).toBe('B is on both sides. A bipartite graph needs different names on the left and the right.');
    expect(parseHall('A:\nB:').error).toBe('There are no edges. List at least one right vertex after a colon.');
    expect(parseHall('A: R1 R2 R3 R4 R5 R6 R7 R8').error).toBe('Use at most 7 right vertices; there are 8.');
    expect(parseHall(Array.from({ length: 8 }, (_, i) => `L${i}: X`).join('\n')).error).toBe('Use at most 7 left vertices.');
  });
});
