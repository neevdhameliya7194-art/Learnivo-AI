import { describe, expect, it } from 'vitest';
import { CLKDIV_EXAMPLES, parseClkDiv, solveClkDiv } from '../src/clkdiv';

const run = (t: Partial<{ mhz: string; n: string; duty: string }>) => {
  const p = parseClkDiv({ ...CLKDIV_EXAMPLES[0]!, ...t });
  if (!p.values) throw new Error(p.error);
  return solveClkDiv(p.values);
};

describe('clock divider', () => {
  it('divide by 5 with half high needs the falling edge', () => {
    const r = run({});
    expect(r.answer).toBe('100 MHz ÷ 5 = 20 MHz, high for 2.5 of every 5 cycles: a duty cycle of 50%.');
    expect([r.gate, r.high, r.bits]).toEqual(['or', 2, 3]);
    expect(r.out.slice(0, 10)).toEqual([1, 1, 1, 1, 1, 0, 0, 0, 0, 0]);
  });

  it('even divisions need one edge only, short pulses an AND', () => {
    expect(run({ n: '6' }).gate).toBe('none');
    const r = run({ mhz: '50', n: '4', duty: '12.5' });
    expect(r.gate).toBe('and');
    expect(r.out.slice(0, 8)).toEqual([0, 1, 0, 0, 0, 0, 0, 0]);
    expect(run({ n: '3', duty: '40' }).answer).toBe('100 MHz ÷ 3 = 33.33 MHz, high for 1 of every 3 cycles: a duty cycle of 33.33%, the nearest to 40%.');
  });

  it('one clean pulse of the right length per period, for every n and duty', () => {
    for (let n = 2; n <= 12; n++)
      for (let h = 1; h < 2 * n; h++) {
        const r = solveClkDiv({ mhz: 1, n, duty: (100 * h) / (2 * n) });
        expect(r.halves).toBe(h);
        expect(r.out.slice(0, 2 * n)).toEqual(r.out.slice(2 * n));
        expect(r.out.slice(0, 2 * n).reduce((x, y) => x + y, 0)).toBe(h);
        const rises = r.out.filter((v, i) => v === 1 && r.out[(i + r.out.length - 1) % r.out.length] === 0).length;
        expect(rises).toBe(2);
        // A changes on rising edges only, B on falling edges only.
        r.a.forEach((v, i) => i % 2 === 1 && expect(v).toBe(r.a[i - 1]));
        r.b.forEach((v, i) => i > 0 && i % 2 === 0 && expect(v).toBe(r.b[i - 1]));
      }
  });

  it('clear mistakes', () => {
    const bad = (t: object) => parseClkDiv({ ...CLKDIV_EXAMPLES[0]!, ...t }).error;
    expect(bad({ mhz: '0' })).toBe('The input clock is from 0.001 to 5000 MHz.');
    expect(bad({ n: '2.5' })).toBe('Divide by a whole number from 2 to 12.');
    expect(bad({ duty: '100' })).toBe('The duty cycle is between 0 and 100%, without the ends.');
  });
});
