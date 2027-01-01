import { describe, expect, it } from 'vitest';
import { PWMTIMER_EXAMPLES, PWMTIMER_SET, parsePwmTimer, pwmTimerTime, solvePwmTimer, type PwmTimerFields } from '../src/pwmtimer';

const base = PWMTIMER_EXAMPLES[0]!.fields;
const run = (f: Partial<PwmTimerFields> = {}) => {
  const p = parsePwmTimer({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solvePwmTimer(p.values);
};
const err = (f: Partial<PwmTimerFields>) => parsePwmTimer({ ...base, ...f }).error;
let seed = 41;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

describe('PWM timer', () => {
  it('servo on a 16 MHz clock: prescaler 8, 40000 counts, 1.5 ms high', () => {
    const r = run();
    expect([r.prescaler, r.top, r.compare]).toEqual([8, 39999, 3000]);
    expect(r.freq).toBeCloseTo(50, 9);
    expect(r.high).toBeCloseTo(0.0015, 12);
    expect(pwmTimerTime(r.high)).toBe('1.5 ms');
    expect(r.average).toBeCloseTo(0.375, 12);
  });

  it('8-bit LED: 64 is the smallest prescaler of the set that fits', () => {
    const r = run(PWMTIMER_EXAMPLES[1]!.fields);
    expect([r.prescaler, r.counts, r.compare]).toEqual([64, 250, 75]);
    expect(r.rows.map((q) => q.fits)).toEqual([false, false, true, true, true]);
  });

  it('running the counter tick by tick gives the same duty cycle', () => {
    for (let t = 0; t < 200; t++) {
      const r = run({ freq: String(Math.round(500 + rnd() * 90000)), duty: (rnd() * 100).toFixed(1), bits: rnd() < 0.5 ? 8 : 16, free: rnd() < 0.5 });
      let [count, high] = [0, 0];
      for (let i = 0; i < 3 * r.counts; i++) {
        if (count < r.compare) high++;
        count = count === r.top ? 0 : count + 1;
      }
      expect(count).toBe(0);
      expect((100 * high) / (3 * r.counts)).toBeCloseTo(r.duty, 9);
      expect(r.freq * r.prescaler * r.counts).toBeCloseTo(16e6, 3);
      // Rounding to the nearest step is never off by more than half a step, unless the register is full.
      if (!r.capped) expect(Math.abs(r.duty - r.input.duty)).toBeLessThanOrEqual(r.step / 2 + 1e-9);
    }
  });

  it('a search over every prescaler finds none smaller that fits', () => {
    for (let t = 0; t < 300; t++) {
      const free = t % 2 === 0;
      const bits = t % 3 ? 16 : 8;
      const clock = Number((1 + rnd() * 99).toFixed(1));
      const freq = Number((10 ** (rnd() * 6)).toPrecision(3));
      const p = parsePwmTimer({ ...base, clock: String(clock), freq: String(freq), bits, free });
      let best = 0;
      for (const q of free ? Array.from({ length: 65536 }, (_, i) => i + 1) : PWMTIMER_SET) {
        const n = Math.round((clock * 1e6) / (q * freq));
        if (n >= 2 && n <= 2 ** bits) { best = q; break; }
      }
      expect(p.values ? solvePwmTimer(p.values).prescaler : 0).toBe(best);
    }
  });

  it('always low, always high, and a register that is one count too short', () => {
    expect(run({ duty: '0' }).average).toBe(0);
    expect(run({ duty: '100' }).duty).toBe(100);
    const full = run({ clock: '16', freq: '62500', bits: 8, duty: '100' });
    expect([full.counts, full.compare, full.capped]).toEqual([256, 255, true]);
  });

  it('clear mistakes', () => {
    expect(err({ duty: '120' })).toBe('The duty cycle must be a number from 0 to 100 %.');
    expect(err({ clock: '-1' })).toBe('The clock must be a number from 0.03 to 500 MHz.');
    expect(err({ freq: '9000000', clock: '4' })).toBe('This frequency is too high for the clock: a period needs at least 2 counts.');
    expect(err({ freq: '50', bits: 8 })).toBe('This frequency is too low: even the largest prescaler leaves more than 256 counts.');
  });
});
