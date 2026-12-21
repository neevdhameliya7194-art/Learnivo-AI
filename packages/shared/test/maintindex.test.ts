import { describe, expect, it } from 'vitest';
import { maintIndex, parseMaintIndex, solveMaintIndex } from '../src/maintindex';

const run = (v: string, g: string, loc: string) => {
  const p = parseMaintIndex(v, g, loc);
  if (!p.values) throw new Error(p.error);
  return solveMaintIndex(p.values);
};

describe('Maintainability index', () => {
  it('works a mid-sized module by hand', () => {
    const x = run('1500', '12', '200');
    // 5.2 ln 1500 = 38.029, 0.23 × 12 = 2.76, 16.2 ln 200 = 85.833.
    expect(x.terms.map((t) => Number((-t.value).toFixed(3)))).toEqual([38.029, 2.76, 85.833]);
    expect(x.mi).toBeCloseTo(44.3785, 4);
    expect(x.band).toBe('difficult');
    expect(x.scaled).toBeCloseTo(25.952, 3);
    expect(x.vsBand).toBe('green');
    expect(x.answer).toBe("MI = 171 − 38.03 − 2.76 − 85.83 = 44.38: difficult to maintain (below 65). On Visual Studio's 0–100 scale it is 25.95, green.");
    expect(x.locFor65).toBeCloseTo(55.99, 1);
    expect(x.locFor85).toBeCloseTo(16.29, 1);
  });

  it('rates a small function highly and clamps a huge module at 0 on the 0–100 scale', () => {
    const small = run('100', '2', '10');
    expect(small.mi).toBeCloseTo(109.29, 2);
    expect(small.band).toBe('high');
    const huge = run('50,000', '80', '3000');
    expect(huge.mi).toBeCloseTo(-33.37, 2);
    expect(huge.scaled).toBe(0);
    expect(huge.vsBand).toBe('red');
    expect(huge.answer).toContain('= −33.37: difficult to maintain');
    expect(huge.locFor65).toBeCloseTo(6.92, 2);
    expect(run('50000', '500', '3000').locFor65).toBeNull();
  });

  it('places the band edges exactly at 65 and 85, and Visual Studio edges at 10 and 20', () => {
    const at = (target: number) => solveMaintIndex({ volume: 1000, complexity: 5, loc: Math.exp((171 - 5.2 * Math.log(1000) - 0.23 * 5 - target) / 16.2) });
    expect(at(85.0001).band).toBe('high');
    expect(at(84.9999).band).toBe('moderate');
    expect(at(65.0001).band).toBe('moderate');
    expect(at(64.9999).band).toBe('difficult');
    expect(at(20 * 1.71 + 0.001).vsBand).toBe('green');
    expect(at(20 * 1.71 - 0.001).vsBand).toBe('yellow');
    expect(at(10 * 1.71 - 0.001).vsBand).toBe('red');
  });

  it('falls as any metric grows, and the LOC targets solve the formula back', () => {
    let seed = 3;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let k = 0; k < 300; k++) {
      const v = 10 + rnd() * 20000;
      const g = 1 + Math.floor(rnd() * 60);
      const loc = 1 + Math.floor(rnd() * 2000);
      const base = maintIndex(v, g, loc);
      expect(maintIndex(v * 1.5, g, loc)).toBeLessThan(base);
      expect(maintIndex(v, g + 1, loc)).toBeLessThan(base);
      expect(maintIndex(v, g, loc + 10)).toBeLessThan(base);
      const x = solveMaintIndex({ volume: v, complexity: g, loc });
      const sum = 171 + x.terms.reduce((s, t) => s + t.value, 0);
      expect(sum).toBeCloseTo(x.mi, 9);
      if (x.locFor65 !== null) expect(maintIndex(v, g, x.locFor65)).toBeCloseTo(65, 9);
      if (x.locFor85 !== null) expect(maintIndex(v, g, x.locFor85)).toBeCloseTo(85, 9);
    }
  });

  it('rejects every kind of bad input with a friendly message', () => {
    expect(parseMaintIndex('0', '1', '1').error).toBe('Halstead volume must be a number above 0, up to 10,000,000.');
    expect(parseMaintIndex('-5', '1', '1').error).toBe('Halstead volume must be a number above 0, up to 10,000,000.');
    expect(parseMaintIndex('20000000', '1', '1').error).toBe('Halstead volume must be a number above 0, up to 10,000,000.');
    expect(parseMaintIndex('abc', '1', '1').error).toBe('Halstead volume must be a number above 0, up to 10,000,000.');
    expect(parseMaintIndex('10', '0', '1').error).toBe('Cyclomatic complexity must be a whole number from 1 to 10,000.');
    expect(parseMaintIndex('10', '2.5', '1').error).toBe('Cyclomatic complexity must be a whole number from 1 to 10,000.');
    expect(parseMaintIndex('10', '10001', '1').error).toBe('Cyclomatic complexity must be a whole number from 1 to 10,000.');
    expect(parseMaintIndex('10', '1', '').error).toBe('Lines of code must be a whole number from 1 to 1,000,000.');
    expect(parseMaintIndex('10', '1', '12.5').error).toBe('Lines of code must be a whole number from 1 to 1,000,000.');
    expect(parseMaintIndex('10.5', '3', '1,200').values).toEqual({ volume: 10.5, complexity: 3, loc: 1200 });
  });
});
