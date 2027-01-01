import { describe, expect, it } from 'vitest';
import { parseSuperhet, solveSuperhet, superhetRejection } from '../src/superhet';

const form = { low: '540', high: '1600', station: '1000', inter: '455', q: '100', stages: 1, side: 'high' as 'high' | 'low', unit: 'kHz' as 'kHz' | 'MHz' };
const run = (f: Partial<typeof form> = {}) => {
  const p = parseSuperhet({ ...form, ...f });
  if (!p.values) throw new Error(p.error);
  return solveSuperhet(p.values);
};

describe('Superheterodyne receiver', () => {
  it('the textbook AM receiver: 1000 kHz, IF 455 kHz, Q 100', () => {
    const r = run();
    expect([r.oscillator, r.image]).toEqual([1455, 1910]);
    expect(r.rho).toBeCloseTo(1.386, 3);
    expect(r.alpha).toBeCloseTo(138.6, 1);
    expect(r.db).toBeCloseTo(42.84, 2);
    expect(r.loRange).toEqual([995, 2055]);
    // The classic reason for putting the oscillator above the station: about 4.3 to 1, not 14 to 1.
    expect(r.capRatio).toBeCloseTo(4.27, 2);
    expect(((1600 - 455) / (540 - 455)) ** 2).toBeCloseTo(181.5, 1);
    expect(r.answer).toBe('Tuned to 1000 kHz, the oscillator runs at 1455 kHz and the image is at 1910 kHz, rejected by 42.84 dB.');
  });

  it('the same receiver at 25 MHz rejects its image far less', () => {
    const r = run({ low: '20', high: '30', station: '25', inter: '0.455', unit: 'MHz' });
    expect(r.image).toBeCloseTo(25.91, 10);
    expect(r.rho).toBeCloseTo(0.0715, 4);
    expect(r.alpha).toBeCloseTo(7.22, 2);
    expect(r.bandSafe).toBe(false);
    expect(r.imageInBand).toBe(true);
    expect(run({ low: '88', high: '108', station: '100', inter: '10.7', unit: 'MHz' }).bandSafe).toBe(true);
  });

  it('both the station and its image mix down to the IF, and rejection behaves', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const inter = 1 + rnd() * 50;
      const side = rnd() < 0.5 ? 'high' : 'low';
      const low = 2 * inter + 1 + rnd() * 300;
      const high = low + 1 + rnd() * 300;
      const station = low + rnd() * (high - low);
      const input = { low, high, station, inter, q: 5 + rnd() * 100, stages: 1, side, unit: 'MHz' } as const;
      const r = solveSuperhet(input);
      expect(Math.abs(r.oscillator - station)).toBeCloseTo(inter, 9);
      expect(Math.abs(r.oscillator - r.image)).toBeCloseTo(inter, 9);
      expect(r.image).not.toBeCloseTo(station, 6);
      // Against the series RLC circuit itself: |Z|/R with R = 1, X = Q(f/f0 − f0/f).
      const x = input.q * (r.image / station) - input.q * (station / r.image);
      expect(r.alpha).toBeCloseTo(Math.sqrt(1 + x * x), 9);
      expect(solveSuperhet({ ...input, stages: 2 }).db).toBeCloseTo(2 * r.db, 9);
      expect(solveSuperhet({ ...input, inter: inter * 0.9 }).db).toBeLessThan(r.db);
      // A safe band really has no station whose image is in the band.
      const both = Array.from({ length: 50 }, (_, i) => low + (i / 49) * (high - low)).some((f) => solveSuperhet({ ...input, station: f }).imageInBand);
      expect(both).toBe(!r.bandSafe);
    }
    expect(superhetRejection(80, 100, 100)).toBe(1);
  });

  it('low-side injection and two tuned circuits', () => {
    const r = run({ low: '88', high: '108', station: '100', inter: '10.7', side: 'low', stages: 2, q: '50', unit: 'MHz' });
    expect(r.oscillator).toBeCloseTo(89.3, 9);
    expect(r.image).toBeCloseTo(78.6, 9);
    expect(r.lines[3]).toContain('2 tuned circuits multiply');
  });

  it('explains every mistake', () => {
    const err = (f: Partial<typeof form>) => parseSuperhet({ ...form, ...f }).error;
    expect(err({ low: '0' })).toBe('The band must run from a frequency above 0 to a higher one, at most 1000000.');
    expect(err({ station: '1700' })).toBe('The station must lie inside the band, from 540 to 1600 kHz.');
    expect(err({ inter: '' })).toBe('The intermediate frequency must be above 0.');
    expect(err({ q: '0' })).toBe('Q must be from 1 to 1000.');
    expect(err({ side: 'low' })).toBe('With the oscillator below the station, the band must start above 2 × IF = 910 kHz.');
  });
});
