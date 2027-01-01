import { describe, expect, it } from 'vitest';
import { CMOSPOWER_EXAMPLES, parseCmosPower, powerChangeWords, solveCmosPower, type CmosPowerText } from '../src/cmospower';

const base: CmosPowerText = { ...CMOSPOWER_EXAMPLES[0] };
const run = (o: Partial<CmosPowerText> = {}) => {
  const p = parseCmosPower({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveCmosPower(p.values);
};

describe('CMOS power and voltage scaling', () => {
  it('αCV²f in watts, leakage, time and energy', () => {
    const r = run();
    // 0.2 × 50 nF × 1.44 V² × 3 GHz = 43.2 W.
    expect(r.a.dynamic).toBeCloseTo(43.2, 10);
    expect(r.a.leakage).toBeCloseTo(2.4, 10);
    expect(r.a.time).toBeCloseTo(10, 12);
    expect(r.a.energy).toBeCloseTo(456, 9);
    expect(r.b.total).toBeCloseTo(0.2 * 50 * 0.81 * 2 + 1.8, 10);
    expect(r.answer).toBe('Power goes from 45.6 W to 18 W, and the energy for the job from 456 J to 270 J.');
  });

  it('classic exercise: 15% lower voltage and frequency give 0.85³ = 0.61 of the dynamic power', () => {
    const r = run({ leak: '0', av: '1', af: '2', bv: '0.85', bf: '1.7' });
    expect(r.b.total / r.a.total).toBeCloseTo(0.614125, 10);
    expect(r.b.energy / r.a.energy).toBeCloseTo(0.7225, 10);
  });

  it('a slower clock alone saves power but not energy', () => {
    const r = run({ ...CMOSPOWER_EXAMPLES[1] });
    expect(r.b.dynamicE).toBeCloseTo(r.a.dynamicE, 9);
    expect(r.powerChange).toBeLessThan(0);
    expect(r.energyChange).toBeGreaterThan(0);
    expect(run({ ...CMOSPOWER_EXAMPLES[1], leak: '0' }).energyChange).toBeCloseTo(0, 9);
  });

  it('agrees with counting charge moved cycle by cycle', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 100; i++) {
      const [al, c, v, f, n, l] = [0.05 + rnd() * 0.9, 1 + rnd() * 99, 0.5 + rnd(), 0.5 + rnd() * 4, 1 + rnd() * 50, rnd() * 5];
      const r = solveCmosPower({ activity: al, cap: c, leak: l, cycles: n, a: { v, f }, b: { v, f } });
      // Each cycle draws the charge αCV from the supply at V volts.
      const cycles = n * 1e9;
      const joules = cycles * (al * c * 1e-9 * v) * v + l * v * (cycles / (f * 1e9));
      expect(Math.abs(r.a.energy / joules - 1)).toBeLessThan(1e-10);
      expect(r.a.edp).toBeCloseTo(r.a.energy * r.a.time, 6);
      expect(r.energyChange).toBe(0);
    }
  });

  it('words', () => {
    expect([powerChangeWords(-12.5), powerChangeWords(3), powerChangeWords(0)]).toEqual(['falls by 12.5%', 'rises by 3%', 'stays the same']);
  });

  it('clear mistakes', () => {
    const err = (o: Partial<CmosPowerText>) => parseCmosPower({ ...base, ...o }).error;
    expect(err({ activity: '1.2' })).toBe('The activity factor is above 0 and at most 1.');
    expect(err({ cap: '0' })).toBe('The capacitance is a number of nF above 0, up to 1000.');
    expect(err({ leak: '-1' })).toBe('The leakage current is a number of amperes from 0 to 100.');
    expect(err({ cycles: '' })).toBe('The job is a number of billions of cycles above 0, up to 1000.');
    expect(err({ bv: '6' })).toBe('Each voltage is above 0 V and at most 5 V.');
    expect(err({ af: '11' })).toBe('Each frequency is above 0 GHz and at most 10 GHz.');
  });
});
