import { describe, expect, it } from 'vitest';
import { MOMENTS_EXAMPLES, parseMoments, solveMoments } from '../src/moments';
import { practiceQuestion } from '../src/labPractice';

const run = (...a: Parameters<typeof parseMoments>) => {
  const p = parseMoments(...a);
  if (!p.values) throw new Error(p.error);
  return solveMoments(p.values);
};
const ex = (i: number) => {
  const e = MOMENTS_EXAMPLES[i]!;
  return run(e.mode, e.text, e.origin);
};

describe('Moments, skewness and kurtosis', () => {
  it('converts the classic moments about 5 (2, 20, 40, 50)', () => {
    const r = ex(0);
    expect(r.mean).toBe(7);
    expect(r.central).toEqual([0, 16, -64, 162]);
    expect(r.beta1).toBe(1);
    expect(r.beta2).toBeCloseTo(0.6328125, 12);
    expect(r.steps[2]).toBe('μ3 = μ′3 − 3μ′2μ′1 + 2μ′1³ = 40 − 120 + 16 = −64.');
    expect(r.answer).toBe('Mean 7, variance μ2 = 16, μ3 = −64, μ4 = 162; β1 = 1, β2 = 0.6328. The distribution is negatively skewed and platykurtic.');
    expect(r.pearson).toBeNull();
  });

  it('works raw data through the d = x − A table', () => {
    const r = ex(1);
    expect(r.table.map((t) => t.d)).toEqual([-5, -4, 0, 1, 3]);
    expect(r.sums).toEqual([5, -5, 51, -161, 963]);
    expect(r.central[1]).toBeCloseTo(9.2, 12);
    expect(r.central[2]).toBeCloseTo(-3.6, 12);
    expect(r.central[3]).toBeCloseTo(122, 12);
    expect(r.median).toBe(7);
    expect(r.pearson).toBeCloseTo((3 * (6 - 7)) / Math.sqrt(9.2), 12);
    expect(r.steps[0]).toBe('Take A = 7 and d = x − A. With N = 5: μ′1 = Σfd/N = −5/5 = −1, μ′2 = 10.2, μ′3 = −32.2, μ′4 = 192.6.');
    expect(r.steps[1]).toBe('Mean = A + μ′1 = 7 − 1 = 6.');
  });

  it('frequency tables, class intervals and the skew of a long tail', () => {
    const f = ex(2);
    expect(f.n).toBe(20);
    expect(f.median).toBe(2.5);
    expect(f.mean).toBeCloseTo(2.65, 12);
    expect(f.pearson!).toBeGreaterThan(0);
    expect(f.gamma1).toBeGreaterThan(0);
    const g = ex(3);
    expect(g.mean).toBe(25);
    expect(g.central[2]).toBeCloseTo(0, 9);
    expect(g.median).toBe(25);
    expect(g.skew).toBe('symmetric (no skew)');
    expect(g.steps.find((s) => s.startsWith('Median class'))).toBe('Median class 20–30: median = L + (N/2 − cf)/f × h = 20 + (25 − 15)/20 × 10 = 25.');
    expect(g.kurt).toBe('platykurtic (β2 < 3: flatter than normal)');
    const t = ex(4);
    expect(t.A).toBe(4);
    expect(t.gamma1).toBeGreaterThan(0);
    expect(t.skew).toBe('positively skewed (longer right tail)');
    expect(t.kurt.startsWith('leptokurtic')).toBe(true);
  });

  it('central moments do not depend on A, and β1, β2 do not depend on units, on 200 random data sets', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const k = 3 + Math.floor(rnd() * 25);
      const xs = Array.from({ length: k }, () => Math.round(rnd() * 40 - 10));
      if (new Set(xs).size < 2) continue;
      const n = xs.length;
      const mean = xs.reduce((s, v) => s + v, 0) / n;
      const mu = (r: number) => xs.reduce((s, v) => s + (v - mean) ** r, 0) / n;
      const A = Math.round(rnd() * 30 - 5);
      const r = run('data', xs.join(' '), String(A));
      expect(r.mean).toBeCloseTo(mean, 9);
      for (const p of [2, 3, 4] as const) expect(r.central[p - 1]).toBeCloseTo(mu(p), 6);
      const scaled = run('data', xs.map((v) => 3 * v + 7).join(' '), '');
      expect(scaled.beta1).toBeCloseTo(r.beta1, 9);
      expect(scaled.beta2).toBeCloseTo(r.beta2, 9);
      expect(r.beta2).toBeGreaterThanOrEqual(r.beta1 + 1 - 1e-9);
      const sorted = [...xs].sort((a, b) => a - b);
      const med = n % 2 ? sorted[(n - 1) / 2]! : (sorted[n / 2 - 1]! + sorted[n / 2]!) / 2;
      expect(r.median).toBe(med);
    }
  });

  it('practice questions only use moments a real distribution can have', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const q = practiceQuestion('moments', seed);
      const m = /about x = (\d+) are (−?\d+), (\d+), (−?\d+) and (\d+)\./.exec(q.prompt[0]!)!;
      const [A, ...g] = m.slice(1).map((t) => Number(t.replace('−', '-')));
      const r = solveMoments({ mode: 'moments', rows: [], grouped: false, origin: A!, given: g });
      expect(r.central[1]).toBeGreaterThan(0);
      expect(r.central[3]).toBeGreaterThan(0);
      expect(r.beta2).toBeGreaterThanOrEqual(r.beta1 + 1 - 1e-9);
      expect(Math.abs(q.value! - (q.ask === 'Mean' ? r.mean : q.ask === 'μ2' ? r.central[1] : q.ask === 'μ3' ? r.central[2] : q.ask === 'μ4' ? r.central[3] : r.beta2))).toBeLessThan(1e-9);
    }
  });

  it('clear mistakes', () => {
    expect(parseMoments('data', '', '').error).toBe('Type the data: numbers, or one "value: frequency" line each.');
    expect(parseMoments('data', '1 2 x', '').error).toBe('"x" is not a number.');
    expect(parseMoments('data', '4 4 4', '').error).toBe('All the values are equal, so the spread is 0 and skewness and kurtosis are not defined.');
    expect(parseMoments('data', '1: 0\n2: 0', '').error).toBe('The frequencies add up to 0: there are no data.');
    expect(parseMoments('data', '1: -2\n2: 3', '').error).toBe('The frequency on line 1 must be a number of at least 0.');
    expect(parseMoments('data', '1 2\n3: 4', '').error).toBe('Line 1 needs a value or class, a colon and a frequency, such as 3: 8 or 10-20: 5.');
    expect(parseMoments('data', 'a: 2\n3: 4', '').error).toBe('"a" on line 1 is not a number or a class such as 10-20.');
    expect(parseMoments('data', '10-0: 2\n3: 4', '').error).toBe('The class on line 1 must go from a smaller to a bigger number.');
    expect(parseMoments('data', '0-10: 2\n15: 4', '').error).toBe('Use either single values or classes such as 10-20, not both.');
    expect(parseMoments('data', '0-10: 2\n5-15: 4', '').error).toBe('The classes overlap.');
    expect(parseMoments('data', '1: 2\n1: 4\n2: 1', '').error).toBe('A value appears on two lines; add its frequencies together.');
    expect(parseMoments('data', '1 2 3', 'q').error).toBe('The origin A must be a number, or leave it empty.');
    expect(parseMoments('moments', '2, 20, 40, 50', '').error).toBe('Type the point A the moments are taken about.');
    expect(parseMoments('moments', '2, 20, 40', '5').error).toBe('Type the four moments μ′1, μ′2, μ′3, μ′4 about A, such as 2, 20, 40, 50.');
    expect(parseMoments('moments', '5, 20, 40, 50', '5').error).toBe('μ′2 must be bigger than μ′1², or the variance would not be positive.');
  });
});
