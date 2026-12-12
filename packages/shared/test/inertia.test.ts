import { describe, expect, it } from 'vitest';
import { inertiaFmt, parseInertia, solveInertia, type InertiaRect } from '../src/inertia';

const run = (text: string) => {
  const p = parseInertia(text);
  if (!p.values) throw new Error(p.error);
  return solveInertia(p.values);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Independent check: fill a grid of unit squares and add each square's own I plus A·d². */
function byUnitSquares(rects: InertiaRect[]) {
  const cells = new Set<string>();
  for (const r of rects) for (let i = r.x; i < r.x + r.b; i++) for (let j = r.y; j < r.y + r.h; j++) cells.add(`${i},${j}`);
  const pts = [...cells].map((k) => k.split(',').map(Number) as [number, number]);
  const A = pts.length;
  const xb = pts.reduce((s, p) => s + p[0] + 0.5, 0) / A;
  const yb = pts.reduce((s, p) => s + p[1] + 0.5, 0) / A;
  let ixx = 0;
  let iyy = 0;
  let ixy = 0;
  for (const [i, j] of pts) {
    ixx += 1 / 12 + (j + 0.5 - yb) ** 2;
    iyy += 1 / 12 + (i + 0.5 - xb) ** 2;
    ixy += (i + 0.5 - xb) * (j + 0.5 - yb);
  }
  return { A, xb, yb, ixx, iyy, ixy };
}

describe('Composite section properties', () => {
  it('T-section: flange 100 × 20 on a web 20 × 80', () => {
    const s = run('20 80 40 0; 100 20 0 80');
    expect(s.area).toBe(3600);
    expect(s.xBar).toBe(50);
    expect(s.yBar).toBeCloseTo(67.778, 3);
    expect(s.ixx).toBeCloseTo(3142222.2, 0);
    expect(s.answer).toBe('Centroid at (50, 67.78) mm; Ixx = 3.142 × 10⁶ mm⁴ and Iyy = 1.72 × 10⁶ mm⁴ about it.');
    expect(s.rows[1]!.note).toBe('Rectangle 2, 100 × 20: A = 2000 mm², centroid (50, 90), dy = 22.22 mm, so Ixx part = b·h³/12 + A·dy² = 66670 + 9.877 × 10⁵ = 1.054 × 10⁶ mm⁴.');
    expect(s.lines[4]).toBe('Ixy = Σ A·dx·dy = 0 mm⁴ (zero: x and y are already principal axes).');
    expect(s.lines[6]).toBe('Section modulus: top fibre 32.22 mm away, Z = Ixx/y = 97520 mm³; bottom fibre 67.78 mm away, Z = 46360 mm³.');
    expect(s.theta).toBe(0);
  });

  it('I-section equals the outer rectangle minus the two cut-outs', () => {
    const s = run('100 10 0 0; 10 80 45 10; 100 10 0 90');
    expect(s.yBar).toBe(50);
    expect(s.ixx).toBeCloseTo((100 * 100 ** 3) / 12 - (90 * 80 ** 3) / 12, 4);
    expect(s.lines[2]).toBe('Ixx = Σ (b·h³/12 + A·dy²) = 4.493 × 10⁶ mm⁴ about the horizontal axis through the centroid.');
    expect(s.zTop).toBeCloseTo(s.ixx / 50, 6);
  });

  it('L-section has a product of inertia and tilted principal axes', () => {
    const s = run('100 10 0 0; 10 90 0 10');
    // Equal legs: the principal axes lie at ±45°.
    expect(s.ixx).toBeCloseTo(s.iyy, 6);
    expect(s.ixy).toBeLessThan(0);
    expect(s.theta).toBeCloseTo(45, 9);
    expect(s.xBar).toBeCloseTo(28.684, 3);
    expect(s.lines[7]).toBe(`Principal moments: I1 = ${inertiaFmt(s.i1)} mm⁴ at 45° from the x axis, I2 = ${inertiaFmt(s.i2)} mm⁴ at right angles to it.`);
  });

  it('a square has no single principal direction', () => {
    const s = run('40 40 0 0');
    expect(s.theta).toBeNull();
    expect(s.lines[7]).toBe(`Principal moments: I1 = I2 = ${inertiaFmt((40 * 40 ** 3) / 12)} mm⁴; every axis through the centroid is principal.`);
  });

  it('matches unit-square sums, swaps under reflection and has the largest I on the principal axis', () => {
    const r = rng(17);
    for (let k = 0; k < 120; k++) {
      // Stack random rectangles so they touch but never overlap.
      const rects: InertiaRect[] = [];
      let y = 0;
      const n = 1 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) {
        const b = 1 + Math.floor(r() * 30);
        const h = 1 + Math.floor(r() * 20);
        rects.push({ b, h, x: Math.floor(r() * 20), y });
        y += h;
      }
      const s = solveInertia({ rects });
      const g = byUnitSquares(rects);
      expect(s.area).toBe(g.A);
      expect(s.xBar).toBeCloseTo(g.xb, 9);
      expect(s.yBar).toBeCloseTo(g.yb, 9);
      expect(s.ixx / g.ixx).toBeCloseTo(1, 9);
      expect(s.iyy / g.iyy).toBeCloseTo(1, 9);
      expect(s.ixy - g.ixy).toBeCloseTo(0, 5);
      // Reflect in the line y = x: Ixx and Iyy swap.
      const t = solveInertia({ rects: rects.map((q) => ({ b: q.h, h: q.b, x: q.y, y: q.x })) });
      expect(t.ixx / s.iyy).toBeCloseTo(1, 9);
      expect(t.iyy / s.ixx).toBeCloseTo(1, 9);
      // No axis beats I1 or falls below I2; I1 + I2 = Ixx + Iyy.
      const at = (deg: number) => {
        const a = (deg * Math.PI) / 180;
        return s.ixx * Math.cos(a) ** 2 + s.iyy * Math.sin(a) ** 2 - 2 * s.ixy * Math.sin(a) * Math.cos(a);
      };
      let best = -Infinity;
      let worst = Infinity;
      for (let d = 0; d < 180; d += 0.5) {
        best = Math.max(best, at(d));
        worst = Math.min(worst, at(d));
      }
      expect(best).toBeLessThanOrEqual(s.i1 * (1 + 1e-12));
      expect(worst).toBeGreaterThanOrEqual(s.i2 * (1 - 1e-12) - 1e-9);
      expect(s.i1 + s.i2).toBeCloseTo(s.ixx + s.iyy, 3);
      if (s.theta !== null) expect(at(s.theta) / s.i1).toBeCloseTo(1, 9);
    }
  });

  it('formats large and small numbers', () => {
    expect(inertiaFmt(3142222)).toBe('3.142 × 10⁶');
    expect(inertiaFmt(99996)).toBe('1 × 10⁵');
    expect(inertiaFmt(66666.7)).toBe('66670');
    expect(inertiaFmt(0.001234)).toBe('1.234 × 10⁻³');
    expect(inertiaFmt(-2.5e7)).toBe('−2.5 × 10⁷');
  });

  it('explains every mistake', () => {
    expect(parseInertia(' ').error).toBe('Type each rectangle as "b h x y" (width, height, bottom-left corner), separated by semicolons, such as 20 80 40 0; 100 20 0 80.');
    expect(parseInertia('1 1 0 0;1 1 1 0;1 1 2 0;1 1 3 0;1 1 4 0;1 1 5 0;1 1 6 0').error).toBe('Use at most 6 rectangles.');
    expect(parseInertia('10 20 0').error).toBe('Rectangle 1 ("10 20 0") needs four numbers: width b, height h and the corner x, y.');
    expect(parseInertia('10 20 0 a').error).toBe('Rectangle 1: all four values must be numbers.');
    expect(parseInertia('0 20 0 0').error).toBe('Rectangle 1: the width and height must be more than 0.');
    expect(parseInertia('10 20 -5 0').error).toBe('Rectangle 1: put the corner at x ≥ 0 and y ≥ 0 (measure from the bottom-left of the section).');
    expect(parseInertia('10 20 9995 0').error).toBe('Rectangle 1: keep the section within 10000 mm.');
    expect(parseInertia('20 80 40 0; 100 20 0 79').error).toBe('Rectangles 1 and 2 overlap. Split the section so the pieces only touch.');
    expect(parseInertia('20 80 40 0; 100 20 0 80').values?.rects).toHaveLength(2);
  });
});
