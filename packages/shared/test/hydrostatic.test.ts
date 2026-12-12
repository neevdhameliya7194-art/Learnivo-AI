import { describe, expect, it } from 'vitest';
import { parseHydrostatic, solveHydrostatic, type HydroShape } from '../src/hydrostatic';

const run = (...a: Parameters<typeof parseHydrostatic>) => {
  const p = parseHydrostatic(...a);
  if (!p.values) throw new Error(p.error);
  return solveHydrostatic(p.values);
};

/** Strip-by-strip integration of p = ρ g h over the plate: an independent check. */
function integrate(shape: HydroShape, b: number, d: number, top: number, theta: number, s: number) {
  const sin = Math.sin((theta * Math.PI) / 180);
  const n = 20000;
  let F = 0;
  let M = 0;
  for (let i = 0; i < n; i++) {
    const y = ((i + 0.5) * d) / n;
    const w =
      shape === 'rect' ? b : shape === 'tridown' ? b * (1 - y / d) : shape === 'triup' ? (b * y) / d : 2 * Math.sqrt(Math.max(0, (d / 2) ** 2 - (y - d / 2) ** 2));
    const h = top + y * sin;
    const dF = 1000 * s * 9.81 * h * w * (d / n);
    F += dF;
    M += dF * h;
  }
  return { F: F / 1000, hcp: M / F };
}

describe('Hydrostatic force on a plane surface', () => {
  it('vertical rectangle 2 m × 3 m reaching the surface: 88.29 kN at two thirds of the depth', () => {
    const r = run('rect', '2', '3', '0', '90', '1');
    expect(r.force).toBeCloseTo(88.29, 9);
    expect(r.hcp).toBeCloseTo(2, 12);
    expect(r.answer).toBe('Total force 88.29 kN acting at a depth of 2 m, 0.5 m below the centroid along the plate.');
    expect(r.lines[3]).toBe('h_cp = h̄ + I_G sin²θ ÷ (A h̄) = 1.5 + 4.5 ÷ (6 × 1.5) = 2 m');
    expect(r.pTop).toBe(0);
    expect(r.pBottom).toBeCloseTo(29.43, 9);
  });

  it('vertical circle 3 m across with its top 2 m down: 242.7 kN at 3.661 m', () => {
    const r = run('circle', '', '3', '2', '90', '1');
    expect(r.answer).toBe('Total force 242.7 kN acting at a depth of 3.661 m, 0.1607 m below the centroid along the plate.');
    expect(r.ig).toBeCloseTo((Math.PI * 81) / 64, 12);
  });

  it('triangles: base at the top and apex at the top', () => {
    const down = run('tridown', '4', '3', '1', '90', '1');
    expect(down.hbar).toBe(2);
    expect(down.hcp).toBeCloseTo(2.25, 12);
    expect(down.answer).toBe('Total force 117.7 kN acting at a depth of 2.25 m, 0.25 m below the centroid along the plate.');
    // A triangle with its apex at the surface: h_cp = 3d/4 (textbook result).
    const up = run('triup', '2', '3', '0', '90', '1');
    expect(up.hcp).toBeCloseTo(2.25, 12);
    // Base at the surface: h_cp = d/2.
    expect(run('tridown', '2', '4', '0', '90', '1').hcp).toBeCloseTo(2, 12);
  });

  it('inclined rectangle in oil and the horizontal plate', () => {
    const r = run('rect', '1.5', '2', '1', '45', '0.9');
    expect(r.answer).toBe('Total force 45.22 kN acting at a depth of 1.805 m, 0.1381 m below the centroid along the plate.');
    expect(r.lines[1]).toBe('h̄ = h_top + 1 sin 45° = 1 + 0.7071 = 1.707 m');
    const flat = run('rect', '2', '2', '2', '0', '1');
    expect(flat.answer).toBe('Total force 78.48 kN acting at the centroid, 2 m deep.');
    expect(flat.hcp).toBe(flat.hbar);
    expect(flat.lines[3]).toContain('Horizontal plate');
  });

  it('matches strip-by-strip integration on random plates', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const shapes: HydroShape[] = ['rect', 'tridown', 'triup', 'circle'];
    for (let t = 0; t < 80; t++) {
      const shape = shapes[t % 4]!;
      const b = 0.5 + rnd() * 4;
      const d = 0.5 + rnd() * 4;
      const top = rnd() * 5;
      const theta = 5 + rnd() * 85;
      const s = 0.7 + rnd();
      const r = run(shape, String(b), String(d), String(top), String(theta), String(s));
      const ref = integrate(shape, b, d, top, theta, s);
      expect(Math.abs(r.force - ref.F) / ref.F).toBeLessThan(1e-4);
      expect(Math.abs(r.hcp - ref.hcp)).toBeLessThan(1e-3);
      // The centre of pressure is never above the centroid and never below the bottom edge.
      expect(r.hcp).toBeGreaterThanOrEqual(r.hbar);
      expect(r.hcp).toBeLessThanOrEqual(r.bottom + 1e-12);
    }
  });

  it('going deeper moves the centre of pressure towards the centroid', () => {
    const near = run('rect', '1', '2', '0', '90', '1');
    const deep = run('rect', '1', '2', '50', '90', '1');
    expect(deep.below).toBeLessThan(near.below);
    expect(deep.below).toBeLessThan(0.01);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseHydrostatic('rect', 'x', '2', '0', '90', '1').error).toBe('Enter the width b (m) as a number.');
    expect(parseHydrostatic('rect', '0', '2', '0', '90', '1').error).toBe('Keep the width b (m) between 0.01 and 100.');
    expect(parseHydrostatic('rect', '1', '', '0', '90', '1').error).toBe('Enter the length d down the plate (m) as a number.');
    expect(parseHydrostatic('circle', 'x', '', '0', '90', '1').error).toBe('Enter the diameter (m) as a number.');
    expect(parseHydrostatic('rect', '1', '2', '-1', '90', '1').error).toBe('Keep the depth of the top edge (m) between 0 and 1000.');
    expect(parseHydrostatic('rect', '1', '2', '0', '95', '1').error).toBe('Keep the angle θ (degrees) between 0 and 90.');
    expect(parseHydrostatic('rect', '1', '2', '0', '90', '0').error).toBe('Keep the specific gravity of the liquid between 0.1 and 20.');
    expect(parseHydrostatic('rect', '1', '2', '0', '0', '1').error).toBe('A horizontal plate lying on the surface feels no force: give it some depth.');
    expect(parseHydrostatic('circle', 'ignored', '2', '0', '90', '1').values?.b).toBe(2);
  });
});
