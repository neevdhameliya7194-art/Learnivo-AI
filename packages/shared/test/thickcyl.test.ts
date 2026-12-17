import { describe, expect, it } from 'vitest';
import { parseThickCyl, showThick, solveThickCyl, type ThickFields } from '../src/thickcyl';

const run = (f: Partial<ThickFields>) => {
  const p = parseThickCyl({ ri: '200', ro: '300', pi: '8', po: '0', allowable: '', ...f });
  if (!p.values) throw new Error(p.error);
  return solveThickCyl(p.values);
};

describe("Thick cylinders by Lamé's equations", () => {
  it('textbook pipe: 400 mm bore, 100 mm wall, 8 MPa gives 20.8 and 12.8 MPa hoop stress', () => {
    const r = run({});
    expect(r.A).toBeCloseTo(6.4, 10);
    expect(r.B).toBeCloseTo(576000, 6);
    expect(r.hoopInner).toBeCloseTo(20.8, 10);
    expect(r.hoopOuter).toBeCloseTo(12.8, 10);
    expect(r.radialInner).toBeCloseTo(-8, 10);
    expect(r.radialOuter).toBeCloseTo(0, 10);
    expect(r.shearMax).toBeCloseTo(14.4, 10);
    expect(r.thin).toBeCloseTo(16, 10);
    expect(r.answer).toBe('Hoop stress 20.8 MPa at the bore and 12.8 MPa outside; the thin-cylinder formula gives 16 MPa.');
    expect(r.steps[1]).toBe('A = (pi·ri² − po·ro²)/(ro² − ri²) = (8 × 40000 − 0 × 90000)/50000 = 6.4 MPa.');
    expect(r.safe).toBeNull();
  });

  it('designs the outer radius for an allowable stress', () => {
    const r = run({ ri: '100', ro: '150', pi: '30', allowable: '80' });
    expect(r.hoopInner).toBeCloseTo(78, 10);
    expect(r.safe).toBe(true);
    expect(r.roNeeded!).toBeCloseTo(100 * Math.sqrt(110 / 50), 10);
    // At the designed radius the bore hoop stress is exactly the allowable stress.
    expect(run({ ri: '100', ro: String(r.roNeeded), pi: '30' }).hoopInner).toBeCloseTo(80, 8);
    const over = run({ ri: '100', ro: '150', pi: '90', allowable: '80' });
    expect(over.safe).toBe(false);
    expect(over.roNeeded).toBeNull();
    expect(over.steps.at(-1)).toBe('No wall is thick enough: the bore hoop stress is always more than p = 90 MPa, which is not below the 80 MPa allowed.');
  });

  it('external pressure alone puts the whole wall in compression', () => {
    const r = run({ ri: '50', ro: '75', pi: '0', po: '20', allowable: '100' });
    expect(r.hoopInner).toBeCloseTo((-2 * 20 * 75 * 75) / (75 * 75 - 50 * 50), 10);
    expect(r.hoopInner).toBeLessThan(r.hoopOuter);
    expect(r.hoopOuter).toBeLessThan(0);
    expect(r.radialOuter).toBeCloseTo(-20, 10);
    expect(showThick(r.hoopInner)).toBe('−72');
    expect(r.steps.at(-1)).toBe('The least wall formula here is for internal pressure alone, so it is not used when there is external pressure.');
  });

  it('satisfies the boundary conditions, equilibrium dσr/dr = (σθ − σr)/r and constant σr + σθ on random cylinders', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 100; k++) {
      const ri = 10 + rnd() * 300;
      const ro = ri * (1.05 + rnd() * 2);
      const pi = rnd() * 100;
      const po = rnd() < 0.5 ? 0 : rnd() * 50;
      const r = solveThickCyl({ ri, ro, pi, po, allowable: null });
      expect(r.radialInner).toBeCloseTo(-pi, 8);
      expect(r.radialOuter).toBeCloseTo(-po, 8);
      for (const pt of r.table) {
        expect(pt.radial + pt.hoop).toBeCloseTo(2 * r.A, 8);
        const h = 1e-4 * pt.r;
        const sr = (x: number) => r.A - r.B / (x * x);
        const dsr = (sr(pt.r + h) - sr(pt.r - h)) / (2 * h);
        expect(dsr).toBeCloseTo((pt.hoop - pt.radial) / pt.r, 5);
      }
    }
  });

  it('approaches the thin-cylinder answer as the wall gets thinner', () => {
    const r = run({ ri: '500', ro: '501', pi: '2' });
    expect(Math.abs(r.hoopInner - r.thin) / r.thin).toBeLessThan(0.002);
  });

  it('clear mistakes', () => {
    const e = (f: Partial<ThickFields>) => parseThickCyl({ ri: '200', ro: '300', pi: '8', po: '0', allowable: '', ...f }).error;
    expect(e({ ri: '0' })).toBe('Type the inner radius in mm as a positive number, like 200.');
    expect(e({ ro: 'x' })).toBe('Type the outer radius in mm as a positive number, like 300.');
    expect(e({ ro: '20000' })).toBe('Use radii of at most 10,000 mm.');
    expect(e({ ro: '200' })).toBe('The outer radius must be bigger than the inner radius.');
    expect(e({ pi: '-3' })).toBe('Type the internal pressure in MPa as a number, 0 or more, like 8.');
    expect(e({ po: '' })).toBe('Type the external pressure in MPa as a number, 0 or more, like 0.');
    expect(e({ pi: '3000' })).toBe('Use pressures of at most 2000 MPa.');
    expect(e({ pi: '0' })).toBe('Give an internal or an external pressure above 0.');
    expect(e({ allowable: '0' })).toBe('Type the allowable stress in MPa as a positive number, like 80, or leave it empty.');
  });
});
