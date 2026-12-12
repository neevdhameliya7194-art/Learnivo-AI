import { describe, expect, it } from 'vitest';
import { jetEfficiency, parseJet, showJet, solveJet, type JetMotion, type JetShape } from '../src/jet';

const solve = (shape: JetShape, motion: JetMotion, d: string, v: string, u = '', angle = '') => solveJet(parseJet(shape, motion, { d, v, u, angle }).values!);

describe('impact of jets', () => {
  it('a 75 mm jet at 20 m/s on a fixed flat plate: 1767 N', () => {
    const r = solve('flat', 'still', '75', '20');
    expect(r.answer).toBe('F = 1767 N on the plate');
    expect(r.steps).toEqual([
      'Jet area a = π/4 × (75/1000)² = 0.004418 m²',
      'Mass per second ρaV = 1000 × 0.004418 × 20 = 88.36 kg/s',
      'Force F = ρaV² (1 − cos θ): the flat plate turns the jet through 90°, so the water leaves with no velocity along the jet: factor 1. F = 88.36 × 20 × 1 = 1767 N',
      'The plate does not move, so no work is done on it.',
    ]);
    expect(r.power).toBe(0);
  });

  it('the same jet on a single plate and on a series of plates moving at 8 m/s', () => {
    const single = solve('flat', 'single', '75', '20', '8');
    expect(single.answer).toBe('F = 636.2 N, power 5089 W, η = 28.8%');
    expect(single.steps.at(-1)).toBe('Most efficient when u = V/3 = 6.667 m/s: η = (8/27)(1 − cos θ) = 29.63%');
    const series = solve('flat', 'series', '75', '20', '8');
    expect(series.answer).toBe('F = 1060 N, power 8482 W, η = 48%');
    expect(series.bestEfficiency).toBeCloseTo(0.5, 12);
  });

  it('curved vanes: a full reversal doubles the force, and a Pelton-like wheel nears 100%', () => {
    const flat = solve('flat', 'still', '50', '25');
    const back = solve('curved', 'still', '50', '25', '', '180');
    expect(back.force).toBeCloseTo(2 * flat.force, 9);
    expect(back.answer).toBe('F = 2454 N on the vane');
    // A curved vane turning the jet through 90° is the same as a flat plate.
    expect(solve('curved', 'still', '50', '25', '', '90').force).toBeCloseTo(flat.force, 9);
    const wheel = solve('curved', 'series', '100', '40', '20', '165');
    expect(wheel.answer).toBe('F = 12.35 kN, power 247 kW, η = 98.3%');
    expect(showJet(wheel.factor)).toBe('1.966');
  });

  it('energy is conserved: work done plus the kinetic energy carried away equals the energy supplied (series, flat)', () => {
    // With a series of flat plates the water leaves with velocity u along the jet (and V − u sideways).
    for (const [v, u] of [[20, 8], [30, 15], [12, 3]] as const) {
      const r = solve('flat', 'series', '80', String(v), String(u));
      const mass = r.mass;
      const leaving = 0.5 * mass * (u ** 2 + (v - u) ** 2);
      expect(r.power + leaving).toBeCloseTo(r.supplied, 6);
    }
  });

  it('the best speed really is the maximum of the efficiency curve', () => {
    for (const motion of ['single', 'series'] as const) {
      for (const angle of [90, 120, 165, 180]) {
        const factor = 1 - Math.cos((angle * Math.PI) / 180);
        let best = 0;
        let bestR = 0;
        for (let i = 1; i < 10000; i++) {
          const e = jetEfficiency(motion, i / 10000, factor);
          if (e > best) {
            best = e;
            bestR = i / 10000;
          }
        }
        const r = solve('curved', motion, '50', '30', '5', String(angle));
        expect(bestR).toBeCloseTo(motion === 'single' ? 1 / 3 : 1 / 2, 3);
        expect(best).toBeCloseTo(r.bestEfficiency!, 6);
        // And the efficiency the solver reports matches the curve at the chosen speed.
        expect(r.efficiency).toBeCloseTo(jetEfficiency(motion, 5 / 30, factor), 12);
      }
    }
    expect(jetEfficiency('still', 0.4, 1)).toBe(0);
  });

  it('parsing and mistakes', () => {
    expect(parseJet('flat', 'still', { d: '75', v: '20', u: 'x', angle: 'x' }).values).toEqual({ shape: 'flat', motion: 'still', d: 75, v: 20, u: 0, angle: 90, rho: 1000 });
    expect(parseJet('curved', 'single', { d: '50', v: '30', u: '0', angle: '150' }).values!.angle).toBe(150);
    expect(parseJet('flat', 'still', { d: '0', v: '20', u: '', angle: '' }).error).toBe('Type the jet diameter in mm, a number above 0.');
    expect(parseJet('flat', 'still', { d: '3000', v: '20', u: '', angle: '' }).error).toBe('Use a jet diameter of 2000 mm or less.');
    expect(parseJet('flat', 'still', { d: '75', v: '', u: '', angle: '' }).error).toBe('Type the jet velocity in m/s, a number above 0.');
    expect(parseJet('flat', 'still', { d: '75', v: '600', u: '', angle: '' }).error).toBe('Use a jet velocity of 500 m/s or less.');
    expect(parseJet('flat', 'single', { d: '75', v: '20', u: '−2', angle: '' }).error).toBe('Type the plate velocity in m/s, 0 or more, in the direction of the jet.');
    expect(parseJet('flat', 'series', { d: '75', v: '20', u: '20', angle: '' }).error).toBe('The plate must move slower than the jet, or the water never catches it.');
    expect(parseJet('curved', 'still', { d: '75', v: '20', u: '', angle: '200' }).error).toBe('Type the angle the vane turns the jet through, from 1° to 180° (180° sends it straight back).');
  });
});
