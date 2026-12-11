import { describe, expect, it } from 'vitest';
import { IC_DRIVERS, IC_NOMINAL, IC_RATINGS, parseICocomo, solveICocomo, type IcDriverId, type IcRating } from '../src/icocomo';
import { cocomo } from '../src/swmetrics';

const solve = (kloc: number, mode: 'organic' | 'semidetached' | 'embedded', changes: Partial<Record<IcDriverId, IcRating>> = {}) => {
  const p = parseICocomo(String(kloc), mode, { ...IC_NOMINAL, ...changes });
  expect(p.error).toBeUndefined();
  return solveICocomo(p.values!);
};

describe('intermediate COCOMO', () => {
  it('all drivers nominal: EAF 1 and the nominal equation', () => {
    const r = solve(32, 'organic');
    expect(r.eaf).toBe(1);
    expect(r.effort).toBeCloseTo(3.2 * Math.pow(32, 1.05), 10);
    expect(r.lines[1]).toBe('EAF = 1: every cost driver is nominal.');
    // Same schedule equation as basic COCOMO, applied to the intermediate effort.
    expect(r.tdev).toBeCloseTo(2.5 * Math.pow(r.effort, 0.38), 10);
  });
  it('a worked embedded project', () => {
    const r = solve(10, 'embedded', { RELY: 'VH', CPLX: 'H', ACAP: 'H', TOOL: 'L' });
    expect(r.eaf).toBeCloseTo(1.4 * 1.15 * 0.86 * 1.1, 12);
    expect(r.nominal).toBeCloseTo(2.8 * Math.pow(10, 1.2), 10);
    expect(r.answer).toBe('Effort 67.59 person-months over 9.627 months (EAF 1.523)');
    expect(r.lines[1]).toBe('EAF = RELY VH 1.4 × CPLX H 1.15 × ACAP H 0.86 × TOOL L 1.1 = 1.523');
  });
  it('the table: nominal is 1, defined cells only, and drivers move effort the expected way', () => {
    for (const d of IC_DRIVERS) {
      expect(d.m[2]).toBe(1);
      const defined = d.m.filter((x): x is number => x !== null);
      const up = ['ACAP', 'AEXP', 'PCAP', 'VEXP', 'LEXP', 'MODP', 'TOOL'].includes(d.id);
      // Capability and practice drivers fall as the rating rises; product and computer drivers rise.
      if (d.id !== 'SCED') for (let i = 1; i < defined.length; i++) expect(up ? defined[i]! < defined[i - 1]! : defined[i]! > defined[i - 1]!).toBe(true);
    }
    // SCED: both a compressed and a stretched schedule cost more than nominal.
    const sced = IC_DRIVERS.find((d) => d.id === 'SCED')!.m;
    expect(Math.min(...sced.filter((x): x is number => x !== null))).toBe(1);
  });
  it('EAF is the product of the chosen multipliers for random ratings', () => {
    let seed = 3;
    const rnd = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let i = 0; i < 200; i++) {
      const ratings = { ...IC_NOMINAL };
      let product = 1;
      for (const d of IC_DRIVERS) {
        const options = IC_RATINGS.filter((_, k) => d.m[k] !== null);
        const pick = options[rnd(options.length)]!;
        ratings[d.id] = pick.id;
        product *= d.m[IC_RATINGS.indexOf(pick)]!;
      }
      const kloc = 1 + rnd(500);
      const r = solveICocomo(parseICocomo(String(kloc), 'semidetached', ratings).values!);
      expect(r.eaf).toBeCloseTo(product, 12);
      expect(r.effort).toBeCloseTo(3 * Math.pow(kloc, 1.12) * product, 6);
      expect(r.staff * r.tdev).toBeCloseTo(r.effort, 8);
    }
  });
  it('intermediate nominal effort is higher than basic COCOMO for organic projects (a = 3.2 against 2.4)', () => {
    expect(solve(50, 'organic').effort / cocomo(50, 'organic').effort).toBeCloseTo(3.2 / 2.4, 10);
  });
});

describe('parseICocomo errors', () => {
  it('names every mistake', () => {
    expect(parseICocomo('', 'organic', IC_NOMINAL).error).toBe('Type the size in KLOC (thousands of lines of code).');
    expect(parseICocomo('ten', 'organic', IC_NOMINAL).error).toBe('"ten" is not a number (the size in KLOC).');
    expect(parseICocomo('0', 'organic', IC_NOMINAL).error).toBe('The size must be more than 0 KLOC.');
    expect(parseICocomo('20000', 'organic', IC_NOMINAL).error).toBe('Use a size of at most 10,000 KLOC.');
    expect(parseICocomo('10', 'organic', { ...IC_NOMINAL, TIME: 'L' }).error).toBe('TIME (execution time constraint) has no low rating in the table.');
    expect(parseICocomo('10', 'organic', { ...IC_NOMINAL, LEXP: 'VH' }).error).toBe('LEXP (language experience) has no very high rating in the table.');
  });
});
