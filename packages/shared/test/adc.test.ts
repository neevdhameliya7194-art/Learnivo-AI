import { describe, expect, it } from 'vitest';
import { adcTime, adcVolts, parseAdc, solveAdc } from '../src/adc';

const run = (...a: Parameters<typeof parseAdc>) => {
  const p = parseAdc(...a);
  if (!p.values) throw new Error(p.error);
  return solveAdc(p.values);
};

describe('Successive-approximation ADC', () => {
  it('converts 3.3 V with an 8-bit, 5 V converter (textbook)', () => {
    const r = run('8', '5', '3.3', '1000');
    expect(r.lsb).toBeCloseTo(0.01953125, 12);
    expect(r.code).toBe(168);
    expect(r.binary).toBe('10101000');
    expect(r.vout).toBeCloseTo(3.28125, 12);
    expect(r.error).toBeCloseTo(0.01875, 12);
    expect(r.steps.map((s) => s.keep)).toEqual([true, false, true, false, true, false, false, false]);
    expect(r.steps[0]!.note).toBe('Bit 7 (worth 2.5 V): try 10000000, the DAC gives 2.5 V. Vin = 3.3 V ≥ 2.5 V, so keep the 1.');
    expect(r.steps[1]!.note).toBe('Bit 6 (worth 1.25 V): try 11000000, the DAC gives 3.75 V. Vin = 3.3 V < 3.75 V, so clear it to 0.');
    expect(r.answer).toBe('Vin = 3.3 V gives code 168 (10101000), which stands for 3.281 V. Quantisation error 18.75 mV, with one LSB = 19.53 mV. The conversion takes 8 clocks = 8 µs.');
    expect(r.counterWorstClocks).toBe(255);
    expect(r.flashComparators).toBe(255);
    expect(r.fullScale).toBeCloseTo(4.98046875, 12);
    expect(r.resolutionPct).toBeCloseTo(0.390625, 12);
  });

  it('a 4-bit, 10 V converter matches the hand working', () => {
    const r = run('4', '10', '6.8', '100');
    // LSB 0.625 V; 6.8 / 0.625 = 10.88 → 1010.
    expect(r.steps.map((s) => s.trial)).toEqual([8, 12, 10, 11]);
    expect(r.code).toBe(10);
    expect(r.binary).toBe('1010');
    expect(r.vout).toBe(6.25);
    expect(r.sarTime).toBeCloseTo(4e-5, 15);
    expect(adcTime(r.sarTime)).toBe('40 µs');
  });

  it('agrees with the largest code whose DAC voltage does not exceed Vin, on random inputs', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const bits = 1 + Math.floor(rnd() * 12);
      const vref = [1, 2.5, 3.3, 5, 10, 12][Math.floor(rnd() * 6)]!;
      const vin = Number((rnd() * vref).toFixed(4));
      const r = run(String(bits), String(vref), String(vin), '500');
      const lsb = vref / 2 ** bits;
      let best = 0;
      for (let c = 0; c < 2 ** bits; c++) if (c * lsb <= vin) best = c;
      expect(r.code).toBe(best);
      expect(r.error).toBeGreaterThanOrEqual(-1e-12);
      expect(r.error).toBeLessThan(lsb + 1e-12);
      expect(r.steps).toHaveLength(bits);
      // Every trial is the previous register with one more bit set.
      let prev = 0;
      for (const s of r.steps) {
        expect(s.trial).toBe(prev | (1 << s.bit));
        prev = s.code;
      }
    }
  });

  it('edges: 0 V, full scale and a 1-bit converter', () => {
    expect(run('8', '5', '0', '1000').code).toBe(0);
    expect(run('8', '5', '0', '1000').answer).toContain('Quantisation error 0 V');
    const full = run('8', '5', '5', '1000');
    expect(full.code).toBe(255);
    expect(full.error).toBeCloseTo(0.01953125, 12);
    const one = run('1', '5', '2.5', '1');
    expect(one.binary).toBe('1');
    expect(one.answer).toBe('Vin = 2.5 V gives code 1 (1), which stands for 2.5 V. Quantisation error 0 V, with one LSB = 2.5 V. The conversion takes 1 clock = 1 ms.');
    expect(run('12', '5', '1', '1000').lsb).toBeCloseTo(5 / 4096, 15);
    expect(run('8', '5', '−0', '1000').code).toBe(0);
  });

  it('shows extra figures when 4 would hide the difference', () => {
    const r = run('10', '3.3', '1.234', '2000');
    expect(r.code).toBe(382);
    expect(r.steps.at(-1)!.note).toBe('Bit 0 (worth 3.223 mV): try 0101111111, the DAC gives 1.234 V. Vin = 1.234 V < 1.2343 V, so clear it to 0.');
  });

  it('formats volts and times', () => {
    expect(adcVolts(0.0012207)).toBe('1.221 mV');
    expect(adcVolts(-0.5)).toBe('−500 mV');
    expect(adcVolts(12)).toBe('12 V');
    expect(adcTime(5e-7)).toBe('500 ns');
    expect(adcTime(0.002)).toBe('2 ms');
    expect(adcTime(3)).toBe('3 s');
  });

  it('clear mistakes', () => {
    expect(parseAdc('0', '5', '1', '1000').error).toBe('The ADC has 1 to 12 bits (a whole number).');
    expect(parseAdc('8.5', '5', '1', '1000').error).toBe('The ADC has 1 to 12 bits (a whole number).');
    expect(parseAdc('13', '5', '1', '1000').error).toBe('The ADC has 1 to 12 bits (a whole number).');
    expect(parseAdc('8', '0', '1', '1000').error).toBe('Vref must be a number above 0 and at most 100 V.');
    expect(parseAdc('8', '', '1', '1000').error).toBe('Vref must be a number above 0 and at most 100 V.');
    expect(parseAdc('8', '5', 'abc', '1000').error).toBe('Vin must be a number of volts, such as 3.3.');
    expect(parseAdc('8', '5', '', '1000').error).toBe('Vin must be a number of volts, such as 3.3.');
    expect(parseAdc('8', '5', '6', '1000').error).toBe('Vin must be between 0 and Vref (5 V).');
    expect(parseAdc('8', '5', '−1', '1000').error).toBe('Vin must be between 0 and Vref (5 V).');
    expect(parseAdc('8', '5', '1', '0').error).toBe('The clock must be a number above 0 and at most 100000 kHz.');
    expect(parseAdc('8', '5', '1', '200000').error).toBe('The clock must be a number above 0 and at most 100000 kHz.');
  });
});
