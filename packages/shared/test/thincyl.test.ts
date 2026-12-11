import { describe, expect, it } from 'vitest';
import { parseThin, showThin, solveThin, type ThinFields, type ThinShape } from '../src/thincyl';

const base: ThinFields = { pressure: '2.5', diameter: '800', thickness: '10', length: '3', modulus: '200', poisson: '0.3', allowable: '120', etaL: '1', etaC: '1' };
const run = (shape: ThinShape, over: Partial<ThinFields> = {}) => solveThin(parseThin(shape, { ...base, ...over }).values!);

describe('thin cylinders and spheres', () => {
  it('a seamless steel cylinder (textbook values)', () => {
    const r = run('cylinder');
    expect(r.hoop).toBeCloseTo(100, 12);
    expect(r.longitudinal).toBeCloseTo(50, 12);
    expect(r.strainHoop).toBeCloseTo(4.25e-4, 15);
    expect(r.strainLong).toBeCloseTo(1e-4, 15);
    expect(r.dDiameter).toBeCloseTo(0.34, 12);
    expect(r.dLength).toBeCloseTo(0.3, 12);
    expect(r.volume).toBeCloseTo(Math.PI * 0.16 * 3 * 1000, 9);
    expect(r.tRequired).toBeCloseTo(2.5 * 800 / 240, 12);
    expect(r.thin).toBe(true);
    expect(r.safe).toBe(true);
    expect(r.answer).toBe('Hoop 100 MPa, longitudinal 50 MPa (within the 120 MPa allowed); volume grows by 1.433 L.');
    expect(r.steps[1]).toBe('Hoop stress σh = pd/(2tηl) = 2.5 × 800/(2 × 10 × 1) = 100 MPa.');
    expect(r.steps[3]).toBe('Strains in the plate (σh = 100, σl = 50 MPa): εh = (σh − νσl)/E = (100 − 0.3 × 50)/200000 = 4.25 × 10⁻⁴; εl = (σl − νσh)/E = 1 × 10⁻⁴.');
    expect(r.steps[7]).toBe('Changes: δd = εh·d = 0.34 mm, δL = εl·L = 0.3 mm; volume πd²L/4 = 1508 L grows by εv·V = 1.433 L.');
  });
  it('volumetric strain matches the volume of the stretched cylinder (independent check)', () => {
    for (const over of [{}, { pressure: '0.8', diameter: '2400', thickness: '15', length: '6', poisson: '0.25' }, { modulus: '70', poisson: '0.33' }]) {
      const r = run('cylinder', over);
      const d = r.input.diameter;
      const L = r.input.length * 1000;
      const exact = (Math.PI / 4) * (d + r.dDiameter) ** 2 * (L + r.dLength) - (Math.PI / 4) * d * d * L;
      // Small-strain volumetric change agrees with the exact change to first order.
      expect(r.dVolume * 1e6).toBeCloseTo(exact, -Math.floor(Math.log10(exact)) + 2);
      expect(r.strainVol).toBeCloseTo(((r.input.pressure * d) / (4 * r.input.thickness * r.input.modulus * 1000)) * (5 - 4 * r.input.poisson), 14);
    }
    const s = run('sphere', { pressure: '1.2', diameter: '1000', thickness: '6' });
    const d = 1000;
    const exact = (Math.PI / 6) * ((d + s.dDiameter) ** 3 - d ** 3);
    expect(s.dVolume * 1e6).toBeCloseTo(exact, -2);
  });
  it('joint efficiencies raise the stress at the joints; the required thickness uses the worse joint', () => {
    const r = run('cylinder', { etaL: '0.8', etaC: '0.5', pressure: '1.5', diameter: '1500', thickness: '12', allowable: '100' });
    expect(r.hoop).toBeCloseTo(117.1875, 9);
    expect(r.longitudinal).toBeCloseTo(93.75, 9);
    expect(r.safe).toBe(false);
    expect(r.tRequired).toBeCloseTo(14.0625, 9);
    expect(r.answer).toBe('Hoop 117.2 MPa, longitudinal 93.75 MPa (over the 100 MPa allowed); volume grows by 4.722 L.');
    // With the required thickness, the hoop stress equals the allowable stress.
    expect(run('cylinder', { etaL: '0.8', etaC: '0.5', pressure: '1.5', diameter: '1500', thickness: String(r.tRequired), allowable: '100' }).hoop).toBeCloseTo(100, 9);
    // A weak circumferential joint can govern.
    const c = run('cylinder', { etaL: '1', etaC: '0.4' });
    expect(c.tRequired).toBeCloseTo((2.5 * 800) / (4 * 120 * 0.4), 9);
  });
  it('a sphere has half the hoop stress of a cylinder of the same size', () => {
    const s = run('sphere', { pressure: '1.2', diameter: '1000', thickness: '6' });
    expect(s.hoop).toBeCloseTo(50, 12);
    expect(s.longitudinal).toBe(s.hoop);
    expect(s.shearPlane).toBe(0);
    expect(s.strainVol).toBeCloseTo(3 * 1.75e-4, 15);
    expect(s.answer).toBe('Stress 50 MPa in every direction (within the 120 MPa allowed); volume grows by 0.2749 L.');
    expect(run('cylinder', { pressure: '1.2', diameter: '1000', thickness: '6' }).hoop).toBeCloseTo(2 * s.hoop, 12);
    const j = run('sphere', { etaL: '0.75', pressure: '1.5', diameter: '2000', thickness: '10' });
    expect(j.steps[2]).toBe('Strain in the plate (σ = 75 MPa): ε = σ(1 − ν)/E = 75 × 0.7/200000 = 2.625 × 10⁻⁴.');
    expect(j.tRequired).toBeCloseTo(8.3333333, 6);
  });
  it('a thick wall is flagged', () => {
    const r = run('cylinder', { diameter: '100', thickness: '10' });
    expect(r.thin).toBe(false);
    expect(r.steps[0]).toBe("d/t = 100/10 = 10 is below 20: the wall is not thin, so these results are rough (use Lamé's thick-cylinder equations).");
  });
  it('formats numbers', () => {
    expect(showThin(0)).toBe('0');
    expect(showThin(4.25e-4)).toBe('4.25 × 10⁻⁴');
    expect(showThin(-12.345)).toBe('−12.35');
    expect(showThin(2.5e7)).toBe('2.5 × 10⁷');
  });
  it('every error message', () => {
    const err = (shape: ThinShape, over: Partial<ThinFields>) => parseThin(shape, { ...base, ...over }).error;
    expect(err('cylinder', { pressure: 'x' })).toBe('Type the internal pressure in MPa as a positive number, like 2.5.');
    expect(err('cylinder', { pressure: '2000' })).toBe('Use the internal pressure in MPa of at most 1,000.');
    expect(err('cylinder', { diameter: '0' })).toBe('Type the internal diameter in mm as a positive number, like 800.');
    expect(err('cylinder', { thickness: '' })).toBe('Type the wall thickness in mm as a positive number, like 10.');
    expect(err('cylinder', { thickness: '400' })).toBe('A wall 400 mm thick is too thick for a 800 mm vessel; thin-shell formulas need the thickness well under the diameter.');
    expect(err('cylinder', { length: '-1' })).toBe('Type the length in m as a positive number, like 3.');
    expect(err('sphere', { length: '-1' })).toBeUndefined();
    expect(err('cylinder', { modulus: 'abc' })).toBe("Type Young's modulus E in GPa as a positive number, like 200 for steel.");
    expect(err('cylinder', { poisson: 'q' })).toBe("Type Poisson's ratio as a number, like 0.3.");
    expect(err('cylinder', { poisson: '0.5' })).toBe("Poisson's ratio must be less than 0.5.");
    expect(err('cylinder', { allowable: '0' })).toBe('Type the allowable stress in MPa as a positive number, like 120.');
    expect(err('cylinder', { etaL: '1.2' })).toBe('Type the longitudinal joint efficiency as a fraction from 0 to 1, like 0.8 (1 for a seamless shell).');
    expect(err('cylinder', { etaC: '0' })).toBe('Type the circumferential joint efficiency as a fraction from 0 to 1, like 0.8 (1 for a seamless shell).');
    expect(err('sphere', { etaL: '2' })).toBe('Type the joint efficiency as a fraction from 0 to 1, like 0.8 (1 for a seamless shell).');
    expect(err('sphere', { etaC: '2' })).toBeUndefined();
    expect(parseThin('cylinder', base).values).toBeDefined();
  });
});
