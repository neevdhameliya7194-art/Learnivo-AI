import { describe, expect, it } from 'vitest';
import { combustProducts, parseCombust, parseFuelFormula, solveCombust, type CombustMode } from '../src/combust';

const form = { mode: 'formula' as CombustMode, formula: 'CH4', c: '', h: '', o: '', s: '', n: '', excess: '0' };
const run = (f: Partial<typeof form>) => {
  const p = parseCombust({ ...form, ...f });
  if (!p.values) throw new Error(p.error);
  return solveCombust(p.values);
};

describe('Combustion', () => {
  it('known theoretical air–fuel ratios', () => {
    for (const [formula, afr] of [['CH4', 17.2], ['C8H18', 15.1], ['C2H5OH', 9.0], ['C3H8', 15.6], ['H2', 34.3], ['C', 11.4], ['CH3OH', 6.4]] as const) {
      expect(Math.abs(run({ formula }).actualAir - afr), formula).toBeLessThan(0.1);
    }
  });

  it('octane with 20% excess air, equation and analysis by hand', () => {
    const r = run({ formula: 'C8H18', excess: '20' });
    // 12.5 × 1.2 = 15 O₂; 2.5 O₂ left; 15 × 79/21 = 56.43 N₂. Dry total = 8 + 2.5 + 56.43 = 66.93.
    expect(r.equation).toBe('C₈H₁₈ + 15(O₂ + 3.762N₂) → 8CO₂ + 9H₂O + 2.5O₂ + 56.43N₂');
    expect(r.products[0]!.dry).toBeCloseTo(8 / 66.9286, 5);
    expect(r.products[3]!.dry).toBeCloseTo(2.5 / 66.9286, 5);
    expect(r.phi).toBeCloseTo(1 / 1.2, 12);
    expect(run({}).equation).toBe('CH₄ + 2(O₂ + 3.762N₂) → CO₂ + 2H₂O + 7.524N₂');
  });

  it('a coal by ultimate analysis', () => {
    // C 80, H 5, O 6, S 1: O₂ = 2.1333 + 0.4 + 0.01 − 0.06 = 2.4833 kg; air = 2.4833 ÷ 0.233 = 10.66 kg.
    const r = run({ mode: 'mass', c: '80', h: '5', o: '6', s: '1', n: '2', excess: '40' });
    expect(r.oxygen).toBeCloseTo(2.48333, 5);
    expect(r.theoreticalAir).toBeCloseTo(10.66, 1);
    expect(r.actualAir).toBeCloseTo(r.theoreticalAir * 1.4, 12);
    expect(r.ash).toBeCloseTo(0.06, 12);
    expect(r.equation).toBeNull();
    expect(r.lines[3]).toContain('SO₂');
  });

  it('mass and atoms balance for random fuels, and percentages add to 100', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let k = 0; k < 200; k++) {
      const parts = [0.4 + 0.5 * rnd(), 0.2 * rnd(), 0.1 * rnd(), 0.05 * rnd(), 0.03 * rnd()];
      const sum = Math.max(1, parts.reduce((a, b) => a + b, 0));
      const [C, H, O, S, N] = parts.map((p) => p / sum) as [number, number, number, number, number];
      const r = solveCombust({ mode: 'mass', name: 'Fuel', atoms: null, mass: { C, H, O, S, N }, excess: 2 * rnd() });
      const out = r.products.reduce((a, p) => a + p.kg, 0);
      expect(out + r.ash).toBeCloseTo(1 + r.actualAir, 9);
      expect(r.products.reduce((a, p) => a + p.wet, 0)).toBeCloseTo(1, 12);
      expect(r.products.reduce((a, p) => a + p.dry, 0)).toBeCloseTo(1, 12);
      // Oxygen atoms in the products came from the fuel and the air.
      const [co2, h2o, so2, o2] = r.products.map((p) => p.mol) as [number, number, number, number, number];
      expect(2 * co2 + h2o + 2 * so2 + 2 * o2).toBeCloseTo(O / 16 + (2 * r.actualAir) / (32 + (79 / 21) * 28), 9);
    }
  });

  it('a formula and its own mass analysis agree', () => {
    const a = run({ formula: 'C2H5OH', excess: '15' });
    const b = run({ mode: 'mass', c: String(2400 / 46), h: String(600 / 46), o: String(1600 / 46), excess: '15' });
    expect(b.actualAir).toBeCloseTo(a.actualAir, 9);
    const rich = combustProducts(a.input.mass, 0);
    expect(rich[3]!.mol).toBe(0);
  });

  it('reads formulas and explains every mistake', () => {
    expect(parseFuelFormula('c2h5oh')).toEqual({ name: 'C₂H₅OH', atoms: { C: 2, H: 6, O: 1, S: 0, N: 0 } });
    expect(parseFuelFormula('C₈H₁₈').atoms).toMatchObject({ C: 8, H: 18 });
    const err = (f: Partial<typeof form>) => parseCombust({ ...form, ...f }).error;
    expect(err({ formula: '' })).toBe('Type a fuel formula, such as CH4 or C8H18.');
    expect(err({ formula: 'C0' })).toBe('Type a fuel formula, such as CH4 or C8H18.');
    expect(err({ formula: 'NaCl' })).toBe('Use only C, H, O, S and N with numbers, such as C2H5OH.');
    expect(err({ formula: 'CO2' })).toBe('This fuel needs no oxygen from the air: it has too little C, H or S to burn.');
    expect(err({ mode: 'mass', c: '-1' })).toBe('The percentage of carbon must be from 0 to 100.');
    expect(err({ mode: 'mass', c: '80', s: 'x' })).toBe('The percentage of sulphur must be from 0 to 100.');
    expect(err({ mode: 'mass', c: '80', h: '30' })).toBe('The percentages add up to 110, more than 100.');
    expect(err({ mode: 'mass' })).toContain('needs no oxygen');
    expect(err({ excess: '-5' })).toBe('Excess air must be from 0% to 400%. With less than the theoretical air, combustion is not complete.');
    expect(err({ excess: '' })).toContain('Excess air');
  });
});
