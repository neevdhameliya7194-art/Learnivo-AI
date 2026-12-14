import { describe, expect, it } from 'vitest';
import { parseRadiation, solveRadiation, STEFAN_BOLTZMANN as S } from '../src/radiation';

const run = (...a: Parameters<typeof parseRadiation>) => {
  const p = parseRadiation(...a);
  if (!p.values) throw new Error(p.error);
  return solveRadiation(p.values);
};

describe('Radiation exchange between grey surfaces', () => {
  it('textbook parallel plates: 800 K and 500 K, ε 0.2 and 0.7', () => {
    const r = run('plates', '800', '500', '0.2', '0.7', '', '', '0', '');
    expect(r.rTotal).toBeCloseTo(5.4286, 4);
    expect(r.q).toBeCloseTo(3625.4, 0);
    expect(r.unit).toBe('W/m²');
    expect(r.answer).toBe('Net radiation from 1 to 2: 3625 W/m².');
    expect(r.lines[1]).toBe('Resistances × A1 for parallel plates: 1/ε1 + 1/ε2 − 1 = 5.429');
  });

  it('a shield: the heat through each side of it is the same, and more shields cut q further', () => {
    const r = run('plates', '800', '500', '0.2', '0.7', '', '', '1', '0.1');
    expect(r.rTotal).toBeCloseTo(24.4286, 4);
    expect(r.q).toBeCloseTo((S * (800 ** 4 - 500 ** 4)) / 24.4286, 1);
    const ts = r.shieldTemps[0]!;
    const left = (S * (800 ** 4 - ts ** 4)) / (1 / 0.2 + 1 / 0.1 - 1);
    const right = (S * (ts ** 4 - 500 ** 4)) / (1 / 0.1 + 1 / 0.7 - 1);
    expect(left).toBeCloseTo(r.q, 6);
    expect(right).toBeCloseTo(r.q, 6);
    expect(r.answer).toBe('Net radiation from 1 to 2: 805.6 W/m², 22.22% of the 3625 W/m² without shields.');
    let prev = r.qNoShield;
    for (let n = 1; n <= 5; n++) {
      const k = run('plates', '900', '300', '0.8', '0.8', '', '', String(n), '0.05');
      expect(k.q).toBeLessThan(prev);
      prev = k.q;
      // Equal emissivities everywhere: N shields divide q by N + 1.
      const eq = run('plates', '900', '300', '0.5', '0.5', '', '', String(n), '0.5');
      expect(eq.q).toBeCloseTo(eq.qNoShield / (n + 1), 6);
      // Shield temperatures fall from surface 1 to surface 2.
      const temps = [900, ...k.shieldTemps, 300];
      for (let i = 1; i < temps.length; i++) expect(temps[i]!).toBeLessThan(temps[i - 1]!);
    }
  });

  it('cylinders and spheres: limits match plates and the small-body formula', () => {
    const cyl = run('cylinders', '600', '300', '0.6', '0.4', '0.1', '0.2', '', '');
    const expected = (2 * Math.PI * 0.1 * S * (600 ** 4 - 300 ** 4)) / (1 / 0.6 + 0.5 * (1 / 0.4 - 1));
    expect(cyl.q).toBeCloseTo(expected, 6);
    expect(cyl.unit).toBe('W/m');
    // r1 → r2: the same flux as parallel plates.
    const thin = run('cylinders', '600', '300', '0.6', '0.4', '1', '1.000001', '', '');
    const plates = run('plates', '600', '300', '0.6', '0.4', '', '', '0', '');
    expect(thin.q / thin.a1).toBeCloseTo(plates.q, 1);
    // A huge outer sphere: the small-body formula εσA(T1⁴ − T2⁴).
    const sph = run('spheres', '400', '290', '0.9', '0.3', '0.05', '100', '', '');
    const small = run('enclosure', '400', '290', '0.9', '0.3', '0.05', '', '', '');
    const direct = 0.9 * S * 4 * Math.PI * 0.05 ** 2 * (400 ** 4 - 290 ** 4);
    expect(small.q).toBeCloseTo(direct, 9);
    expect(sph.q).toBeCloseTo(direct, 3);
    expect(small.answer).toBe('Net radiation from 1 to 2: 29.7 W.');
  });

  it('heat flows the other way, or not at all', () => {
    const r = run('plates', '300', '500', '0.5', '0.5', '', '', '0', '');
    expect(r.q).toBeLessThan(0);
    expect(r.answer.startsWith('Net radiation from 2 to 1: ')).toBe(true);
    const z = run('plates', '400', '400', '0.5', '0.5', '', '', '0', '');
    expect(z.q).toBe(0);
    expect(z.hr).toBeNull();
    expect(z.answer).toBe('No net radiation: both surfaces are at the same temperature.');
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseRadiation>) => parseRadiation(...a).error;
    expect(e('plates', '0', '500', '0.2', '0.7', '', '', '0', '')).toBe('Type T1 in kelvin (above 0, up to 5000 K).');
    expect(e('plates', '800', 'x', '0.2', '0.7', '', '', '0', '')).toBe('Type T2 in kelvin (above 0, up to 5000 K).');
    expect(e('plates', '800', '500', '1.2', '0.7', '', '', '0', '')).toBe('Emissivity ε1 must be above 0 and at most 1.');
    expect(e('plates', '800', '500', '0.2', '0', '', '', '0', '')).toBe('Emissivity ε2 must be above 0 and at most 1.');
    expect(e('spheres', '800', '500', '0.2', '0.7', '', '1', '', '')).toBe('Type the inner radius r1 in metres (above 0, up to 100).');
    expect(e('cylinders', '800', '500', '0.2', '0.7', '0.2', 'x', '', '')).toBe('Type the outer radius r2 in metres (up to 100).');
    expect(e('cylinders', '800', '500', '0.2', '0.7', '0.2', '0.1', '', '')).toBe('The outer radius r2 must be larger than r1 (surface 2 encloses surface 1).');
    expect(e('plates', '800', '500', '0.2', '0.7', '', '', '1.5', '0.1')).toBe('The number of shields must be a whole number from 0 to 5.');
    expect(e('plates', '800', '500', '0.2', '0.7', '', '', '2', '0')).toBe('The shield emissivity must be above 0 and at most 1.');
  });
});
