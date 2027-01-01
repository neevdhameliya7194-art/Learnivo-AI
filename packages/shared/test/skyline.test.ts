import { describe, expect, it } from 'vitest';
import { parseSkyline, SKY_EXAMPLES, skyDominates, solveSkyline, type SkyWish } from '../src/skyline';

const run = (...a: Parameters<typeof parseSkyline>) => {
  const p = parseSkyline(...a);
  if (!p.values) throw new Error(p.error);
  return solveSkyline(p.values);
};

describe('Skyline query', () => {
  it('finds the hotels nobody beats', () => {
    const e = SKY_EXAMPLES[0]!;
    const r = run(e.rows, e.wantX, e.wantY);
    expect(r.answer).toBe('Skyline: A, B, D, F. 4 of 7 rows are not beaten by any other, found with 12 comparisons.');
    expect(r.dominators).toEqual({ C: ['B'], E: ['A'], G: ['D'] });
    expect(r.steps[2]!.note).toBe('C is dropped: B is at least as good in both columns and better in one (2 comparisons).');
  });

  it('a later row can empty the window', () => {
    const e = SKY_EXAMPLES[2]!;
    const r = run(e.rows, e.wantX, e.wantY);
    expect(r.steps[3]).toMatchObject({ removed: ['C'], window: ['D'] });
    expect(r.answer).toBe('Skyline: D. 1 of 4 rows is not beaten by any other, found with 3 comparisons.');
  });

  it('keeps equal rows, because neither beats the other', () => {
    expect(run('A 1 1\nB 1 1', 'low', 'low').skyline).toEqual(['A', 'B']);
    expect(run('A 1 1\nB 1 2', 'low', 'low').skyline).toEqual(['A']);
  });

  it('matches a check of every pair on random tables', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 11);
      const rows = Array.from({ length: n }, (_, i) => ({ name: `R${i}`, x: Math.floor(rnd() * 9), y: Math.floor(rnd() * 9) }));
      const [wx, wy] = [rnd() < 0.5 ? 'low' : 'high', rnd() < 0.5 ? 'low' : 'high'] as [SkyWish, SkyWish];
      const r = run(rows.map((q) => `${q.name} ${q.x} ${q.y}`).join('\n'), wx, wy);
      const better = (p: number, q: number, w: SkyWish) => (w === 'low' ? p < q : p > q);
      const plain = rows.filter((q) => !rows.some((p) => !better(q.x, p.x, wx) && !better(q.y, p.y, wy) && (better(p.x, q.x, wx) || better(p.y, q.y, wy))));
      expect(r.skyline).toEqual(plain.map((q) => q.name));
      expect(r.comparisons).toBeLessThanOrEqual((n * (n - 1)) / 2);
      for (const [name, by] of Object.entries(r.dominators)) {
        expect(by.length).toBeGreaterThan(0);
        for (const b of by) expect(skyDominates(rows.find((q) => q.name === b)!, rows.find((q) => q.name === name)!, wx, wy)).toBe(true);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseSkyline('A 1 2', 'low', 'low').error).toBe('Give at least 2 rows, one on each line: a name and two numbers, such as A 50 8.');
    expect(parseSkyline('A 1 2\nB x 3', 'low', 'low').error).toBe('"B x 3" is not a row. Write a name of up to 4 letters or digits and two numbers, such as A 50 8.');
    expect(parseSkyline('A 1 2\nA 2 3', 'low', 'low').error).toBe('The name A is used twice.');
    expect(parseSkyline('A 1 2\nB 9999999 3', 'low', 'low').error).toBe('Use numbers up to 1000000.');
    expect(parseSkyline(Array.from({ length: 13 }, (_, i) => `R${i} 1 2`).join('\n'), 'low', 'low').error).toBe('Use at most 12 rows.');
  });
});
