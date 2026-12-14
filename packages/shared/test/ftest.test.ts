import { describe, expect, it } from 'vitest';
import { fUpper } from '../src/anova';
import { fPdf, parseFTest, solveFTest, type FTestAlpha, type FTestMode, type FTestTail } from '../src/ftest';

const blank = { data1: '', data2: '', n1: '', s1: '', n2: '', s2: '' };
const run = (mode: FTestMode, f: Partial<typeof blank>, tail: FTestTail = 'two', alpha: FTestAlpha = 0.05) => {
  const p = parseFTest(mode, { ...blank, ...f }, tail, alpha);
  if (!p.values) throw new Error(p.error);
  return solveFTest(p.values);
};

describe('F-test for two variances', () => {
  it('textbook one-tailed: variances 20 (n = 9) and 13 (n = 8)', () => {
    const r = run('summary', { n1: '9', s1: String(Math.sqrt(20)), n2: '8', s2: String(Math.sqrt(13)) }, 'greater');
    expect(r.f).toBeCloseTo(1.5385, 4);
    expect([r.d1, r.d2]).toEqual([8, 7]);
    expect(r.crit).toBeCloseTo(3.726, 2);
    expect(r.reject).toBe(false);
  });

  it('raw data, two-tailed: the larger variance goes on top', () => {
    const r = run('data', { data1: '25 28 26 30 27', data2: '20, 35, 28, 22, 30' });
    expect(r.input.v1).toBeCloseTo(3.7, 12);
    expect(r.input.v2).toBeCloseTo(37, 12);
    expect(r.swapped).toBe(true);
    expect(r.f).toBeCloseTo(10, 12);
    expect(r.crit).toBeCloseTo(9.605, 3);
    expect(r.reject).toBe(true);
    expect(r.p).toBeCloseTo(2 * fUpper(10, 4, 4), 12);
    expect(r.lines[1]!.text).toBe('Sample 1: n = 5, mean = 27.2, s² = Σ(x − x̄)² ÷ (n − 1) = 3.7. Sample 2: n = 5, mean = 27, s² = Σ(x − x̄)² ÷ (n − 1) = 37');
    expect(r.lines[2]!.text).toBe('F = s2² ÷ s1² = 37 ÷ 3.7 = 10 (larger variance on top), with (4, 4) degrees of freedom');
    expect(r.answer).toBe(`F = 10 with (4, 4) df, p = ${r.p.toFixed(4)}: reject H0 at α = 0.05, the variances differ.`);
  });

  it('the F density integrates to the upper tail, and a two-tailed test rejects exactly when the interval misses 1', () => {
    for (const [d1, d2] of [[4, 4], [8, 7], [3, 20], [12, 15]] as const) {
      // Simpson's rule from 0.5 to 60 against fUpper.
      const a = 0.5;
      const b = 60;
      const m = 6000;
      const h = (b - a) / m;
      let sum = fPdf(a, d1, d2) + fPdf(b, d1, d2);
      for (let i = 1; i < m; i++) sum += (i % 2 ? 4 : 2) * fPdf(a + i * h, d1, d2);
      expect((sum * h) / 3).toBeCloseTo(fUpper(a, d1, d2) - fUpper(b, d1, d2), 5);
    }
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n1 = 3 + Math.floor(rnd() * 30);
      const n2 = 3 + Math.floor(rnd() * 30);
      const s1 = 0.5 + rnd() * 5;
      const s2 = 0.5 + rnd() * 5;
      const r = run('summary', { n1: String(n1), s1: String(s1), n2: String(n2), s2: String(s2) }, 'two', 0.05);
      if (Math.abs(r.f - r.crit) < 1e-6) continue;
      expect(r.reject).toBe(r.ciLow > 1 || r.ciHigh < 1);
      expect(r.reject).toBe(r.f > r.crit);
      expect(r.f).toBeGreaterThanOrEqual(1);
    }
  });

  it('one-tailed with the smaller variance on top does not reject', () => {
    const r = run('summary', { n1: '10', s1: '2', n2: '10', s2: '4' }, 'greater', 0.1);
    expect(r.f).toBeCloseTo(0.25, 12);
    expect(r.p).toBeGreaterThan(0.5);
    expect(r.reject).toBe(false);
  });

  it('clear mistakes', () => {
    const e = (mode: FTestMode, f: Partial<typeof blank>) => parseFTest(mode, { ...blank, ...f }, 'two', 0.05).error;
    expect(e('data', { data1: '5', data2: '1 2' })).toBe('Sample 1 needs at least 2 values.');
    expect(e('data', { data1: '5 6', data2: '1 x' })).toBe('"x" in sample 2 is not a number.');
    expect(e('data', { data1: '5 5 5', data2: '1 2' })).toBe('A sample whose values are all the same has no spread, so the F ratio cannot be formed.');
    expect(e('summary', { n1: '1', s1: '2', n2: '5', s2: '3' })).toBe('n1 must be a whole number, at least 2.');
    expect(e('summary', { n1: '4', s1: '0', n2: '5', s2: '3' })).toBe('The standard deviation s1 must be above 0.');
    expect(e('summary', { n1: '4', s1: '2', n2: '5.5', s2: '3' })).toBe('n2 must be a whole number, at least 2.');
    expect(e('summary', { n1: '4', s1: '2', n2: '5', s2: '' })).toBe('The standard deviation s2 must be above 0.');
    expect(e('data', { data1: Array.from({ length: 61 }, (_, i) => i).join(' '), data2: '1 2' })).toBe('Use at most 60 values in sample 1.');
  });
});
