import { describe, expect, it } from 'vitest';
import { parseSdadc, solveSdadc } from '../src/sigmadelta';

const run = (...a: Parameters<typeof parseSdadc>) => {
  const p = parseSdadc(...a);
  if (!p.values) throw new Error(p.error);
  return solveSdadc(p.values);
};
const bits = (r: ReturnType<typeof run>) => r.steps.map((s) => s.bit).join('');

describe('Sigma-delta converter', () => {
  it('known bit patterns: 0 alternates, half of Vref gives three 1s in four', () => {
    expect(bits(run('0', '1', '8'))).toBe('10101010');
    expect(bits(run('0.5', '1', '8'))).toBe('10111011');
    expect(run('0.5', '1', '8').answer).toBe('6 of 8 bits are 1, so the reading is 0.5 V for an input of 0.5 V: no error.');
    expect(bits(run('1', '1', '6'))).toBe('111111');
    expect(bits(run('-1', '1', '6'))).toBe('100000');
  });

  it('the first steps by hand', () => {
    const r = run('0.3', '1', '10');
    expect(r.steps.slice(0, 4).map((s) => s.after)).toEqual([-700, 600, -100, 1200]);
    expect(r.steps[0]!.note).toBe('Clock 1: the integrator is at 0 V, not below 0, so the bit is 1 and +Vref is taken away: 0 + 0.3 − 1 = −0.7 V. Average so far: 1 V.');
    expect(r.steps[1]!.note).toBe('Clock 2: the integrator is at −0.7 V, below 0, so the bit is 0 and Vref is added: −0.7 + 0.3 + 1 = 0.6 V. Average so far: 0 V.');
  });

  it('error = −s(N)/N and stays inside the bound, for many inputs', () => {
    for (let vin = -2500; vin <= 2500; vin += 37) {
      for (const clocks of [4, 7, 16, 33, 64]) {
        const r = solveSdadc({ vin, vref: 2500, clocks });
        expect(r.error).toBeCloseTo(-r.steps.at(-1)!.after / clocks, 8);
        expect(Math.abs(r.error)).toBeLessThanOrEqual(r.bound + 1e-9);
        for (const s of r.steps) expect(Math.abs(s.after)).toBeLessThanOrEqual(2500 + Math.abs(vin));
        // Independent closed form: the ones are a rounded-down ramp of slope p = (Vin + Vref) / 2Vref.
        r.steps.forEach((s, i) => expect(s.ones).toBe(Math.floor((i * (vin + 2500)) / 5000) + 1));
      }
    }
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseSdadc>) => parseSdadc(...a).error;
    expect(e('1', '0', '16')).toBe('The reference must be from 0.1 to 20 V, with at most 3 decimals.');
    expect(e('3', '2.5', '16')).toBe('The input must be from −2.5 to 2.5 V, with at most 3 decimals.');
    expect(e('0.12345', '2.5', '16')).toBe('The input must be from −2.5 to 2.5 V, with at most 3 decimals.');
    expect(e('1', '2.5', '65')).toBe('Use 4 to 64 clocks (a whole number).');
  });
});
