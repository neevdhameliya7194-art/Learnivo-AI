import { describe, expect, it } from 'vitest';
import { MCNEMAR_EXAMPLES, mcnemarBars, mcnemarTail, parseMcNemar, solveMcNemar } from '../src/mcnemar';

const base = MCNEMAR_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseMcNemar({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveMcNemar(p.values);
};

describe("McNemar's test", () => {
  it('5 against 20 changes', () => {
    const r = run({});
    expect([r.chi, r.corrected, r.before, r.after]).toEqual([9, 7.84, 0.35, 0.5]);
    expect(r.exactP).toBeCloseTo(0.004077, 6);
    expect(r.answer).toBe('A real change at the 5% level: exact p = 0.004077. Yes went from 35% to 50%.');
  });

  it('the published example with 121 and 59 changed pairs: χ² = 21.35', () => {
    const r = run({ a: '101', b: '121', c: '59', d: '33' });
    expect(r.chi).toBeCloseTo(21.3556, 3);
    expect(r.significant).toBe(true);
  });

  it('χ² tail against table values for 1 degree of freedom', () => {
    for (const [x, p] of [[2.7055, 0.1], [3.8415, 0.05], [6.6349, 0.01], [10.8276, 0.001]] as const) expect(mcnemarTail(x)).toBeCloseTo(p, 5);
    expect(mcnemarTail(0)).toBe(1);
  });

  it('exact p against listing every way the changes could fall', () => {
    for (let b = 0; b <= 12; b++)
      for (let c = b === 0 ? 1 : 0; b + c <= 12; c++) {
        const m = b + c;
        let asFar = 0;
        for (let mask = 0; mask < 1 << m; mask++) {
          const ones = mask.toString(2).replace(/0/g, '').length;
          if (Math.abs(2 * ones - m) >= Math.abs(b - c)) asFar++;
        }
        expect(run({ b: String(b), c: String(c) }).exactP).toBeCloseTo(asFar / 2 ** m, 10);
      }
  });

  it('pairs that did not change do not matter, and large counts stay finite', () => {
    expect(run({ a: '500', d: '0' }).exactP).toBe(run({ a: '0', d: '500' }).exactP);
    const r = run({ b: '500', c: '450' });
    expect(r.exactP).toBeGreaterThan(0.1);
    expect(r.exactP).toBeCloseTo(r.correctedP, 2);
    expect(run({ b: '4', c: '4' }).answer).toContain('No difference: as many pairs changed one way as the other (exact p = 1).');
  });

  it('the drawn bars hold nearly all of the chance and give the same p', () => {
    for (const m of [1, 8, 25, 200, 1000]) expect(mcnemarBars(m).reduce((s, x) => s + x.p, 0)).toBeGreaterThan(0.9999);
    expect(2 * mcnemarBars(8).filter((x) => x.k <= 1).reduce((s, x) => s + x.p, 0)).toBeCloseTo(0.0703125, 12);
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseMcNemar({ ...base, ...t }).error;
    expect(bad({ a: '-1' })).toBe('“Yes both times” is a whole number of pairs from 0 to 500.');
    expect(bad({ b: '1.5' })).toBe('“Yes, then no” is a whole number of pairs from 0 to 500.');
    expect(bad({ c: '501' })).toBe('“No, then yes” is a whole number of pairs from 0 to 500.');
    expect(bad({ d: '' })).toBe('“No both times” is a whole number of pairs from 0 to 500.');
    expect(bad({ b: '0', c: '0' })).toBe('No pair changed, so there is nothing to test.');
    expect(bad({ alpha: '5' })).toBe('The significance level is a number from 0.001 to 0.2, such as 0.05.');
  });
});
