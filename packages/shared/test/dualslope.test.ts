import { describe, expect, it } from 'vitest';
import { parseDualSlope, solveDualSlope } from '../src/dualslope';

const base = { vin: '1.2', vref: '1', n1: '1000', clock: '50', rc: '10', hum: '0', humF: '50' };
const run = (f: Partial<typeof base>) => {
  const p = parseDualSlope({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveDualSlope(p.values);
};
const error = (f: Partial<typeof base>) => parseDualSlope({ ...base, ...f }).error;

describe('Dual-slope ADC', () => {
  it('by hand: 1.2 V against 1 V over 1000 pulses', () => {
    const r = run({});
    expect(r.count).toBe(1200);
    expect(r.t1).toBeCloseTo(0.02, 12);
    expect(r.t2).toBeCloseTo(0.024, 12);
    expect(r.peak).toBeCloseTo(2.4, 12);
    expect(r.answer).toBe('The counter stops at 1200 and shows 1.2 V. One conversion takes 44 ms.');
  });

  it('RC and the clock speed do not change the count', () => {
    for (const rc of ['8', '20', '400']) for (const clock of ['30', '50', '200']) expect(run({ rc, clock }).count).toBe(1200);
  });

  it('pulse by pulse: a simulated integrator and counter agree, for random converters', () => {
    let seed = 21;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    for (let t = 0; t < 300; t++) {
      const vref = rnd(0.5, 5);
      const input = { vin: rnd(0, 2 * vref), vref, n1: 50 + Math.floor(rnd(0, 500)), clock: rnd(1000, 1e5), rc: rnd(0.001, 0.1), hum: 0, humF: 50 };
      const r = solveDualSlope(input);
      let v = 0;
      for (let k = 0; k < input.n1; k++) v += input.vin / input.rc / input.clock;
      expect(v).toBeCloseTo(r.peak, 8);
      let count = 0;
      for (; v - vref / input.rc / input.clock >= -1e-12; count++) v -= vref / input.rc / input.clock;
      expect(count).toBe(r.count);
      expect(input.vin - r.reading).toBeGreaterThanOrEqual(-1e-9);
      expect(input.vin - r.reading).toBeLessThan(r.step + 1e-9);
    }
  });

  it('hum: the worst phase of a numerically averaged sine', () => {
    for (const [clock, humF] of [[50, 60], [37, 50], [80, 50], [500, 50]] as const) {
      const r = run({ clock: String(clock), humF: String(humF), hum: '0.5' });
      let worst = 0;
      for (let ph = 0; ph < 360; ph++) {
        let s = 0;
        const n = 2000;
        for (let k = 0; k < n; k++) s += Math.sin(2 * Math.PI * humF * ((k + 0.5) / n) * r.t1 + (ph * Math.PI) / 180);
        worst = Math.max(worst, Math.abs(s / n));
      }
      expect(r.humLeft).toBeCloseTo(worst, 4);
      expect(r.humVolts).toBeCloseTo(0.5 * worst, 4);
    }
    expect(run({ hum: '0.5' }).humLeft).toBe(0);
    expect(run({ hum: '0.5' }).lines[5]).toBe('The first slope holds exactly 1 period of the 50 Hz hum, so it averages to zero.');
    expect(run({ n1: '3000', hum: '1' }).lines[5]).toContain('exactly 3 periods');
    expect(run({}).lines[5]).toContain('Hum of 50 Hz would vanish');
    expect(run({ humF: '60' }).lines[5]).toContain('Of any 60 Hz hum, up to 15.59% would get through.');
  });

  it('rounding down, saturation and zero', () => {
    const r = run({ vin: '1.2345', n1: '1000' });
    expect(r.count).toBe(1234);
    expect(r.lines[3]).toContain('cut down to 1234');
    expect(run({ vin: '0.7', vref: '0.7', n1: '4096' }).count).toBe(4096);
    expect(run({ rc: '1' }).answer).toBe('The integrator would need 24 V and saturates at 12 V. Make RC larger.');
    expect(run({ rc: '1' }).lines[1]).toContain('Choose RC of at least 2 ms.');
    expect(run({ vin: '0' }).answer).toBe('The counter stops at 0 and shows 0 V. One conversion takes 20 ms.');
  });

  it('mistakes', () => {
    expect(error({ vref: '0' })).toBe('The reference must be 0.01 to 20 V.');
    expect(error({ vin: '2.5' })).toBe('The input must be 0 to 2 V, twice the reference. Above that the counter overflows.');
    expect(error({ n1: '5' })).toBe('The fixed count must be a whole number from 10 to 100000.');
    expect(error({ clock: '' })).toBe('The clock must be 0.1 to 10000 kHz.');
    expect(error({ rc: '0' })).toBe('The time constant RC must be 0.01 to 10000 ms.');
    expect(error({ hum: '-1' })).toBe('The hum must be 0 to 20 V.');
    expect(error({ humF: '0' })).toBe('The hum frequency must be 1 to 10000 Hz.');
  });
});
