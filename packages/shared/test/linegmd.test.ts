import { describe, expect, it } from 'vitest';
import { LINEGMD_EXAMPLES, parseLineGmd, solveLineGmd, type LineGmdFields } from '../src/linegmd';

const base = LINEGMD_EXAMPLES[0]!.fields;
const run = (f: LineGmdFields) => {
  const p = parseLineGmd(f);
  if (!p.values) throw new Error(p.error);
  return solveLineGmd(p.values);
};
const err = (f: Partial<LineGmdFields>) => parseLineGmd({ ...base, ...f }).error;

describe('Inductance and capacitance of an overhead line', () => {
  it('worked by hand: flat spacing 4, 4, 8 m and radius 1 cm', () => {
    const r = run(base);
    expect(r.gmd).toBeCloseTo(4 * 2 ** (1 / 3), 10);
    expect(r.now.L).toBeCloseTo(0.2 * Math.log(5.0397 / 0.007788), 3);
    expect(r.now.C).toBeCloseTo(0.0556325 / Math.log(503.97), 5);
    expect(r.now.X).toBeCloseTo(0.314159 * r.now.L, 5);
  });

  it('bundle formulas from the textbooks: √(r′d), ∛(r′d²) and 1.09 ⁴√(r′d³)', () => {
    const r = run({ ...base, radius: '1.5', side: '45', ab: '10', bc: '10', ca: '20' });
    const [rp, d] = [0.015 * Math.exp(-0.25), 0.45];
    expect(r.rows[0]!.gmrL).toBeCloseTo(0.7788 * 0.015, 6);
    expect(r.rows[1]!.gmrL).toBeCloseTo(Math.sqrt(rp * d), 10);
    expect(r.rows[2]!.gmrL).toBeCloseTo(Math.cbrt(rp * d * d), 10);
    expect(r.rows[3]!.gmrL).toBeCloseTo(2 ** 0.125 * (rp * d ** 3) ** 0.25, 10);
    expect(2 ** 0.125).toBeCloseTo(1.09, 2);
  });

  it('bundle GMR is the geometric mean of every distance between points of the bundle', () => {
    const r = run({ ...base, radius: '2', side: '50', bundle: 1, ab: '9', bc: '9', ca: '9' });
    for (const n of [2, 3, 4]) {
      const A = 0.5 / (2 * Math.sin(Math.PI / n));
      const pts = Array.from({ length: n }, (_, k) => [A * Math.cos((2 * Math.PI * k) / n), A * Math.sin((2 * Math.PI * k) / n)] as const);
      let logs = 0;
      for (const a of pts) for (const b of pts) logs += Math.log(a === b ? 0.02 : Math.hypot(a[0] - b[0], a[1] - b[1]));
      expect(r.rows[n - 1]!.gmrC).toBeCloseTo(Math.exp(logs / n ** 2), 10);
    }
  });

  it('inductance of a transposed line equals the average of the phases, from flux linkages', () => {
    const [ab, bc, ca, rp] = [3, 5, 7, 0.012 * Math.exp(-0.25)];
    // λa over the three positions with Ia = 1 and Ib = Ic = −½.
    const pos = [[ab, ca], [bc, ab], [ca, bc]] as const;
    const mean = pos.reduce((s, [d1, d2]) => s + 0.2 * (Math.log(1 / rp) - 0.5 * Math.log(1 / d1) - 0.5 * Math.log(1 / d2)), 0) / 3;
    expect(run({ ...base, ab: '3', bc: '5', ca: '7', radius: '1.2' }).now.L).toBeCloseTo(mean, 10);
  });

  it('waves travel at nearly, and never above, the speed of light', () => {
    for (const e of LINEGMD_EXAMPLES)
      for (const q of run(e.fields).rows) {
        const v = 1 / Math.sqrt((q.L * 1e-6) * (q.C * 1e-9));
        expect(v).toBeLessThan(299792458);
        expect(v).toBeGreaterThan(0.95 * 299792458);
      }
  });

  it('more conductors lower the inductance and raise the capacitance; the corners keep the distances', () => {
    for (const [ab, bc, ca] of [[4, 5, 6], [6, 5, 4], [5, 6, 4], [4, 4, 8]] as const) {
      const r = run({ ...base, ab: String(ab), bc: String(bc), ca: String(ca) });
      for (let i = 1; i < 4; i++) {
        expect(r.rows[i]!.L).toBeLessThan(r.rows[i - 1]!.L);
        expect(r.rows[i]!.C).toBeGreaterThan(r.rows[i - 1]!.C);
      }
      const D = (i: number, j: number) => Math.hypot(r.corners[i]!.x - r.corners[j]!.x, r.corners[i]!.y - r.corners[j]!.y);
      expect([D(0, 1), D(1, 2), D(2, 0)].map((v) => Number(v.toFixed(9)))).toEqual([ab, bc, ca]);
    }
  });

  it('clear mistakes', () => {
    expect(err({ bc: 'x' })).toBe('The distance b–c must be a number from 0.5 to 30 m.');
    expect(err({ ca: '9' })).toBe('No three points lie like that: 9 m is more than the other two distances together.');
    expect(err({ radius: '9' })).toBe('The radius must be a number from 0.2 to 5 cm.');
    expect(err({ side: '5' })).toBe('The spacing inside a bundle must be a number from 10 to 100 cm.');
    expect(err({ side: '10', radius: '3' })).toBe('The conductors of a bundle are too close: leave at least four radii between them.');
    expect(err({ ab: '1', bc: '1', ca: '1', bundle: 2 })).toBe('The phases are too close for this bundle: keep them at least four bundle spacings apart.');
  });
});
