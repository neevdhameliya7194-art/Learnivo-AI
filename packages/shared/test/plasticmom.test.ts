import { describe, expect, it } from 'vitest';
import { fmtPlastic, parsePlastic, solvePlastic, type PlasticShape } from '../src/plasticmom';

const run = (shape: PlasticShape, dims: string, fy = '250') => {
  const v = parsePlastic(shape, dims, fy);
  if (!v.values) throw new Error(v.error);
  return solvePlastic(v.values);
};

/** Width of the section at height y, written separately from the solver. */
function widthAt(shape: PlasticShape, d: number[], y: number): number {
  if (shape === 'rect') return d[0]!;
  if (shape === 'round') {
    const chord = (D: number) => 2 * Math.sqrt(Math.max(0, (D / 2) ** 2 - (y - d[0]! / 2) ** 2));
    return chord(d[0]!) - chord(d[1]!);
  }
  const flange = y > d[1]! - d[2]! || (shape === 'i' && y < d[2]!);
  return flange ? d[0]! : d[3]!;
}

describe('Plastic moment and shape factor', () => {
  it('textbook shape factors: 1.5, 1.698, about 1.27 and about 1.13', () => {
    expect(run('rect', '100 200')).toMatchObject({ shapeFactor: 1.5, plasticMoment: 250, s: 1e6 });
    expect(run('rect', '37 91').shapeFactor).toBeCloseTo(1.5, 12);
    expect(run('round', '80 0').shapeFactor).toBeCloseTo(16 / (3 * Math.PI), 12);
    expect(run('round', '500 498').shapeFactor).toBeCloseTo(4 / Math.PI, 2);
    expect(run('i', '150 300 12 8').shapeFactor).toBeCloseTo(1.134, 3);
  });

  it('T-section: the plastic axis moves to split the area in half', () => {
    const r = run('t', '100 110 10 10');
    expect(r).toMatchObject({ area: 2000, elasticAxis: 77.5, plasticAxis: 100, s: 55000 });
    expect(r.answer).toBe('The section first yields at 7.594 kN·m and becomes a plastic hinge at 13.75 kN·m. Shape factor 1.811.');
    // A wide flange puts the plastic axis inside the flange.
    const w = run('t', '200 100 20 10');
    expect(w.plasticAxis).toBeGreaterThan(80);
    expect(200 * (100 - w.plasticAxis)).toBeCloseTo(w.area / 2, 9);
  });

  it('agrees with adding up 200 000 thin slices for every shape', () => {
    const cases: [PlasticShape, number[]][] = [['rect', [60, 150]], ['i', [150, 300, 12, 8]], ['i', [90, 120, 25, 30]], ['t', [100, 110, 10, 10]], ['t', [200, 100, 20, 10]], ['round', [100, 0]], ['round', [100, 70]]];
    for (const [shape, dims] of cases) {
      const r = run(shape, dims.join(' '));
      const N = 200000;
      const h = r.depth / N;
      let [area, first, below, inertia, s] = [0, 0, 0, 0, 0];
      for (let i = 0; i < N; i++) {
        const y = (i + 0.5) * h;
        const a = widthAt(shape, dims, y) * h;
        area += a;
        first += a * y;
        if (y < r.plasticAxis) below += a;
        inertia += a * (y - r.elasticAxis) ** 2;
        s += a * Math.abs(y - r.plasticAxis);
      }
      expect(area / r.area).toBeCloseTo(1, 3);
      expect(first / area / r.elasticAxis).toBeCloseTo(1, 3);
      expect(below / area).toBeCloseTo(0.5, 3);
      expect(inertia / r.inertia).toBeCloseTo(1, 3);
      expect(s / r.s).toBeCloseTo(1, 3);
      expect(r.shapeFactor).toBeGreaterThan(1);
    }
  });

  it('writes large numbers with a power of ten', () => {
    expect(fmtPlastic(66666666.67)).toBe('6.667 × 10⁷');
    expect(fmtPlastic(670752)).toBe('670800');
    expect(fmtPlastic(0)).toBe('0');
  });

  it('clear mistakes', () => {
    expect(parsePlastic('rect', '100', '250').error).toBe('Give 2 numbers in this order: width b and depth d, mm.');
    expect(parsePlastic('rect', '100 0', '250').error).toBe('Sizes are numbers from 1 to 2000 mm.');
    expect(parsePlastic('round', '100 100', '250').error).toBe('The inner diameter must be smaller than the outer one. Use 0 for a solid bar.');
    expect(parsePlastic('i', '100 200 10 120', '250').error).toBe('The web cannot be thicker than the flange is wide.');
    expect(parsePlastic('i', '100 200 100 10', '250').error).toBe('The flanges are too thick for this depth: no web is left.');
    expect(parsePlastic('t', '100 20 20 10', '250').error).toBe('The flange is too thick for this depth: no web is left.');
    expect(parsePlastic('rect', '100 200', '20').error).toBe('The yield stress is a number from 50 to 2000 N/mm².');
  });
});
