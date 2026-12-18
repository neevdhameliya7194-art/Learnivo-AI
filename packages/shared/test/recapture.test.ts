import { describe, expect, it } from 'vitest';
import { fmtRecap, parseRecap, solveRecap } from '../src/recapture';

const run = (...a: Parameters<typeof parseRecap>) => {
  const p = parseRecap(...a);
  if (!p.values) throw new Error(p.error);
  return solveRecap(p.values);
};

describe('capture–recapture defect estimate', () => {
  it('counts the overlap from the IDs and gives the textbook estimate', () => {
    // 10 and 8 found, 5 common: N ≈ 80/5 = 16, found 13, 3 remaining
    const r = run('D1 D2 D3 D4 D5 D6 D7 D8 D9 D10', 'D2 D4 D6 D8 D10 D11 D12 D13');
    expect([r.nA, r.nB, r.c, r.found]).toEqual([10, 8, 5, 13]);
    expect(r.both).toEqual(['D2', 'D4', 'D6', 'D8', 'D10']);
    expect(r.onlyB).toEqual(['D11', 'D12', 'D13']);
    expect(r.lincoln).toBe(16);
    expect(r.chapman).toBeCloseTo((11 * 9) / 6 - 1, 12);
    expect(r.remaining).toBe(3);
    expect(r.answer).toBe('A found 10, B found 8, 5 in common. Estimated defects N ≈ 10·8/5 = 16 (Chapman 15.5). 13 found so far, about 3 still hidden; the inspection found 81.25% of them.');
  });

  it('is the formula a·b/c for any lists (checked against counting with sets)', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 50; t++) {
      const pool = Array.from({ length: 30 }, (_, i) => `D${i + 1}`);
      const a = pool.filter(() => rnd() < 0.5);
      const b = pool.filter(() => rnd() < 0.4);
      if (!a.length || !b.length) continue;
      const r = solveRecap({ a, b });
      const c = a.filter((x) => b.includes(x)).length;
      expect(r.c).toBe(c);
      expect(r.found).toBe(new Set([...a, ...b]).size);
      expect(r.onlyA.length + r.onlyB.length + r.both.length).toBe(r.found);
      if (c > 0) {
        expect(r.lincoln).toBeCloseTo((a.length * b.length) / c, 12);
        // the estimate is never below what was actually found
        expect(r.estimate).toBeGreaterThanOrEqual(r.found - 1e-9);
      }
      expect(r.chapman).toBeLessThanOrEqual((r.lincoln ?? Infinity) + 1e-9);
    }
  });

  it('falls back to Chapman when the inspectors share nothing', () => {
    const r = run('D1 D2 D3', 'D4 D5');
    expect(r.lincoln).toBeNull();
    expect(r.chapman).toBe(11);
    expect(r.remaining).toBe(6);
    expect(r.answer).toBe('A found 3, B found 2, none in common, so Lincoln–Petersen a·b/c cannot be used. Chapman estimates 11 defects in all, about 6 still hidden after 5 found; with no overlap the estimate is very uncertain: inspect again.');
  });

  it('when both find the same defects, none are estimated to remain', () => {
    const r = run('d1, d2; d3', 'D3 D1 D2');
    expect(r.lincoln).toBe(3);
    expect(r.remaining).toBe(0);
    expect(r.effAll).toBe(1);
    expect(fmtRecap(-2)).toBe('−2');
  });

  it('explains every mistake', () => {
    const e = (...a: Parameters<typeof parseRecap>) => parseRecap(...a).error;
    expect(e('', 'D1')).toBe('List the defects inspector A found, by ID, such as D1 D4 D7.');
    expect(e('D1', ' ')).toBe('List the defects inspector B found, by ID, such as D1 D4 D7.');
    expect(e(Array.from({ length: 61 }, (_, i) => `D${i}`).join(' '), 'D1')).toBe('Inspector A can list at most 60 defects.');
    expect(e('D1 D#2', 'D1')).toBe('"D#2" is not a defect ID; use letters, digits, - or _ (up to 12).');
    expect(e('D1', 'D2 d2')).toBe('Inspector B lists d2 twice.');
  });
});
