import { describe, expect, it } from 'vitest';
import { parseQsize, solveQsize, type QsizeEstimate } from '../src/qsize';

const run = (...a: Parameters<typeof parseQsize>) => {
  const p = parseQsize(...a);
  if (!p.values) throw new Error(p.error);
  return solveQsize(p.values);
};
const get = (es: QsizeEstimate[], k: QsizeEstimate['key']) => es.find((e) => e.key === k)!;

describe('Query size estimation', () => {
  it('orders and customers: every estimate', () => {
    const r = run('10000', '2500', '0', '5000', '1000', '4', '5000', '5000');
    const e = r.estimates;
    expect(get(e, 'eq').size).toBeCloseTo(4, 12);
    expect(get(e, 'le').size).toBeCloseTo(2000, 9);
    expect(get(e, 'and').size).toBeCloseTo(1, 12);
    expect(get(e, 'or').size).toBeCloseTo(2503, 9);
    expect(get(e, 'not').size).toBeCloseTo(9996, 9);
    expect(get(e, 'join').size).toBeCloseTo(10000, 9);
    expect(get(e, 'cross').size).toBe(50000000);
    expect(get(e, 'le').selectivity).toBeCloseTo(0.2, 12);
    expect(r.answer).toBe('r ⋈ s on A ≈ 10000 tuples; σ A = 1000 ≈ 4 and σ A ≤ 1000 ≈ 2000 of the 10000 tuples of r.');
    expect(get(e, 'eq').working).toBe('σ A = 1000 ≈ n_r ÷ V(A, r) = 10000 ÷ 2500 = 4');
    expect(get(e, 'or').working).toBe('σ A = c ∨ B = b ≈ n_r · (1 − (1 − s1)(1 − s2)) = 10000 × (1 − 0.9996 × 0.75) = 2503');
    expect(get(e, 'join').working).toBe('r ⋈ s ≈ n_r · n_s ÷ max(V(A, r), V(A, s)) = 10000 × 5000 ÷ 5000 = 10000 (the other estimate, n_r · n_s ÷ 2500 = 20000, is not lower) (A is a key of s, so each r tuple joins at most one s tuple: at most n_r)');
  });

  it("Silberschatz's takes ⋈ student: 10000 × 5000 ÷ max(2500, 5000) = 10000", () => {
    const r = run('10000', '2500', '1', '99999', '5', '10', '5000', '5000');
    expect(get(r.estimates, 'join').size).toBeCloseTo(10000, 9);
  });

  it('constants below, above and outside the range', () => {
    const below = run('1000', '10', '100', '200', '50', '5', '10', '10');
    expect(get(below.estimates, 'eq').size).toBe(0);
    expect(get(below.estimates, 'le').size).toBe(0);
    expect(get(below.estimates, 'not').size).toBe(1000);
    expect(get(below.estimates, 'eq').working).toBe('σ A = 50: 50 is outside min to max (100 to 200), so no tuple can match: 0');
    const top = run('1000', '10', '100', '200', '200', '5', '10', '10');
    expect(get(top.estimates, 'le').size).toBe(1000);
    expect(get(top.estimates, 'eq').size).toBe(100);
    expect(get(top.estimates, 'le').working).toBe('σ A ≤ 200: c is at or above max(A) = 200, so every tuple: 1000');
    const negative = run('400', '8', '−10', '10', '−5', '2', '20', '4');
    expect(get(negative.estimates, 'le').size).toBeCloseTo(100, 9);
    expect(get(negative.estimates, 'join').size).toBeCloseTo(1000, 9);
  });

  it('random statistics: estimates stay within bounds and obey the set rules', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const nr = 1 + Math.floor(rnd() * 100000);
      const va = 1 + Math.floor(rnd() * nr);
      const vb = 1 + Math.floor(rnd() * nr);
      const ns = 1 + Math.floor(rnd() * 50000);
      const vas = 1 + Math.floor(rnd() * ns);
      const min = Math.floor(rnd() * 100);
      const max = min + 1 + Math.floor(rnd() * 1000);
      const c = min - 50 + Math.floor(rnd() * (max - min + 100));
      const r = run(String(nr), String(va), String(min), String(max), String(c), String(vb), String(ns), String(vas));
      for (const e of r.estimates) {
        expect(e.selectivity).toBeGreaterThanOrEqual(0);
        expect(e.selectivity).toBeLessThanOrEqual(1 + 1e-12);
      }
      const g = (k: QsizeEstimate['key']) => get(r.estimates, k).size;
      // Inclusion–exclusion: |A ∨ B| = |A| + |B| − |A ∧ B| with |B| = n_r ÷ V(B, r).
      expect(g('or')).toBeCloseTo(g('eq') + nr / vb - g('and'), 6);
      expect(g('and')).toBeLessThanOrEqual(Math.min(g('eq'), nr / vb) + 1e-9);
      expect(g('eq') + g('not')).toBeCloseTo(nr, 6);
      expect(g('join')).toBeCloseTo(Math.min((nr * ns) / va, (nr * ns) / vas), 6);
    }
  });

  it('clear mistakes', () => {
    const ok = ['10000', '2500', '0', '5000', '1000', '4', '5000', '5000'] as const;
    const bad = (i: number, v: string) => {
      const a = [...ok] as string[];
      a[i] = v;
      return parseQsize(...(a as [string, string, string, string, string, string, string, string])).error;
    };
    expect(bad(0, '0')).toBe('n_r, the tuples in r, must be a whole number from 1 to 1000000000.');
    expect(bad(1, '2.5')).toBe('V(A, r) must be a whole number of distinct values, at least 1.');
    expect(bad(1, '20000')).toBe('V(A, r) = 20000 is more than the 10000 tuples of r: r cannot hold more distinct values than tuples.');
    expect(bad(2, 'x')).toBe('Type numbers for min(A) and max(A).');
    expect(bad(3, '0')).toBe('min(A) must be below max(A).');
    expect(bad(4, '')).toBe('Type a number for the constant c.');
    expect(bad(5, '0')).toBe('V(B, r) must be a whole number of distinct values, at least 1.');
    expect(bad(5, '10001')).toBe('V(B, r) = 10001 is more than the 10000 tuples of r.');
    expect(bad(6, '-3')).toBe('n_s, the tuples in s, must be a whole number from 1 to 1000000000.');
    expect(bad(7, '0')).toBe('V(A, s) must be a whole number of distinct values, at least 1.');
    expect(bad(7, '6000')).toBe('V(A, s) = 6000 is more than the 5000 tuples of s.');
  });
});
