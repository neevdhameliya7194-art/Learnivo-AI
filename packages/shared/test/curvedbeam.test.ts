import { describe, expect, it } from 'vitest';
import { hookStress, HOOK_EXAMPLES, parseHook, solveHook, type HookShape } from '../src/curvedbeam';

const run = (...a: Parameters<typeof parseHook>) => {
  const p = parseHook(...a);
  if (!p.values) throw new Error(p.error);
  return solveHook(p.values);
};

describe('Curved beams (Winkler–Bach)', () => {
  it('a rectangular hook with depth twice the inner radius: known stress ratios', () => {
    // b × h with ri = h/2, ro = 3h/2: rn = h/ln 3, so σi/(P/A) = 10.14 and σo/(P/A) = −3.38.
    const r = run('rectangle', '40', '80', '20', '', '20');
    expect(r.rn).toBeCloseTo(80 / Math.log(3), 9);
    expect(r.inner / r.direct).toBeCloseTo(10.14, 1);
    expect(r.outer / r.direct).toBeCloseTo(-3.38, 1);
  });

  it('a trapezium with equal sides is the rectangle', () => {
    const [a, b] = [run('rectangle', '50', '90', '30', '', '10'), run('trapezium', '50', '90', '30', '30', '10')];
    expect(b.rn).toBeCloseTo(a.rn, 9);
    expect(b.inner).toBeCloseTo(a.inner, 9);
  });

  it('agrees with thin slices: neutral axis, area, force and moment balance', () => {
    const cases: [HookShape, number, number, number, number][] = [['rectangle', 40, 80, 20, 20], ['trapezium', 50, 90, 60, 20], ['trapezium', 30, 60, 15, 45], ['circle', 30, 40, 40, 40], ['circle', 200, 50, 50, 50]];
    for (const [shape, ri, h, bi, bo] of cases) {
      const r = run(shape, String(ri), String(h), String(bi), String(bo), '25');
      const N = 100000;
      let [area, overR, first, force, moment] = [0, 0, 0, 0, 0];
      for (let i = 0; i < N; i++) {
        const s = (i + 0.5) / N;
        const rad = ri + s * h;
        const width = shape === 'circle' ? 2 * Math.sqrt((h / 2) ** 2 - (s * h - h / 2) ** 2) : bi + (bo - bi) * s;
        const dA = (width * h) / N;
        const sig = hookStress(r, rad);
        area += dA;
        overR += dA / rad;
        first += dA * rad;
        force += sig * dA;
        moment += sig * dA * (r.R - rad);
      }
      expect(r.area / area).toBeCloseTo(1, 4);
      expect(r.R / (first / area)).toBeCloseTo(1, 5);
      expect(r.rn / (area / overR)).toBeCloseTo(1, 5);
      expect(force / 25000).toBeCloseTo(1, 3);
      expect(moment / (r.moment * 1e6)).toBeCloseTo(1, 3);
      expect(r.e).toBeGreaterThan(0);
      // With the load through the centre of curvature the centroid carries no stress.
      expect(hookStress(r, r.R)).toBeCloseTo(0, 6);
      expect(r.inner).toBeGreaterThan(r.innerStraight);
    }
  });

  it('a gentle bend comes close to the straight-beam formula', () => {
    const e = HOOK_EXAMPLES[3]!;
    const r = run(e.shape, e.ri, e.h, e.bi, e.bo, e.load);
    expect(r.inner / r.innerStraight).toBeLessThan(1.07);
    expect(hookStress(r, r.rn)).toBeCloseTo(r.direct, 9);
  });

  it('clear mistakes', () => {
    const bad = (...a: Parameters<typeof parseHook>) => parseHook(...a).error;
    expect(bad('rectangle', '0', '80', '20', '', '20')).toBe('The inner radius is a number from 5 to 2000 mm.');
    expect(bad('rectangle', '40', '1', '20', '', '20')).toBe('The depth is a number from 5 to 500 mm.');
    expect(bad('circle', '40', 'x', '', '', '20')).toBe('The diameter is a number from 5 to 500 mm.');
    expect(bad('rectangle', '40', '80', '', '', '20')).toBe('The width is a number from 5 to 500 mm.');
    expect(bad('trapezium', '40', '80', '', '9', '20')).toBe('The inner width is a number from 5 to 500 mm.');
    expect(bad('trapezium', '40', '80', '20', '', '20')).toBe('The outer width is a number from 5 to 500 mm.');
    expect(bad('rectangle', '900', '40', '20', '', '20')).toBe('The inner radius is more than 20 times the depth. Treat that as a straight beam.');
    expect(bad('circle', '40', '40', '', '', '0')).toBe('The load is a number from 0.1 to 5000 kN.');
  });
});
