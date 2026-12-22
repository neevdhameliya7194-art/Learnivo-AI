import { describe, expect, it } from 'vitest';
import { parseBdd, solveBdd, walkBdd } from '../src/bdd';
import { parseBoolExpr } from '../src/digital';

const run = (text: string, order = '') => {
  const p = parseBdd(text, order);
  if (!p.values) throw new Error(p.error);
  return solveBdd(p.values);
};

describe('Binary decision diagrams', () => {
  it('textbook sizes: majority, parity and the order-sensitive sum of products', () => {
    expect(run('AB + BC + CA').nodes).toEqual([
      { id: 2, level: 0, low: 3, high: 4 },
      { id: 3, level: 1, low: 0, high: 5 },
      { id: 4, level: 1, low: 5, high: 1 },
      { id: 5, level: 2, low: 0, high: 1 },
    ]);
    // Parity of n variables needs 2n − 1 nodes in any order.
    const parity = run('A^B^C^D');
    expect(parity.nodes).toHaveLength(7);
    expect(parity.worst.size).toBe(7);
    // x1x2 + x3x4 + x5x6: 2n nodes in the good order, 2^(n+1) − 2 in the bad one.
    expect(run('AB + CD + EF').nodes).toHaveLength(6);
    const bad = run('AB + CD + EF', 'A C E B D F');
    expect(bad.nodes).toHaveLength(14);
    expect(bad.best.size).toBe(6);
    expect(bad.answer).toBe('Tested in the order A, C, E, B, D, F, the function needs 14 decision nodes.');
  });

  it('is canonical: equivalent expressions give the same diagram', () => {
    const pairs = [
      ["(A + B)' + C", "A'B' + C"],
      ["AB + A'C + BC", "AB + A'C + BCA + 0"],
      ['A^B', "AB' + A'B"],
    ] as const;
    for (const [x, y] of pairs) expect(run(x).nodes).toEqual(run(y).nodes);
  });

  it('constants and variables that do not matter', () => {
    const one = run("A + A'");
    expect(one.nodes).toEqual([]);
    expect(one.answer).toBe('The output is always 1, so the diagram is just the 1 box.');
    expect(run("AA' + B0").root).toBe(0);
    const r = run("AB + AB'");
    expect(r.nodes).toEqual([{ id: 2, level: 0, low: 0, high: 1 }]);
    expect(r.lines[3]).toBe('The output does not depend on B, so it is never tested.');
  });

  it('random expressions: right for every row, reduced, and as small as the count of sub-functions says', () => {
    let seed = 23;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let t = 0; t < 120; t++) {
      const letters = 'ABCDEF'.slice(0, 2 + rnd(4)).split('');
      const term = () => letters.filter(() => rnd(2)).map((x) => x + (rnd(2) ? "'" : '')).join('') || letters[0]!;
      const text = `${term()} + ${term()} ^ ${term()} + ${letters.join('')}`;
      const order = [...letters].sort(() => rnd(3) - 1);
      const r = run(text, order.join(' '));
      const fn = parseBoolExpr(text, 6).fn!;
      for (let row = 0; row < 1 << letters.length; row++) {
        const bits = order.map((v) => (row >> (letters.length - 1 - letters.indexOf(v))) & 1).join('');
        expect(walkBdd(r, bits).value).toBe(fn.ones.includes(row) ? 1 : 0);
      }
      const seen = new Set(r.nodes.map((x) => `${x.level},${x.low},${x.high}`));
      expect(seen.size).toBe(r.nodes.length);
      for (const x of r.nodes) {
        expect(x.low).not.toBe(x.high);
        for (const k of [x.low, x.high]) if (k > 1) expect(r.nodes[k - 2]!.level).toBeGreaterThan(x.level);
      }
      expect(r.best.size).toBeLessThanOrEqual(r.nodes.length);
      expect(r.worst.size).toBeGreaterThanOrEqual(r.nodes.length);
      expect(run(text, r.best.order.join('')).nodes).toHaveLength(r.best.size);
      expect(run(text, r.worst.order.join('')).nodes).toHaveLength(r.worst.size);
    }
  });

  it('clear mistakes', () => {
    const e = (t: string, o = '') => parseBdd(t, o).error;
    expect(e('')).toBe("Write an expression such as A'B + AC.");
    expect(e('A+B+C+D+E+F+G')).toBe('Use at most 6 different variables (found A, B, C, D, E, F, G).');
    expect(e('(A + B')).toBe('A closing bracket ")" is missing.');
    expect(e('AB + C', 'A B')).toBe('The order leaves out C.');
    expect(e('AB', 'A B X')).toBe('"X" is in the order but not in the expression.');
    expect(e('AB', 'A B A')).toBe('Write each variable once in the order.');
  });
});
