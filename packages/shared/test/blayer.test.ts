import { describe, expect, it } from 'vitest';
import { parseBlayer, showBlayer, solveBlayer, type BlayerFields } from '../src/blayer';

const run = (f: Partial<BlayerFields>) => {
  const p = parseBlayer({ u: '3', length: '1', width: '1', nu: '15', rho: '1.2', ...f });
  if (!p.values) throw new Error(p.error);
  return solveBlayer(p.values);
};

/** Average skin friction by integrating the local c_f along the plate (Simpson's rule). */
function integratedCd(u: number, length: number, nu: number) {
  const N = 20000;
  const h = length / N;
  const cf = (x: number) => {
    if (x <= 0) return 0;
    const re = (u * x) / (nu * 1e-6);
    return re <= 5e5 ? 0.664 / Math.sqrt(re) : 0.0592 / re ** 0.2;
  };
  // The laminar c_f ~ 1/√x is integrable but singular at x = 0: integrate the first sliver exactly,
  // then Simpson's rule from h to L.
  const first = (1.328 * Math.sqrt(h)) / Math.sqrt(u / (nu * 1e-6));
  const g = (length - h) / N;
  let t = 0;
  for (let i = 0; i <= N; i++) t += (i === 0 || i === N ? 1 : i % 2 === 1 ? 4 : 2) * cf(h + i * g);
  t *= g / 3;
  return (first + t) / length;
}

describe('Flat-plate boundary layer', () => {
  it('air at 3 m/s over a 1 m plate stays laminar (Blasius)', () => {
    const r = run({});
    expect(r.reL).toBeCloseTo(2e5, 6);
    expect(r.regime).toBe('laminar');
    expect(r.xCrit).toBeNull();
    expect(r.end.delta).toBeCloseTo(5000 / Math.sqrt(2e5), 10);
    expect(r.end.dstar).toBeCloseTo(1721 / Math.sqrt(2e5), 10);
    expect(r.end.theta).toBeCloseTo(664 / Math.sqrt(2e5), 10);
    expect(r.cd).toBeCloseTo(1.328 / Math.sqrt(2e5), 12);
    expect(r.q).toBeCloseTo(5.4, 12);
    expect(r.drag).toBeCloseTo((1.328 / Math.sqrt(2e5)) * 5.4, 12);
    expect(r.answer).toBe('Laminar all along (Re_L = 200000): δ = 11.18 mm at the trailing edge and drag 0.01604 N on one side.');
    expect(r.steps[0]).toBe('Re_L = U·L/ν = 3 × 1 / 1.5 × 10⁻⁵ = 200000.');
  });

  it('water at 1 m/s over a 2 m plate turns turbulent at 0.5 m', () => {
    const r = run({ u: '1', length: '2', width: '0.5', nu: '1', rho: '1000' });
    expect(r.regime).toBe('mixed');
    expect(r.xCrit).toBeCloseTo(0.5, 12);
    expect(r.cd).toBeCloseTo(0.074 / 2e6 ** 0.2 - 1742 / 2e6, 12);
    expect(r.drag).toBeCloseTo(1.597, 3);
    expect(r.end.delta).toBeCloseTo((0.37 * 2 * 1000) / 2e6 ** 0.2, 9);
    expect(r.end.dstar).toBeCloseTo(r.end.delta / 8, 12);
    expect(r.answer).toBe('Turbulent from 0.5 m (Re_L = 2 × 10⁶): δ = 40.65 mm at the trailing edge and drag 1.597 N on one side.');
    expect(r.steps[3]).toBe('C_D = 0.074/Re_L^0.2 − 1742/Re_L = 0.004065 − 0.000871 = 0.003194.');
    // A plate turbulent from the leading edge has more drag.
    expect(r.dragAllTurbulent).toBeGreaterThan(r.drag);
    // Table rows before x_cr are laminar, after it turbulent.
    expect(r.table.map((p) => p.laminar)).toEqual([true, false, false, false, false, false]);
  });

  it('the drag matches the momentum integral: F/b = ρU²θ(L) when laminar', () => {
    for (const [u, L, nu, rho] of [
      [3, 1, 15, 1.2],
      [0.5, 0.6, 1, 1000],
      [0.2, 2, 1.5, 900],
    ] as const) {
      const r = run({ u: String(u), length: String(L), nu: String(nu), rho: String(rho), width: '1' });
      expect(r.regime).toBe('laminar');
      expect(r.drag).toBeCloseTo(rho * u * u * (r.end.theta / 1000), 10);
    }
  });

  it('C_D agrees with integrating the local skin friction along the plate', () => {
    for (const [u, L, nu] of [
      [3, 1, 15],
      [1, 2, 1],
      [30, 3, 15],
      [5, 1.5, 1],
      [2, 0.2, 1],
    ] as const) {
      const r = run({ u: String(u), length: String(L), nu: String(nu) });
      const cd = integratedCd(u, L, nu);
      // The textbook 1742 is a rounded constant: allow about 20/Re_L.
      expect(Math.abs(cd - r.cd)).toBeLessThan(r.regime === 'laminar' ? 1e-6 : 20 / r.reL);
    }
  });

  it('thickness grows along the plate and the wall shear falls in each regime', () => {
    const r = run({ u: '1', length: '2', nu: '1', rho: '1000' });
    for (let i = 1; i < r.table.length; i++) {
      expect(r.table[i]!.delta).toBeGreaterThan(r.table[i - 1]!.delta);
      if (r.table[i]!.laminar === r.table[i - 1]!.laminar) expect(r.table[i]!.tau).toBeLessThan(r.table[i - 1]!.tau);
    }
  });

  it('formats numbers', () => {
    expect(showBlayer(2e6)).toBe('2 × 10⁶');
    expect(showBlayer(1.5e-5)).toBe('1.5 × 10⁻⁵');
    expect(showBlayer(-0.012345)).toBe('−0.01235');
    expect(showBlayer(0)).toBe('0');
  });

  it('explains every mistake', () => {
    const e = (f: Partial<BlayerFields>) => parseBlayer({ u: '3', length: '1', width: '1', nu: '15', rho: '1.2', ...f }).error;
    expect(e({ u: '0' })).toBe('The speed U must be more than 0 and at most 300 m/s.');
    expect(e({ u: 'fast' })).toBe('The speed U must be more than 0 and at most 300 m/s.');
    expect(e({ length: '' })).toBe('The plate length must be more than 0 and at most 100 m.');
    expect(e({ width: '-1' })).toBe('The plate width must be more than 0 and at most 100 m.');
    expect(e({ nu: '0' })).toBe('The kinematic viscosity must be more than 0 and at most 10000 × 10⁻⁶ m²/s.');
    expect(e({ rho: '30000' })).toBe('The density must be more than 0 and at most 20000 kg/m³.');
    expect(e({ u: '100', length: '3' })).toBe('Re_L = 2 × 10⁷ is above 10⁷, beyond these flat-plate formulas. Use a lower speed or a shorter plate.');
    expect(e({})).toBeUndefined();
  });
});
