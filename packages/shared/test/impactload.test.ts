import { describe, expect, it } from 'vitest';
import { fmtImpactLoad, impactStress, parseImpactLoad, solveImpactLoad } from '../src/impactload';

const solve = (W: number, h: number, A: number, L: number, E: number, sy: number) => solveImpactLoad({ W, h, A, L, E, sy });

describe('impact loading', () => {
  it('textbook: 100 N falls 20 mm onto a 1.5 m bar of 150 mm² (σ = 60.3 MPa)', () => {
    const r = solve(100, 20, 150, 1500, 200, 250);
    expect(r.sGradual).toBeCloseTo(0.6667, 4);
    expect(r.sSudden).toBeCloseTo(1.3333, 4);
    expect(r.sImpact).toBeCloseTo(60.3, 1);
    expect(r.dImpact).toBeCloseTo(0.4522, 4);
    expect(r.energy).toBeCloseTo(2.045, 3);
    expect(r.sApprox).toBeCloseTo(59.63, 2);
    expect(r.hMax).toBeCloseTo(349.6875, 4);
    expect(r.safe).toBe(true);
    expect(r.answer).toBe(
      'Gradually applied: σ = W/A = 0.6667 MPa. Dropped from 20 mm: σ = (W/A)(1 + √(1 + 2AEh/(WL))) = 60.3 MPa, 90.45 times the gradual stress (sudden load: 1.333 MPa); extension δ = σL/E = 0.4522 mm and strain energy U = σ²AL/(2E) = 2.045 J = W(h + δ). Within the yield stress 250 MPa (factor of safety 4.146). The highest drop before yielding is 349.7 mm.',
    );
  });

  it('a sudden load gives exactly twice the gradual stress', () => {
    const r = solve(20000, 0, 400, 2000, 200, 250);
    expect(r.sImpact).toBeCloseTo(100, 10);
    expect(r.impactFactor).toBeCloseTo(2, 10);
    expect(r.dImpact).toBeCloseTo(2 * r.dGradual, 10);
    expect(r.answer).toContain('Applied suddenly (h = 0): σ = 2W/A = 100 MPa, twice the gradual stress;');
  });

  it('the work done equals the strain energy (independent energy check on random bars)', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 200; i++) {
      const W = 10 + rnd() * 50000;
      const h = rnd() < 0.2 ? 0 : rnd() * 500;
      const A = 10 + rnd() * 5000;
      const L = 100 + rnd() * 5000;
      const E = 50 + rnd() * 200;
      const r = solve(W, h, A, L, E, 300);
      expect(r.work).toBeCloseTo(r.energy, 6);
      expect(r.sImpact).toBeGreaterThanOrEqual(r.sSudden - 1e-9);
      // σ grows with the height.
      expect(impactStress(W, h + 1, A, L, E)).toBeGreaterThan(r.sImpact);
    }
  });

  it('a drop from the largest safe height reaches exactly the yield stress', () => {
    const r = solve(100, 20, 150, 1500, 200, 250);
    expect(impactStress(100, r.hMax, 150, 1500, 200)).toBeCloseTo(250, 8);
    expect(r.proof).toBeCloseTo((250 ** 2 * 150 * 1500) / (2 * 200000) / 1000, 10);
    expect(r.modulus).toBeCloseTo(0.15625, 10);
  });

  it('the approximation is close only when h is much larger than δ', () => {
    const tall = solve(100, 1000, 150, 1500, 200, 1000);
    expect(Math.abs(tall.sApprox - tall.sImpact) / tall.sImpact).toBeLessThan(0.02);
    const low = solve(10000, 0.1, 100, 1000, 200, 1000);
    expect(Math.abs(low.sApprox - low.sImpact) / low.sImpact).toBeGreaterThan(0.5);
  });

  it('overloads and loads that yield even when applied suddenly', () => {
    const r = solve(5000, 50, 100, 1000, 200, 250);
    expect(r.safe).toBe(false);
    expect(r.answer).toContain('Above the yield stress 250 MPa, so the bar would yield and these elastic formulas no longer hold.');
    expect(r.answer).toContain('The highest drop before yielding is');
    const s = solve(20000, 0, 100, 1000, 200, 250);
    expect(s.hMax).toBeLessThan(0);
    expect(s.answer).toContain('Even applied suddenly this load yields the bar: no drop height is safe.');
  });

  it('formats to 4 significant figures with a real minus sign', () => {
    expect(fmtImpactLoad(60.29888)).toBe('60.3');
    expect(fmtImpactLoad(0)).toBe('0');
    expect(fmtImpactLoad(-1.875)).toBe('−1.875');
  });

  it('parses and reports every mistake', () => {
    expect(parseImpactLoad('100', '20', '150', '1500', '200', '250')).toEqual({ values: { W: 100, h: 20, A: 150, L: 1500, E: 200, sy: 250 } });
    expect(parseImpactLoad(' 100 ', '0', '.5', '1500.', '200', '250').values).toEqual({ W: 100, h: 0, A: 0.5, L: 1500, E: 200, sy: 250 });
    expect(parseImpactLoad('0', '20', '150', '1500', '200', '250').error).toBe('The load W is a number of newtons, more than 0 and at most 10000000.');
    expect(parseImpactLoad('abc', '20', '150', '1500', '200', '250').error).toContain('The load W');
    expect(parseImpactLoad('100', '-1', '150', '1500', '200', '250').error).toBe('The drop height h is a number of millimetres from 0 (a sudden load) to 100000.');
    expect(parseImpactLoad('100', '200000', '150', '1500', '200', '250').error).toContain('The drop height h');
    expect(parseImpactLoad('100', '20', '0', '1500', '200', '250').error).toBe('The area A is a number of mm², more than 0 and at most 1000000.');
    expect(parseImpactLoad('100', '20', '150', '', '200', '250').error).toBe('The length L is a number of millimetres, more than 0 and at most 100000.');
    expect(parseImpactLoad('100', '20', '150', '1500', '600', '250').error).toBe("Young's modulus E is a number of GPa, more than 0 and at most 500.");
    expect(parseImpactLoad('100', '20', '150', '1500', '200', '0').error).toBe('The yield stress is a number of MPa, more than 0 and at most 5000.');
  });
});
