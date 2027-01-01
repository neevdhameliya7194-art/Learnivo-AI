import { describe, expect, it } from 'vitest';
import { parseRosette, rosetteStrain, solveRosette, type RosetteKind } from '../src/rosette';

const run = (...a: Parameters<typeof parseRosette>) => {
  const p = parseRosette(...a);
  if (!p.values) throw new Error(p.error);
  return solveRosette(p.values);
};

describe('Strain rosettes', () => {
  it('textbook rectangular rosette: εa = 60, εb = 135, εc = 264 µε', () => {
    const r = run('rect', '60', '135', '264', '200', '0.3');
    expect([r.ex, r.ey, r.gxy]).toEqual([60, 264, -54]);
    expect(r.centre).toBe(162);
    expect(r.radius).toBeCloseTo(Math.sqrt(102 * 102 + 27 * 27), 12);
    expect(r.e1).toBeCloseTo(267.51, 2);
    expect(r.e2).toBeCloseTo(56.49, 2);
    // ε1 lies near the y axis: 2θp = atan2(−54, −204) = −165.2°, so θp = −82.59° (the same line as 97.41°).
    expect(r.thetaP).toBeCloseTo((Math.atan2(-54, -204) * 90) / Math.PI, 9);
    expect(r.thetaP).toBeCloseTo(-82.59, 2);
    expect(r.gmax).toBeCloseTo(2 * r.radius, 12);
    expect(r.answer).toBe('ε1 = 267.5 µε at −82.59° from gauge a and ε2 = 56.49 µε, so σ1 = 62.52 MPa and σ2 = 30.05 MPa.');
  });

  it('textbook delta rosette: εa = 40, εb = 980, εc = 330 µε', () => {
    const r = run('delta', '40', '980', '330', '200', '0.3');
    expect(r.ey).toBeCloseTo((2 * 980 + 2 * 330 - 40) / 3, 12);
    expect(r.gxy).toBeCloseTo((2 * 650) / Math.sqrt(3), 12);
    expect(r.lines[0]).toBe('Delta rosette (0°, 60°, 120°): εx = εa = 40 µε, εy = (2εb + 2εc − εa)/3 = (2 × 980 + 2 × 330 − 40)/3 = 860 µε');
  });

  it('the solved state reproduces every gauge reading, and the principal directions carry no shear', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2000 - 1000;
    for (let i = 0; i < 200; i++) {
      const kind: RosetteKind = i % 2 ? 'rect' : 'delta';
      const r = solveRosette({ kind, ea: rand(), eb: rand(), ec: rand(), e: 70 + i, nu: 0.25 + (i % 5) * 0.02 });
      for (const g of r.gauges) expect(g.strain).toBeCloseTo(g.name === 'a' ? r.input.ea : g.name === 'b' ? r.input.eb : r.input.ec, 8);
      const p = rosetteStrain(r.ex, r.ey, r.gxy, r.thetaP!);
      expect(p.strain).toBeCloseTo(r.e1, 8);
      expect(p.halfShear).toBeCloseTo(0, 8);
      // Brute force over every direction: ε1 and ε2 are the largest and smallest normal strains.
      let hi = -Infinity;
      let lo = Infinity;
      for (let t = 0; t < 180; t += 0.05) {
        const s = rosetteStrain(r.ex, r.ey, r.gxy, t).strain;
        hi = Math.max(hi, s);
        lo = Math.min(lo, s);
      }
      expect(hi).toBeLessThanOrEqual(r.e1 + 1e-9);
      expect(hi).toBeGreaterThan(r.e1 - 0.01);
      expect(lo).toBeGreaterThanOrEqual(r.e2 - 1e-9);
      // Hooke's law back: εx = (σx − νσy)/E along the principal axes.
      const E = r.input.e * 1000;
      expect(((r.s1 - r.input.nu * r.s2) / E) * 1e6).toBeCloseTo(r.e1, 6);
      expect(r.tmax).toBeCloseTo(((E / (2 * (1 + r.input.nu))) * r.gmax) / 1e6, 8);
      expect(r.e3).toBeCloseTo((-r.input.nu * (r.s1 + r.s2)) / E * 1e6, 6);
    }
  });

  it('equal readings: every direction is principal', () => {
    const r = run('rect', '100', '100', '100', '200', '0.3');
    expect([r.radius, r.thetaP, r.gxy]).toEqual([0, null, 0]);
    expect(r.lines[4]).toBe('R = 0: the strain is the same in every direction, so every direction is principal');
    expect(r.answer).toBe('ε1 = 100 µε in every direction and ε2 = 100 µε, so σ1 = 28.57 MPa and σ2 = 28.57 MPa.');
    expect(run('delta', '−50', '−50', '−50', '200', '0').e1).toBeCloseTo(-50, 9);
  });

  it('pure shear on a rectangular rosette puts ε1 at 45°', () => {
    const r = run('rect', '0', '200', '0', '200', '0.3');
    expect(r.thetaP).toBeCloseTo(45, 9);
    expect([r.e1, r.e2]).toEqual([200, -200]);
    expect(r.e3).toBeCloseTo(0, 12);
  });

  it('negative numbers are bracketed in the working', () => {
    const r = run('rect', '-300', '250', '450', '70', '0.33');
    expect(r.lines[1]).toBe('γxy = 2εb − εa − εc = 2 × 250 − (−300) − 450 = 350 µε');
    expect(r.lines[2]).toBe('Centre C = (εx + εy)/2 = 75 µε; radius R = √(((εx − εy)/2)² + (γxy/2)²) = √((−375)² + 175²) = 413.8 µε');
    expect(r.lines[5]).toBe('Plane stress: σ1 = E/(1 − ν²)(ε1 + νε2) = 70 GPa / 0.8911 × (488.8 + 0.33 × (−338.8)) µε = 29.62 MPa');
  });

  it('every error message', () => {
    expect(parseRosette('rect', 'x', '1', '1', '200', '0.3').error).toBe('Enter gauge a (µε) as a number.');
    expect(parseRosette('rect', '1', '', '1', '200', '0.3').error).toBe('Enter gauge b (µε) as a number.');
    expect(parseRosette('rect', '1', '1', '30000', '200', '0.3').error).toBe('Keep gauge c (µε) between −20000 and 20000.');
    expect(parseRosette('rect', '1', '1', '1', '0', '0.3').error).toBe("Keep Young's modulus E (GPa) between 1 and 1000.");
    expect(parseRosette('rect', '1', '1', '1', '200', '0.5').error).toBe("Keep Poisson's ratio ν between 0 and 0.49.");
    expect(parseRosette('rect', '1', '1', '1', '200', 'nu').error).toBe("Enter Poisson's ratio ν as a number.");
    expect(parseRosette('delta', '−5', '1', '1', '200', '0.3').values!.ea).toBe(-5);
  });
});
