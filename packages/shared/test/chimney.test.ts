import { describe, expect, it } from 'vitest';
import { CHIMNEY_EXAMPLES, chimneyFlow, parseChimney, solveChimney, type ChimneyFields } from '../src/chimney';

const base = CHIMNEY_EXAMPLES[0]!.fields;
const run = (f: Partial<ChimneyFields> = {}) => {
  const p = parseChimney({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveChimney(p.values);
};
const err = (f: Partial<ChimneyFields>) => parseChimney({ ...base, ...f }).error;

describe('Chimney draught', () => {
  it('worked by hand: H = 40 m, 300.15 K and 573.15 K, m = 18', () => {
    const r = run({ loss: '0' });
    // 353 × 40 × (1/300.15 − 19/(18 × 573.15)) = 14120 × (0.00333167 − 0.00184168)
    expect(r.draught).toBeCloseTo(21.0386, 3);
    expect(r.column).toBeCloseTo(40 * ((18 * 573.15) / (19 * 300.15) - 1), 9);
    expect(r.speed).toBeCloseTo(Math.sqrt(2 * 9.81 * 32.3621), 3);
  });

  it('353 is the density of air times its temperature at one atmosphere', () => {
    expect(101325 / 287.05).toBeCloseTo(353, 0);
    expect(run({ air: '0' }).airDensity).toBeCloseTo(1.2923, 3);
  });

  it('the draught is the difference in weight of the two columns, and the speed follows from energy', () => {
    for (const gas of ['120', '250', '500']) {
      const r = run({ gas, loss: '0' });
      expect(r.pascals).toBeCloseTo(40 * 9.81 * (r.airDensity - r.gasDensity), 9);
      expect((r.gasDensity * r.speed ** 2) / 2).toBeCloseTo(r.pascals, 9);
      // The diameter carries exactly the gas that the fuel makes.
      expect(((Math.PI * r.diameter ** 2) / 4) * r.speed * r.gasDensity).toBeCloseTo((1000 * 19) / 3600, 9);
    }
  });

  it('a search over all temperatures finds the greatest flow where the formula says', () => {
    for (const [air, ratio] of [[27, 18], [-10, 12], [45, 30]] as const) {
      const r = run({ air: String(air), ratio: String(ratio) });
      let [top, at] = [0, 0];
      for (let g = 60; g <= 800; g += 0.05) {
        const s = run2(g, air, ratio);
        if (s > top) [top, at] = [s, g];
      }
      expect(Math.abs(at - r.best)).toBeLessThan(0.5);
      expect(chimneyFlow(r.best, air, ratio)).toBeCloseTo(1, 12);
      for (const g of [150, 300, 700]) expect(chimneyFlow(g, air, ratio)).toBeCloseTo(run2(g, air, ratio) / top, 5);
    }
  });

  it('losses slow the gas down and need a wider chimney; very little heat becomes draught', () => {
    const [a, b] = [run({ loss: '0' }), run({ loss: '75' })];
    expect(b.speed).toBeCloseTo(a.speed / 2, 9);
    expect(b.diameter).toBeCloseTo(a.diameter * Math.SQRT2, 9);
    expect(a.efficiency).toBeGreaterThan(0);
    expect(run({ height: '300' }).efficiency).toBeLessThan(2);
  });

  it('clear mistakes', () => {
    expect(err({ height: '2' })).toBe('The height must be a number from 5 to 300 m.');
    expect(err({ air: '60' })).toBe('The air temperature must be a number from −20 to 50 °C.');
    expect(err({ loss: 'x' })).toBe('The loss must be a number from 0 to 90 %.');
    expect(err({ gas: '45' })).toBe('There is no useful draught: the gases must be at least 49 °C here to be clearly lighter than the air.');
  });
});

/** Flow per area from the densities, without the short formula. */
function run2(gas: number, air: number, ratio: number) {
  const a = 353 / (air + 273.15);
  const g = (353 * (ratio + 1)) / (ratio * (gas + 273.15));
  return a > g ? Math.sqrt(2 * 9.81 * g * (a - g)) : 0;
}
