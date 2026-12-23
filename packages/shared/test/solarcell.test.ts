import { describe, expect, it } from 'vitest';
import { parseSolar, solarCurrent, solveSolar } from '../src/solarcell';

const base = { isc: '9', voc: '38', cells: '60', n: '1.2', sun: '1000', temp: '25', alpha: '0.05', beta: '-0.3', load: '10' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseSolar({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveSolar(p.values);
};

describe('solar panel', () => {
  it('data-sheet values at test conditions, and the changes worked by hand', () => {
    const r = run();
    expect(r.isc).toBe(9);
    expect(r.voc).toBe(38);
    expect(r.a).toBeCloseTo(1.2 * 60 * 0.0256926, 4); // 1.84987
    const hot = run({ sun: '500', temp: '65' });
    expect(hot.isc).toBeCloseTo(9 * 0.5 * 1.02, 12);
    expect(hot.voc).toBeCloseTo(38 * 0.88 + 72 * 8.617333e-5 * 338.15 * Math.log(0.5), 9);
    expect(solarCurrent(0, r)).toBe(9);
    expect(solarCurrent(r.voc, r)).toBeCloseTo(0, 9);
  });

  it('fill factor agrees with Green’s formula', () => {
    for (const voc of ['30', '38', '45', '60']) {
      const r = run({ voc });
      const v = r.voc / r.a;
      expect(r.fill).toBeCloseTo((v - Math.log(v + 0.72)) / (v + 1), 3);
    }
  });

  it('no voltage gives more power, the load lies on both lines, the converter finds the best point (random)', () => {
    let seed = 13;
    const u = (a: number, b: number) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 200; i++) {
      const cells = Math.floor(u(1, 100));
      const input = { isc: u(0.5, 12), voc: cells * u(0.5, 0.75), cells, n: u(1, 1.6), sun: u(100, 1200), temp: u(-10, 75), alpha: u(0, 0.1), beta: u(-0.4, -0.2), load: 10 ** u(-1, 3) };
      const r = solveSolar(input);
      let most = 0;
      for (let k = 0; k <= 4000; k++) {
        const v = (r.voc * k) / 4000;
        most = Math.max(most, v * solarCurrent(v, r));
      }
      expect(r.pmax).toBeGreaterThanOrEqual(most - 1e-9);
      expect(r.pmax / most).toBeLessThan(1.0001);
      expect(solarCurrent(r.vLoad, r)).toBeCloseTo(r.vLoad / input.load, 6);
      expect(r.pLoad).toBeLessThanOrEqual(r.pmax + 1e-9);
      expect(solveSolar({ ...input, load: r.best }).pLoad).toBeCloseTo(r.pmax, 6);
      expect(input.load * ((1 - r.duty) / r.duty) ** 2 / r.best).toBeCloseTo(1, 9);
    }
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseSolar({ ...base, ...o }).error;
    expect(e({ isc: '0' })).toBe('The short-circuit current must be 0.001 to 100 A.');
    expect(e({ voc: 'x' })).toBe('The open-circuit voltage must be 0.1 to 1000 V.');
    expect(e({ cells: '1.5' })).toBe('The number of cells in series must be a whole number from 1 to 1000.');
    expect(e({ n: '3' })).toBe('The ideality factor n must be 1 to 2.');
    expect(e({ sun: '5' })).toBe('The sunlight must be 10 to 1500 W/m².');
    expect(e({ temp: '101' })).toBe('The cell temperature must be −40 to 100 °C.');
    expect(e({ alpha: '1' })).toBe('The current coefficient must be −0.5 to 0.5 % per °C.');
    expect(e({ beta: '0.3' })).toBe('The voltage coefficient must be −1 to 0 % per °C.');
    expect(e({ load: '0' })).toBe('The load must be 0.001 to 1000000 Ω.');
    expect(e({ cells: '10' })).toBe('That is 3.8 V for each cell. A cell has 0.3 to 1.5 V; check the voltage and the number of cells.');
    expect(e({ voc: '18', beta: '-1', temp: '100', n: '2', sun: '10' })).toBe('With so little sun and so much heat this model gives no voltage.');
  });
});
