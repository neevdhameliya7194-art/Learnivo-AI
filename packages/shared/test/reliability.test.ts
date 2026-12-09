import { describe, expect, it } from 'vitest';
import { REL_LAYOUTS, parseRel, showPercent, showRel, solveRel } from '../src/reliability';

describe('reliability and availability', () => {
  it('one unit with a mission time', () => {
    const r = solveRel({ mtbf: 1000, mttr: 10, mission: 100, units: 1, layout: 'series' });
    expect(r.answer).toBe('Availability = 99.01% (about 86.73 h down a year)');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Availability of one unit: A = MTBF/(MTBF + MTTR) = 1000/(1000 + 10) = 99.01%',
      'Expected downtime of one unit: (1 − A) × 8760 h = 86.73 h a year',
      'Failure rate: λ = 1/MTBF = 0.001 failures an hour',
      'Reliability of one unit over 100 h: R = e^(−λt) = e^(−0.1) = 0.9048, so the chance of at least one failure is 9.516%',
    ]);
    expect(r.availability).toBeCloseTo(1000 / 1010, 12);
    expect(r.reliability).toBeCloseTo(Math.exp(-0.1), 12);
  });

  it('units in series are worse, units in parallel are better', () => {
    const series = solveRel({ mtbf: 1000, mttr: 10, mission: 100, units: 3, layout: 'series' });
    expect(series.answer).toBe('System availability = 97.06% (about 257.6 h down a year)');
    expect(series.lines.slice(4).map((l) => l.text)).toEqual([
      '3 units in series, all needed: A(system) = A^3 = 97.06%',
      'Expected downtime of the system: (1 − A(system)) × 8760 h = 257.6 h a year',
      'System reliability over 100 h: R(system) = R^3 = 0.7408',
    ]);
    const parallel = solveRel({ mtbf: 1000, mttr: 10, mission: 100, units: 2, layout: 'parallel' });
    expect(parallel.answer).toBe('System availability = 99.9902% (about 0.8587 h down a year)');
    expect(parallel.lines.slice(4).map((l) => l.text)).toEqual([
      '2 units in parallel, one is enough: A(system) = 1 − (1 − A)^2 = 99.9902%',
      'Expected downtime of the system: (1 − A(system)) × 8760 h = 0.8587 h a year',
      'System reliability over 100 h with no repair: R(system) = 1 − (1 − R)^2 = 0.9909',
    ]);
    expect(series.systemAvailability).toBeLessThan(series.availability);
    expect(parallel.systemAvailability).toBeGreaterThan(parallel.availability);
  });

  it('no mission time leaves the reliability lines out', () => {
    const r = solveRel({ mtbf: 500, mttr: 4, units: 2, layout: 'parallel' });
    expect(r.answer).toBe('System availability = 99.9937% (about 0.5518 h down a year)');
    expect(r.lines.map((l) => l.id)).toEqual(['avail', 'down', 'rate', 'system', 'sysdown']);
    expect(r.reliability).toBeUndefined();
    expect(r.systemReliability).toBeUndefined();
  });

  it('availability stays between 0 and 1 and rises with MTBF', () => {
    let last = 0;
    for (const mtbf of [1, 10, 100, 1000, 1e6]) {
      const a = solveRel({ mtbf, mttr: 5, units: 1, layout: 'series' }).availability;
      expect(a).toBeGreaterThan(last);
      expect(a).toBeLessThan(1);
      last = a;
    }
  });

  it('percentages keep the digits that matter', () => {
    expect([0.5, 0.99, 0.999902, 1, 0.9048, 0.99999999999].map(showPercent)).toEqual(['50%', '99%', '99.9902%', '100%', '90.48%', 'more than 99.999999%']);
    expect(showRel(0.0001142)).toBe('0.0001142');
    expect(showRel(0.00001)).toBe('1 × 10^−5');
    expect(solveRel({ mtbf: 8760, mttr: 1, units: 1, layout: 'series' }).answer).toBe('Availability = 99.989% (about 0.9999 h down a year)');
  });

  it('parsing and mistakes', () => {
    expect(parseRel('1,000', '10', '', '1', 'series').values).toEqual({ mtbf: 1000, mttr: 10, mission: undefined, units: 1, layout: 'series' });
    expect(parseRel('', '10', '', '1', 'series').error).toBe('Type the MTBF in hours.');
    expect(parseRel('1000', 'abc', '', '1', 'series').error).toBe('MTTR: "abc" is not a positive number.');
    expect(parseRel('1000', '0', '', '1', 'series').error).toBe('MTTR must be more than 0 hours.');
    expect(parseRel('1000', '10', '0', '1', 'series').error).toBe('Mission time must be more than 0 hours, or leave it empty.');
    expect(parseRel('1000', '10', '', '2.5', 'series').error).toBe('Number of units: "2.5" is not a whole number.');
    expect(parseRel('1000', '10', '', '21', 'series').error).toBe('Number of units must be from 1 to 20.');
    expect(parseRel('1000', '10', '', '', 'series').error).toBe('Type the number of units (1 for a single unit).');
    expect(REL_LAYOUTS.map((l) => l.id)).toEqual(['series', 'parallel']);
  });
});
