import { describe, expect, it } from 'vitest';
import { MC_CURVES, mcNeeded, parseMc, showMc, solveMc } from '../src/mcint';

describe('Monte Carlo integration', () => {
  it('exact areas against Simpson’s rule, and the box covers the curve', () => {
    for (const c of MC_CURVES) {
      const n = 20000;
      let inBox = true;
      const h = (c.b - c.a) / n;
      let s = c.f(c.a) + c.f(c.b);
      for (let i = 1; i < n; i++) {
        const v = c.f(c.a + i * h);
        if (!(v >= 0 && v <= c.top + 1e-12)) inBox = false;
        s += v * (i % 2 ? 4 : 2);
      }
      expect(inBox).toBe(true);
      expect((s * h) / 3).toBeCloseTo(c.exact, 5);
    }
  });

  it('a small run recomputed from its points', () => {
    const r = solveMc({ curve: 'square', n: 50, seed: 12 });
    // First number of the generator: 12 × 16807 / (2³¹ − 1)
    expect(r.points[0]!.x).toBeCloseTo((3 * 201684) / 2147483647, 12);
    const hits = r.points.filter((p) => p.y <= p.x * p.x).length;
    expect(r.hits).toBe(hits);
    expect(r.hit.value).toBeCloseTo((27 * hits) / 50, 9);
    const p = hits / 50;
    expect(r.hit.se).toBeCloseTo(27 * Math.sqrt((p * (1 - p)) / 49), 9);
    const fs = r.points.map((q) => q.x * q.x);
    const m = fs.reduce((a, b) => a + b, 0) / 50;
    const sd = Math.sqrt(fs.reduce((a, b) => a + (b - m) ** 2, 0) / 49);
    expect(r.mean.value).toBeCloseTo(3 * m, 9);
    expect(r.mean.se).toBeCloseTo((3 * sd) / Math.sqrt(50), 9);
    expect(r.at.at(0)).toBe(10);
    expect(r.at.at(-1)).toBe(50);
    expect(r.runHit).toHaveLength(r.at.length);
  });

  it('over 400 seeds: right on average, about 95 % covered, spread as the standard error says', () => {
    for (const c of MC_CURVES) {
      const runs = Array.from({ length: 400 }, (_, i) => solveMc({ curve: c.id, n: 400, seed: 7919 * (i + 1) + 1 }));
      for (const m of ['hit', 'mean'] as const) {
        const v = runs.map((r) => r[m].value);
        const avg = v.reduce((a, b) => a + b, 0) / v.length;
        const spread = Math.sqrt(v.reduce((a, b) => a + (b - avg) ** 2, 0) / (v.length - 1));
        const se = runs.reduce((a, r) => a + r[m].se, 0) / runs.length;
        expect(Math.abs(avg - c.exact)).toBeLessThan((4 * se) / 20);
        expect(spread / se).toBeGreaterThan(0.85);
        expect(spread / se).toBeLessThan(1.15);
        const covered = runs.filter((r) => r[m].covers).length / runs.length;
        expect(covered).toBeGreaterThan(0.91);
        expect(covered).toBeLessThan(0.985);
      }
      // With the same points the mean value method always has the smaller error on average.
      expect(runs.reduce((a, r) => a + r.mean.se, 0)).toBeLessThan(runs.reduce((a, r) => a + r.hit.se, 0));
    }
  });

  it('points needed, numbers and mistakes', () => {
    // (1.96 × 2 / 0.1)² = 1536.64
    expect(mcNeeded(2, 0.1)).toBe(1537);
    expect(showMc(-0.123456)).toBe('−0.1235');
    expect(parseMc({ curve: 'sine', n: '9', seed: '1' }).error).toBe('The number of points must be 10 to 5000.');
    expect(parseMc({ curve: 'sine', n: '100', seed: '0' }).error).toBe('The seed must be a whole number from 1 to 999999999.');
    expect(parseMc({ curve: 'sine', n: '100', seed: '3' }).values).toEqual({ curve: 'sine', n: 100, seed: 3 });
  });
});
