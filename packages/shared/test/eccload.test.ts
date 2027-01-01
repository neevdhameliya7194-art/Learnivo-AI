import { describe, expect, it } from 'vitest';
import { parseEccLoad, solveEccLoad } from '../src/eccload';

const base = { p: '600', b: '3', d: '2', ex: '300', ey: '0' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseEccLoad({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveEccLoad(p.values);
};

describe('eccentric load on a rectangular section', () => {
  it('by hand: inside, on the edge of and outside the middle third', () => {
    const r = run();
    // 600/6 = 100 kPa; 6 × 0.3/3 = 0.6
    expect([r.mean, r.kx]).toEqual([100, 0.6]);
    expect(r.max).toBeCloseTo(160, 9);
    expect(r.min).toBeCloseTo(40, 9);
    expect(r.answer).toBe('The whole section is compressed: from 40 to 160 kPa.');
    const edge = run({ ex: '500' });
    expect([edge.min, edge.inside, edge.soil]).toEqual([0, true, null]);
    expect(edge.max).toBeCloseTo(200, 9);
    // e = 0.9: 100(1 ± 1.8) = 280, −80; on soil 3(1.5 − 0.9) = 1.8 m, 1200/(1.8 × 2) = 333.3
    const out = run({ ex: '900' });
    expect(out.answer).toBe('One side is pulled: the stress goes from −80 (tension) to 280 kPa.');
    expect(out.soil!.length).toBeCloseTo(1.8, 9);
    expect(out.soil!.max).toBeCloseTo(333.333, 2);
  });

  it('two directions', () => {
    const r = run({ ex: '−300', ey: '200' });
    // kx = −0.6, ky = 0.6
    expect(r.corners.map((v) => Math.round(v))).toEqual([100, -20, 100, 220]);
    expect([r.inside, r.soil]).toEqual([false, null]);
    expect(run({ ex: '250', ey: '166' }).inside).toBe(true);
    expect(run({ ex: '250', ey: '168' }).inside).toBe(false);
  });

  it('the stresses give back the load and its place (random, summed over small squares)', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < 200; t++) {
      const b = 0.5 + rnd() * 4;
      const d = 0.5 + rnd() * 4;
      const i = { p: 10 + rnd() * 1000, b, d, ex: (rnd() - 0.5) * 990 * b, ey: (rnd() - 0.5) * 990 * d };
      const r = solveEccLoad(i);
      const [q0, q1, , q3] = r.corners;
      const n = 60;
      let force = 0;
      let mx = 0;
      let my = 0;
      let low = Infinity;
      for (let u = 0; u < n; u++) {
        for (let v = 0; v < n; v++) {
          const x = (u + 0.5) / n;
          const y = (v + 0.5) / n;
          const f = ((q0 + (q1 - q0) * x + (q3 - q0) * y) * b * d) / (n * n);
          low = Math.min(low, f);
          force += f;
          mx += f * (x - 0.5) * b;
          my += f * (y - 0.5) * d;
        }
      }
      expect(force / i.p).toBeCloseTo(1, 6);
      expect((mx / i.p) * 1000).toBeCloseTo(i.ex * (1 - 1 / (n * n)), 5);
      expect((my / i.p) * 1000).toBeCloseTo(i.ey * (1 - 1 / (n * n)), 5);
      expect(r.inside).toBe(r.min >= 0);
      if (r.inside) expect(low).toBeGreaterThanOrEqual(0);
      // The triangle on soil: same force, centre under the load.
      const one = solveEccLoad({ ...i, ey: 0 });
      if (one.soil) {
        expect((one.soil.max * one.soil.length * d) / 2).toBeCloseTo(i.p, 6);
        expect(b / 2 - one.soil.length / 3).toBeCloseTo(Math.abs(i.ex) / 1000, 9);
        expect(one.soil.length).toBeLessThan(b);
        expect(one.soil.max).toBeGreaterThan(one.max);
      }
    }
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseEccLoad({ ...base, ...o }).error;
    expect(e({ p: '0' })).toBe('The load P must be 1 to 1000000 kN.');
    expect(e({ b: 'x' })).toBe('The width b must be 0.05 to 50 m.');
    expect(e({ d: '51' })).toBe('The depth d must be 0.05 to 50 m.');
    expect(e({ ex: '1500' })).toBe('ex must be a number in mm, less than b/2 = 1500 mm to either side.');
    expect(e({ ey: '' })).toBe('ey must be a number in mm, less than d/2 = 1000 mm to either side.');
  });
});
