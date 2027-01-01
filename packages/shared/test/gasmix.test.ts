import { describe, expect, it } from 'vitest';
import { GASMIX_GASES, gasMixShow, parseGasMix, solveGasMix } from '../src/gasmix';

const run = (...a: Parameters<typeof parseGasMix>) => {
  const p = parseGasMix(...a);
  if (!p.values) throw new Error(p.error);
  return solveGasMix(p.values);
};

describe('Ideal-gas mixtures', () => {
  it('textbook: 8 kg O2, 10 kg N2 and 12 kg CH4', () => {
    const r = run('mass', 'O2 8, N2 10, CH4 12', '100', '300');
    expect(r.mass).toBe(30);
    expect(r.rows.map((x) => Number(x.mf.toFixed(3)))).toEqual([0.267, 0.333, 0.4]);
    expect(r.rows.map((x) => Number(x.moles.toFixed(3)))).toEqual([0.25, 0.357, 0.748]);
    expect(r.moles).toBeCloseTo(1.355, 3);
    expect(r.molar).toBeCloseTo(22.14, 2);
    expect(r.r).toBeCloseTo(0.3755, 4);
    expect(r.rows.map((x) => Number(x.y.toFixed(3)))).toEqual([0.185, 0.263, 0.552]);
  });

  it('air as 79 % N2 and 21 % O2 by moles', () => {
    const r = run('mole', 'N2 0.79\nO2 0.21', '101.325', '300');
    expect(r.molar).toBeCloseTo(28.85, 2);
    expect(r.r).toBeCloseTo(0.2882, 4);
    expect(r.rows[0]!.partialP).toBeCloseTo(80.05, 2);
    expect(r.v).toBeCloseTo((1 * 8.314 * 300) / 101.325, 9);
    expect(r.k).toBeCloseTo(1.399, 3);
    expect(r.answer).toBe('M = 28.85 kg/kmol and R = 0.2882 kJ/(kg·K) for 28.85 kg (1 kmol). At 101.3 kPa and 300 K it fills 24.62 m³; cp = 1.011, cv = 0.7226 kJ/(kg·K), k = 1.399.');
  });

  it('a single gas gives its own constants', () => {
    for (const g of GASMIX_GASES) {
      const r = run('mass', `${g.id} 2`, '200', '400');
      expect(r.molar).toBeCloseTo(g.m, 9);
      expect(r.cp).toBeCloseTo(g.cp, 9);
      expect(r.rows[0]!.partialP).toBeCloseTo(200, 9);
    }
  });

  it('Dalton and Amagat add up on random mixtures, and the basis does not matter', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 100; t++) {
      const ids = GASMIX_GASES.filter(() => rnd() < 0.5).slice(0, 6);
      if (!ids.length) continue;
      const parts = ids.map((g) => ({ id: g.id, amount: Math.round((0.1 + rnd() * 9) * 100) / 100 }));
      const p = 50 + rnd() * 900;
      const T = 250 + rnd() * 900;
      const r = solveGasMix({ basis: 'mass', parts, p, t: T });
      expect(r.rows.reduce((s, x) => s + x.partialP, 0)).toBeCloseTo(p, 9);
      expect(r.rows.reduce((s, x) => s + x.partialV, 0)).toBeCloseTo(r.v, 9);
      expect(r.rows.reduce((s, x) => s + x.y, 0)).toBeCloseTo(1, 12);
      expect(r.rows.reduce((s, x) => s + x.mf, 0)).toBeCloseTo(1, 12);
      expect(r.rows.reduce((s, x) => s + x.y * GASMIX_GASES.find((g) => g.id === x.id)!.m, 0)).toBeCloseTo(r.molar, 9);
      // Ideal gas law with the mixture's own R: PV = mRT.
      expect(p * r.v).toBeCloseTo(r.mass * r.r * T, 6);
      // Same mixture entered as kmol.
      const r2 = solveGasMix({ basis: 'mole', parts: r.rows.map((x) => ({ id: x.id, amount: x.moles })), p, t: T });
      expect(r2.molar).toBeCloseTo(r.molar, 9);
      expect(r2.cp).toBeCloseTo(r.cp, 9);
      expect(r.k).toBeGreaterThan(1);
    }
  });

  it('shows numbers to 4 significant figures', () => {
    expect(gasMixShow(0.287042)).toBe('0.287');
    expect(gasMixShow(-1.23456)).toBe('−1.235');
    expect(gasMixShow(0)).toBe('0');
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseGasMix('litres', 'N2 1', '100', '300').error).toBe('Choose amounts in kg or in kmol.');
    expect(parseGasMix('mass', ' , ', '100', '300').error).toBe('Type each gas and its amount, such as N2 0.7, O2 0.3.');
    expect(parseGasMix('mass', 'N2 1, O2 1, CO2 1, H2O 1, Ar 1, CO 1, He 1', '100', '300').error).toBe('Use at most 6 gases.');
    expect(parseGasMix('mass', 'N2', '100', '300').error).toBe('"N2" should be a gas and an amount, such as CO2 0.1.');
    expect(parseGasMix('mass', 'Xe 1', '100', '300').error).toBe('"Xe" is not in the list. Use N2, O2, CO2, H2O, Ar, CO, CH4, H2, He.');
    expect(parseGasMix('mass', 'N2 1, n2 2', '100', '300').error).toBe('N2 is listed twice.');
    expect(parseGasMix('mass', 'N2 0', '100', '300').error).toBe('The amount of N2 must be more than 0 and at most 1000.');
    expect(parseGasMix('mass', 'N2 abc', '100', '300').error).toBe('The amount of N2 must be more than 0 and at most 1000.');
    expect(parseGasMix('mass', 'N2 1', '0.5', '300').error).toBe('The pressure is from 1 to 100000 kPa.');
    expect(parseGasMix('mass', 'N2 1', '100', '20').error).toBe('The temperature is from 50 to 3000 K.');
    expect(parseGasMix('mole', 'co2: 2; h2o=1', '100', '300').values).toEqual({ basis: 'mole', parts: [{ id: 'CO2', amount: 2 }, { id: 'H2O', amount: 1 }], p: 100, t: 300 });
  });
});
