import { describe, expect, it } from 'vitest';
import { PEUKERT_EXAMPLES, parsePeukert, peukertClock, peukertTime, solvePeukert } from '../src/peukert';

const base = PEUKERT_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parsePeukert({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solvePeukert(p.values);
};

describe('Peukert’s law', () => {
  it('150 Ah over 20 hours, with a 50 A load', () => {
    const r = run({});
    expect(r.rated).toBe(7.5);
    expect(r.time).toBeCloseTo(20 * 0.15 ** 1.2, 12);
    expect(r.answer).toBe('The load runs for about 2 h 3 min. Dividing Ah by A would say 3 h.');
    expect(r.delivered).toBeCloseTo(50 * r.time, 12);
  });

  it('at the rated current the rating holds, and with k = 1 it is plain division', () => {
    for (const k of [1, 1.1, 1.3, 1.6]) expect(peukertTime(100, 20, 5, k)).toBeCloseTo(20, 12);
    expect(peukertTime(100, 20, 25, 1)).toBeCloseTo(4, 12);
    expect(run({ k: '1' }).answer).toBe('The load runs for about 3 h. Dividing Ah by A gives the same here.');
  });

  it('I^k · t is the same for every current', () => {
    const want = 7.5 ** 1.2 * 20;
    for (const i of [2, 7.5, 20, 90, 300]) expect(i ** 1.2 * peukertTime(150, 20, i, 1.2)).toBeCloseTo(want, 8);
  });

  it('two in parallel last more than twice as long, by 2^k', () => {
    expect(run({ count: '2' }).time / run({}).time).toBeCloseTo(2 ** 1.2, 12);
    expect(run({ count: '2' }).answer).toBe('The load runs for about 4 h 43 min. Dividing Ah by A would say 6 h.');
    expect(run({ current: '5' }).gentle).toBe(true);
    expect(run({}).gentle).toBe(false);
  });

  it('times in words', () => {
    expect([0.001, 0.5, 1, 2.5, 1.9999].map(peukertClock)).toEqual(['under 1 min', '30 min', '1 h', '2 h 30 min', '2 h']);
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parsePeukert({ ...base, ...t }).error;
    expect(bad({ capacity: '0' })).toBe('The rated capacity is from 1 to 2000 Ah.');
    expect(bad({ hours: '0.5' })).toBe('The rating is for 1 to 100 hours. Most lead–acid batteries use 10 or 20.');
    expect(bad({ k: '2' })).toBe('Peukert’s exponent is from 1 to 1.6.');
    expect(bad({ count: '1.5' })).toBe('The number of batteries is a whole number from 1 to 10.');
    expect(bad({ current: '500' })).toBe('The current must be above 0 and at most 450 A here.');
    expect(bad({ current: '1' })).toBe('Use at least 1.5 A. The law does not hold for a tiny load.');
  });
});
