import { describe, expect, it } from 'vitest';
import { insulationLoss, parseInsulation, solveInsulation, type InsulationShape } from '../src/insulation';

const run = (...a: Parameters<typeof parseInsulation>) => {
  const p = parseInsulation(...a);
  if (!p.values) throw new Error(p.error);
  return solveInsulation(p.values);
};

describe('Insulation and the critical radius', () => {
  it('textbook: a 3 mm wire with a 2 mm plastic cover, k = 0.15, h = 12, r_c = 12.5 mm', () => {
    const r = run('cylinder', '1.5', '2', '0.15', '12', '80', '30');
    expect(r.rc).toBeCloseTo(12.5, 12);
    expect(r.r2).toBe(3.5);
    const R = Math.log(3.5 / 1.5) / (2 * Math.PI * 0.15) + 1 / (2 * Math.PI * 0.0035 * 12);
    expect(r.q).toBeCloseTo(50 / R, 9);
    expect(r.qBare).toBeCloseTo(50 * 2 * Math.PI * 0.0015 * 12, 9);
    expect(r.q).toBeGreaterThan(r.qBare);
    expect(r.answer).toBe('r_c = 12.5 mm; 2 mm of insulation raises the heat flow by 88.59%: Q = 10.66 W/m against 5.655 W/m bare.');
  });

  it('the loss peaks at the critical radius (brute force) and the break-even radius gives the bare loss again', () => {
    for (const shape of ['cylinder', 'sphere'] as InsulationShape[]) {
      for (const [r1, k, h] of [[2, 0.05, 10], [5, 0.2, 15], [1, 0.04, 5], [10, 0.1, 4]] as const) {
        const r = solveInsulation({ shape, r1, t: 3, k, h, ti: 100, tinf: 20 });
        expect(r.rc).toBeCloseTo(((shape === 'cylinder' ? 1 : 2) * k * 1000) / h, 9);
        let best = 0;
        let bestR = 0;
        for (let x = r1; x < r1 + 30 * r.rc; x += r.rc / 2000) {
          const q = insulationLoss(r.input, x);
          if (q > best) [best, bestR] = [q, x];
        }
        expect(bestR).toBeCloseTo(r.rc, 1);
        expect(r.qMax).toBeGreaterThanOrEqual(best - 1e-9);
        if (r.breakEven !== null) {
          expect(r.breakEven).toBeGreaterThan(r.rc);
          expect(insulationLoss(r.input, r.breakEven)).toBeCloseTo(r.qBare, 6);
        }
      }
    }
  });

  it('a large pipe: every millimetre of insulation helps', () => {
    const r = run('cylinder', '50', '40', '0.04', '10', '200', '25');
    expect(r.rc).toBe(4);
    expect(r.breakEven).toBeNull();
    expect(r.q).toBeLessThan(r.qBare);
    expect(r.lines[5]).toBe('r1 = 50 mm is at or above r_c, so every millimetre of insulation lowers the loss');
    expect(r.answer).toBe('r_c = 4 mm; 40 mm of insulation cuts the heat flow by 87.35%: Q = 69.57 W/m against 549.8 W/m bare.');
    // Surface temperature from the film resistance.
    expect(r.tSurface).toBeCloseTo(25 + r.q * r.rConv, 9);
  });

  it('sphere: below k/h insulation never pays back; between k/h and 2k/h it does', () => {
    const never = run('sphere', '3', '10', '0.05', '10', '60', '20');
    expect(never.rc).toBeCloseTo(10, 12);
    expect(never.breakEven).toBeNull();
    expect(never.lines[6]).toMatch(/^Even very thick insulation never brings the loss below the bare/);
    const pays = run('sphere', '7', '10', '0.05', '10', '60', '20');
    expect(pays.breakEven).not.toBeNull();
    expect(pays.lines[6]).toMatch(/^The loss is back to the bare value at r2 = .* mm, a thickness of .* mm; only thicker insulation saves heat$/);
  });

  it('a cold pipe gains heat; no insulation; zero thickness', () => {
    const cold = run('cylinder', '10', '10', '0.04', '10', '-10', '30');
    expect(cold.q).toBeLessThan(0);
    expect(cold.lines).toContain('Ti is below T∞, so Q is negative: heat flows in from the air, and the same critical radius applies to the heat gained');
    expect(cold.answer).toMatch(/cuts the heat flow by/);
    const bare = run('cylinder', '10', '0', '0.04', '10', '60', '30');
    expect(bare.q).toBeCloseTo(bare.qBare, 12);
    expect(bare.answer).toBe('r_c = 4 mm; with no insulation: Q = 18.85 W/m against 18.85 W/m bare.');
  });

  it('every error message', () => {
    expect(parseInsulation('cylinder', 'x', '1', '1', '1', '1', '2').error).toBe('Enter the bare radius r1 (mm) as a number.');
    expect(parseInsulation('cylinder', '1', '-1', '1', '1', '1', '2').error).toBe('Keep the insulation thickness (mm) between 0 and 2000.');
    expect(parseInsulation('cylinder', '1', '1', '0', '1', '1', '2').error).toBe('Keep the insulation conductivity k (W/m·K) between 0.005 and 400.');
    expect(parseInsulation('cylinder', '1', '1', '1', '', '1', '2').error).toBe('Enter the outside coefficient h (W/m²·K) as a number.');
    expect(parseInsulation('cylinder', '1', '1', '1', '1', '2000', '2').error).toBe('Keep the pipe surface temperature Ti (°C) between −200 and 1500.');
    expect(parseInsulation('cylinder', '1', '1', '1', '1', '1', 'air').error).toBe('Enter the air temperature T∞ (°C) as a number.');
    expect(parseInsulation('sphere', '1', '1', '1', '1', '25', '25').error).toBe('Make Ti and T∞ different, or no heat flows.');
  });
});
