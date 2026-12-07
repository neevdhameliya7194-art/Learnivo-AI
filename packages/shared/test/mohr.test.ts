import { describe, expect, it } from 'vitest';
import { analyseStress, checkStress, fmtStress, stressOnPlane } from '../src/mohr';

describe("Mohr's circle", () => {
  it('the textbook state σx = −20, σy = 90, τxy = 60 MPa', () => {
    const r = analyseStress({ sx: -20, sy: 90, txy: 60 });
    expect(r.centre).toBe(35);
    expect(r.radius).toBeCloseTo(81.394, 3);
    expect(r.s1).toBeCloseTo(116.394, 3);
    expect(r.s2).toBeCloseTo(-46.394, 3);
    expect(r.thetaP1).toBeCloseTo(66.255, 2);
    expect(r.thetaP2).toBeCloseTo(-23.745, 2);
    expect(r.tauMax).toBeCloseTo(81.394, 3);
    expect(r.thetaS).toBeCloseTo(21.255, 2);
    expect(r.steps[2]).toBe('σ1 = centre + radius = 116.39; σ2 = centre − radius = −46.39.');
    expect(r.steps).toHaveLength(5);
  });
  it('the principal planes carry no shear and the principal stresses', () => {
    for (const s of [{ sx: -20, sy: 90, txy: 60 }, { sx: 80, sy: -40, txy: -25 }, { sx: 12, sy: 30, txy: 7 }, { sx: 50, sy: 50, txy: 20 }, { sx: -5, sy: -60, txy: -33 }]) {
      const r = analyseStress(s);
      const p1 = stressOnPlane(s, r.thetaP1!);
      const p2 = stressOnPlane(s, r.thetaP2!);
      expect(p1.tn).toBeCloseTo(0, 9);
      expect(p1.sn).toBeCloseTo(r.s1, 9);
      expect(p2.sn).toBeCloseTo(r.s2, 9);
      const sh = stressOnPlane(s, r.thetaS!);
      expect(Math.abs(sh.tn)).toBeCloseTo(r.tauMax, 9);
      expect(sh.sn).toBeCloseTo(r.centre, 9);
      // The sum of normal stresses on perpendicular planes never changes.
      for (const t of [0, 17, 45, 101]) expect(stressOnPlane(s, t).sn + stressOnPlane(s, t + 90).sn).toBeCloseTo(s.sx + s.sy, 9);
    }
  });
  it('stresses on a chosen plane', () => {
    const s = { sx: 100, sy: 0, txy: 0 };
    const r = analyseStress(s, 30);
    expect(r.plane!.sn).toBeCloseTo(75, 9);
    expect(r.plane!.tn).toBeCloseTo(-43.3013, 3);
    expect(r.steps[r.steps.length - 1]).toMatch(/^On the plane at θ = 30°: .* = 75; .* = −43.3\.$/);
    expect(stressOnPlane(s, 0)).toEqual({ sn: 100, tn: 0 });
  });
  it('special states', () => {
    const pure = analyseStress({ sx: 0, sy: 0, txy: 40 });
    expect([pure.s1, pure.s2, pure.thetaP1]).toEqual([40, -40, 45]);
    const equal = analyseStress({ sx: 30, sy: 30, txy: 0 });
    expect([equal.radius, equal.thetaP1, equal.thetaS]).toEqual([0, null, null]);
    expect(equal.steps[3]).toMatch(/every direction is a principal direction/);
    // Both principal stresses tensile: the largest shear is out of the plane.
    const biax = analyseStress({ sx: 100, sy: 60, txy: 0 });
    expect(biax.tauMax).toBe(20);
    expect(biax.tauAbsMax).toBe(50);
    expect(biax.steps[5]).toMatch(/largest shear in the material is 100 ÷ 2 = 50, out of the plane/);
    expect(analyseStress({ sx: 80, sy: -40, txy: 0 }).tauAbsMax).toBe(60);
    expect(analyseStress({ sx: 80, sy: 20, txy: 0 }).thetaP1).toBe(0);
    expect(analyseStress({ sx: 20, sy: 80, txy: 0 }).thetaP1).toBe(90);
  });
  it('checks and formats', () => {
    expect(checkStress({ sx: 1, sy: 2, txy: 3 }, null)).toBeNull();
    expect(checkStress({ sx: NaN, sy: 2, txy: 3 }, null)).toBe('σx must be a number.');
    expect(checkStress({ sx: 1, sy: 2, txy: 3 }, 400)).toMatch(/between −360° and 360°/);
    expect([fmtStress(-46.3939), fmtStress(-0.0001), fmtStress(35)]).toEqual(['−46.394', '0', '35']);
  });
});
