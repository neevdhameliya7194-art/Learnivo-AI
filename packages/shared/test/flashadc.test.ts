import { describe, expect, it } from 'vitest';
import { FLASHADC_EXAMPLES, fmtFlashAdc, parseFlashAdc, solveFlashAdc } from '../src/flashadc';

const run = (...a: Parameters<typeof parseFlashAdc>) => {
  const p = parseFlashAdc(...a);
  if (!p.values) throw new Error(p.error);
  return solveFlashAdc(p.values);
};

describe('Flash ADC', () => {
  it('3 bits over 8 V: seven comparators at 1 V to 7 V', () => {
    const r = run('3', '8', '5.3', '');
    expect(r.comparators.map((x) => x.threshold)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(r).toMatchObject({ lsb: 1, thermometer: '0011111', code: 5, binary: '101', from: 5, to: 6, bubble: false });
    expect(r.error).toBeCloseTo(-0.2, 12);
    expect(r.answer).toBe('5.3 V becomes 101 (5): 5 of the 7 comparators should read 1, and one step is 1 V.');
  });

  it('a bubble: the two encoders disagree', () => {
    const r = run('3', '8', '5.3', '3');
    expect(r).toMatchObject({ thermometer: '0011011', bubble: true, priorityCode: 5, countCode: 4 });
    expect(r.answer).toContain('a priority encoder gives 101 (5) and counting the 1s gives 100 (4).');
    // A false 1 at the top fools the priority encoder badly, the ones counter by one step.
    expect(run('3', '8', '2.5', '7')).toMatchObject({ code: 2, priorityCode: 7, countCode: 3, bubble: true });
  });

  it('a wrong comparator at the edge of the column leaves no bubble', () => {
    const r = run('3', '8', '5.3', '5');
    expect(r).toMatchObject({ bubble: false, priorityCode: 4, countCode: 4 });
    expect(r.answer).toContain('nothing looks wrong, but both encoders give 100 (4).');
  });

  it('edges: an input exactly on a threshold, 0 and full scale', () => {
    expect(run('3', '0.8', '0.3', '').code).toBe(3);
    expect(run('3', '8', '0', '')).toMatchObject({ code: 0, thermometer: '0000000' });
    expect(run('4', '5', '5', '')).toMatchObject({ code: 15, binary: '1111' });
  });

  it('agrees with floor(Vin / LSB) for a fine sweep, and one error moves the ones count by exactly one', () => {
    for (let bits = 2; bits <= 4; bits++)
      for (let i = 0; i < 400; i++) {
        const vin = (i / 400) * 5;
        const top = 2 ** bits - 1;
        const r = solveFlashAdc({ bits, vref: 5, vin, wrong: [1 + (i % top)] });
        expect(r.code).toBe(Math.floor((i * 2 ** bits) / 400));
        expect(Math.abs(r.countCode - r.code)).toBe(1);
        // Highest comparator first, so a bubble is a 1 written just before a 0.
        expect(r.bubble).toBe(/10/.test(r.thermometer));
        expect(Math.abs(r.error)).toBeLessThanOrEqual(r.lsb / 2 + 1e-9);
      }
  });

  it('every example parses, numbers read well, and mistakes are clear', () => {
    for (const e of FLASHADC_EXAMPLES) expect(parseFlashAdc(e.bits, e.vref, e.vin, e.wrong).error).toBeUndefined();
    expect(fmtFlashAdc(-0.03125)).toBe('−0.03125');
    expect(parseFlashAdc('5', '8', '1', '').error).toBe('The number of bits is a whole number from 2 to 4.');
    expect(parseFlashAdc('3', '0', '0', '').error).toBe('The reference voltage is a number above 0 and at most 1000, such as 8.');
    expect(parseFlashAdc('3', '8', '9', '').error).toBe('The input voltage is a number from 0 to the reference voltage (8 V).');
    expect(parseFlashAdc('3', '8', '', '').error).toBe('The input voltage is a number from 0 to the reference voltage (8 V).');
    expect(parseFlashAdc('3', '8', '1', '8').error).toBe('"8" is not a comparator. They are numbered 1 to 7, lowest first.');
  });
});
