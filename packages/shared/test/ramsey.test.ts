import { describe, expect, it } from 'vitest';
import { parseRamsey, ramseyGoodmanMin, solveRamsey } from '../src/ramsey';

const run = (...a: Parameters<typeof parseRamsey>) => {
  const p = parseRamsey(...a);
  if (!p.values) throw new Error(p.error);
  return solveRamsey(p.values);
};

describe("Ramsey's theorem for triangles", () => {
  it('a red pentagon with blue diagonals has no one-colour triangle', () => {
    const r = run('5', '1-2, 2-3, 3-4, 4-5, 5-1');
    expect(r.triangles).toEqual([]);
    expect(r.vertices.every((v) => v.red === 2 && v.blue === 2)).toBe(true);
    expect(r.answer).toBe('No one-colour triangle: no three people are all friends or all strangers. This is possible only up to 5 people, because R(3, 3) = 6.');
  });

  it('K6 with two disjoint red triangles has the most, and K3,3 in red has the fewest', () => {
    const two = run('6', '1-2, 2-3, 1-3, 4-5, 5-6, 4-6');
    expect(two.redTriangles).toBe(2);
    expect(two.blueTriangles).toBe(0);
    expect(two.answer).toBe("2 one-colour triangles (2 red, 0 blue): 123, 456. That is the fewest possible for 6 people (Goodman's bound is 2).");
    const k33 = run('6', '1-4, 1-5, 1-6, 2-4, 2-5, 2-6, 3-4, 3-5, 3-6');
    expect(k33.triangles.map((t) => [t.vs.join(''), t.colour])).toEqual([
      ['123', 'blue'],
      ['456', 'blue'],
    ]);
    const all = run('6', '');
    expect(all.blueTriangles).toBe(20);
    expect(all.answer).toBe("20 one-colour triangles (0 red, 20 blue): 123, 124, 125, 126, 134, 135, 136, 145, 146, 156, 234, 235, 236, 245, 246, 256, 345, 346, 356, 456. Every colouring of K6 has at least 2, because R(3, 3) = 6.");
  });

  it("Goodman's minimum is 0, 0, 0, 2, 4, 8 for 3 to 8 people", () => {
    expect([3, 4, 5, 6, 7, 8].map(ramseyGoodmanMin)).toEqual([0, 0, 0, 2, 4, 8]);
  });

  it("Goodman's identity agrees with brute force, and the bound holds, on random colourings", () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 3 + Math.floor(rnd() * 6);
      const pairs: string[] = [];
      for (let a = 1; a <= n; a++) for (let b = a + 1; b <= n; b++) if (rnd() < 0.5) pairs.push(`${b}-${a}`);
      const r = run(String(n), pairs.join(', '));
      expect(r.triangles.length).toBe(r.totalTriangles - r.mixedTriangles);
      expect(r.triangles.length).toBeGreaterThanOrEqual(r.goodmanMin);
      expect(r.redEdges + r.blueEdges).toBe((n * (n - 1)) / 2);
      for (const tri of r.triangles) {
        const [a, b, c] = tri.vs;
        const want = tri.colour === 'red';
        expect([r.isRed(a, b), r.isRed(a, c), r.isRed(b, c)]).toEqual([want, want, want]);
      }
    }
  });

  it('every one of the 2^15 colourings of K6 has a one-colour triangle; some colouring of K5 has none', () => {
    const edges: [number, number][] = [];
    for (let a = 1; a <= 6; a++) for (let b = a + 1; b <= 6; b++) edges.push([a, b]);
    let fewest = 99;
    for (let mask = 0; mask < 1 << edges.length; mask += 1) {
      const red = edges.filter((_, i) => mask & (1 << i));
      fewest = Math.min(fewest, solveRamsey({ n: 6, red }).triangles.length);
    }
    expect(fewest).toBe(2);
  });

  it('clear mistakes', () => {
    expect(parseRamsey('9', '').error).toBe('Use 3 to 8 people (a whole number).');
    expect(parseRamsey('', '').error).toBe('Use 3 to 8 people (a whole number).');
    expect(parseRamsey('5', '1-2, 2/3').error).toBe('"2/3" is not a pair. Write red pairs as 1-2, 2-3.');
    expect(parseRamsey('5', '2-2').error).toBe('"2-2" joins a person to themself.');
    expect(parseRamsey('5', '1-6').error).toBe('The pair 1-6 uses a person who is not there: number them 1 to 5.');
    expect(parseRamsey('5', '1-2, 2-1').error).toBe('The pair 1-2 is listed twice.');
  });
});

describe('Ramsey answers for small groups', () => {
  it('names a colouring without a one-colour triangle', () => {
    expect(run('4', '1-2').answer).toBe('2 one-colour triangles (0 red, 2 blue): 134, 234. With 4 people a colouring without one exists, such as the red path 1-2-3-4 with every other pair blue.');
    expect(run('4', '1-2, 2-3, 3-4').triangles).toEqual([]);
    expect(run('3', '1-2, 2-3').triangles).toEqual([]);
    expect(run('5', '').answer).toContain('such as the red pentagon 1-2-3-4-5-1 with blue diagonals.');
  });
});
