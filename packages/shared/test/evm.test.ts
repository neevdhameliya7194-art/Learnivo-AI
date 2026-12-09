import { describe, expect, it } from 'vitest';
import { parseEvm, showEvm, solveEvm } from '../src/evm';

describe('earned value management', () => {
  it('a project behind schedule and over budget', () => {
    const r = solveEvm({ bac: 100000, planned: 50, done: 40, ac: 45000 });
    expect(r.answer).toBe('SPI = 0.8, CPI = 0.8889: behind schedule, over budget');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Planned value: PV = planned % × BAC = 50% × 100,000 = 50,000',
      'Earned value: EV = % complete × BAC = 40% × 100,000 = 40,000',
      'Schedule variance: SV = EV − PV = 40,000 − 50,000 = −10,000, so the project is behind schedule.',
      'Cost variance: CV = EV − AC = 40,000 − 45,000 = −5,000, so the project is over budget.',
      'Schedule performance index: SPI = EV/PV = 40,000/50,000 = 0.8: work is being done at 80% of the planned rate.',
      'Cost performance index: CPI = EV/AC = 40,000/45,000 = 0.8889: each unit of money spent earns 0.8889 of planned work.',
      'Estimate at completion, if spending continues at this rate: EAC = BAC/CPI = 100,000/0.8889 = 112,500',
      'Estimate to complete: ETC = EAC − AC = 112,500 − 45,000 = 67,500',
      'Variance at completion: VAC = BAC − EAC = 100,000 − 112,500 = −12,500 (an overrun)',
    ]);
  });

  it('ahead and under budget, exactly on plan, and nothing earned yet', () => {
    const good = solveEvm({ bac: 200000, planned: 30, done: 35, ac: 60000 });
    expect(good.answer).toBe('SPI = 1.167, CPI = 1.167: ahead of schedule, under budget');
    expect(good.lines[8]!.text).toBe('Variance at completion: VAC = BAC − EAC = 200,000 − 171,429 = 28,571 (a saving)');
    const exact = solveEvm({ bac: 80000, planned: 25, done: 25, ac: 20000 });
    expect(exact.answer).toBe('SPI = 1, CPI = 1: on schedule, on budget');
    expect(exact.vac).toBe(0);
    const none = solveEvm({ bac: 50000, planned: 20, done: 0, ac: 5000 });
    expect(none.eac).toBeUndefined();
    expect(none.lines.at(-1)!.text).toBe('No work has been earned yet, so CPI is 0 and the cost at completion cannot be forecast from it.');
  });

  it('the identities between the measures hold', () => {
    for (const [bac, planned, done, ac] of [[100000, 50, 40, 45000], [5000, 10, 90, 4000], [750, 80, 20, 900], [1e6, 33, 33, 250000]] as const) {
      const r = solveEvm({ bac, planned, done, ac });
      expect(r.sv).toBeCloseTo(r.ev - r.pv, 6);
      expect(r.eac! * r.cpi).toBeCloseTo(bac, 6);
      expect(r.etc! + ac).toBeCloseTo(r.eac!, 6);
      expect(r.vac! + r.eac!).toBeCloseTo(bac, 6);
      expect(r.cpi >= 1).toBe(r.cv >= 0);
      expect(r.spi >= 1).toBe(r.sv >= 0);
    }
  });

  it('parsing and mistakes', () => {
    expect(parseEvm('200,000', '30%', '35', '60000').values).toEqual({ bac: 200000, planned: 30, done: 35, ac: 60000 });
    expect(parseEvm('', '50', '40', '45000').error).toBe('Type the total budget (budget at completion).');
    expect(parseEvm('0', '50', '40', '45000').error).toBe('The budget must be more than 0.');
    expect(parseEvm('100000', '0', '40', '45000').error).toBe('Planned progress must be more than 0% and at most 100%.');
    expect(parseEvm('100000', 'x', '40', '45000').error).toBe('Planned progress: "x" is not a number of 0 or more.');
    expect(parseEvm('100000', '50', '140', '45000').error).toBe('Actual progress cannot be more than 100%.');
    expect(parseEvm('100000', '50', '', '45000').error).toBe('Type the actual progress in per cent.');
    expect(parseEvm('100000', '50', '40', '0').error).toBe('The actual cost must be more than 0.');
    expect([showEvm(-12500), showEvm(0.88888), showEvm(171428.57), showEvm(0)]).toEqual(['−12,500', '0.8889', '171,429', '0']);
  });
});
