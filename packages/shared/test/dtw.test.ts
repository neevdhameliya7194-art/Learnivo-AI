import { describe, expect, it } from 'vitest';
import { DTW_EXAMPLES, fmtDtw, parseDtw, solveDtw } from '../src/dtw';

const base = DTW_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseDtw({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveDtw(p.values);
};

/** Cheapest path by trying every one. */
function every(a: number[], b: number[], w: number, i = 0, j = 0): number {
  if (i >= a.length || j >= b.length || Math.abs(i - j) > w) return Infinity;
  const c = Math.abs(a[i]! - b[j]!);
  if (i === a.length - 1 && j === b.length - 1) return c;
  return c + Math.min(every(a, b, w, i + 1, j), every(a, b, w, i, j + 1), every(a, b, w, i + 1, j + 1));
}

describe('Dynamic time warping', () => {
  it('the same shape shifted by one costs nothing', () => {
    const r = run({});
    expect(r.answer).toBe('DTW distance = 0. Point by point they differ by 8.');
    expect(r.path.map((p) => [p.i, p.j])).toEqual([[0, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 6]]);
  });

  it('a small table worked by hand', () => {
    const r = run({ a: '1 2 4', b: '1 3 4' });
    expect(r.table).toEqual([[0, 2, 5], [1, 1, 3], [4, 2, 1]]);
    expect(r.distance).toBe(1);
  });

  it('different lengths, and a window that blocks the match', () => {
    expect(run({ ...DTW_EXAMPLES[1]! }).answer).toBe('DTW distance = 0. The lengths differ, so point by point cannot be used.');
    const tight = DTW_EXAMPLES[2]!;
    expect(run({ ...tight }).distance).toBe(8);
    expect(run({ ...tight, window: '' }).distance).toBe(0);
    expect(run({ ...tight }).table[0]![2]).toBeNull();
    expect(run({ window: '0' }).distance).toBe(run({ window: '0' }).direct);
  });

  it('against every possible path, and the path adds up', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let t = 0; t < 150; t++) {
      const a = Array.from({ length: 2 + Math.floor(rnd() * 5) }, () => Math.floor(rnd() * 10) - 3);
      const b = Array.from({ length: 2 + Math.floor(rnd() * 5) }, () => Math.floor(rnd() * 10) - 3);
      const window = rnd() < 0.4 ? Math.abs(a.length - b.length) + Math.floor(rnd() * 2) : null;
      const r = solveDtw({ a, b, window });
      expect(r.distance).toBe(every(a, b, window ?? 99));
      expect(r.path.reduce((s, p) => s + p.cost, 0)).toBe(r.distance);
      for (let i = 1; i < r.path.length; i++) {
        const [di, dj] = [r.path[i]!.i - r.path[i - 1]!.i, r.path[i]!.j - r.path[i - 1]!.j];
        expect([[1, 1], [1, 0], [0, 1]]).toContainEqual([di, dj]);
      }
      expect(solveDtw({ a: b, b: a, window }).distance).toBe(r.distance);
      if (r.direct !== null) expect(r.distance).toBeLessThanOrEqual(r.direct);
    }
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseDtw({ ...base, ...t }).error;
    expect(bad({ a: '1 x' })).toBe('“x” in the first series is not a number from −1000 to 1000.');
    expect(bad({ b: '1 2000' })).toBe('“2000” in the second series is not a number from −1000 to 1000.');
    expect(bad({ b: '1' })).toBe('The second series needs 2 to 10 numbers.');
    expect(bad({ window: '1.5' })).toBe('The window is a whole number from 0 to 9. Leave it empty for no limit.');
    expect(bad({ a: '1 2 3 4', b: '1 2', window: '1' })).toBe('The lengths differ by 2, so the window must be at least 2.');
    expect(parseDtw({ ...base, a: '−1 2' }).values!.a).toEqual([-1, 2]);
    expect(fmtDtw(-1.5)).toBe('−1.5');
  });
});
