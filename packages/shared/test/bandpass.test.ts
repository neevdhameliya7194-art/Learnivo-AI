import { describe, expect, it } from 'vitest';
import { BANDPASS_EXAMPLES, foldFrequency, parseBandpass, solveBandpass } from '../src/bandpass';

const base = BANDPASS_EXAMPLES[0];
type Text = Parameters<typeof parseBandpass>[0];
const run = (o: Partial<Text> = {}) => {
  const p = parseBandpass({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveBandpass(p.values);
};

describe('Bandpass sampling', () => {
  it('20 to 25 MHz: five ranges, the lowest rate exactly twice the bandwidth', () => {
    const r = run();
    expect(r.nMax).toBe(5);
    expect(r.ranges.map((x) => [x.from, x.to].map((v) => Number(v.toFixed(3))))).toEqual([[50, Infinity], [25, 40], [16.667, 20], [12.5, 13.333], [10, 10]]);
    expect(r.minRate).toBe(10);
    expect(r.range?.n).toBe(3);
    expect(r).toMatchObject({ landLo: 2.5, landHi: 7.5, loAt: 2.5, hiAt: 7.5, toneAt: 3.5 });
    expect(r.answer).toBe('17.5 MHz works: the band lands on 2.5 to 7.5 MHz, with no overlap.');
  });

  it('FM radio 88 to 108 MHz can be sampled from 43.2 MHz', () => {
    const r = run({ ...BANDPASS_EXAMPLES[3] });
    expect(r.nMax).toBe(5);
    expect(r.minRate).toBeCloseTo(43.2, 10);
    expect(r.ranges[4]!.to).toBeCloseTo(44, 10);
    expect(r.range?.n).toBe(5);
  });

  it('even ranges reverse the band, and a fold point inside it spoils the rate', () => {
    const rev = run({ ...BANDPASS_EXAMPLES[1] });
    expect(rev).toMatchObject({ loAt: 10, hiAt: 5, landLo: 5, landHi: 10, toneAt: 9 });
    expect(rev.answer).toBe('30 MHz works: the band lands on 5 to 10 MHz, reversed, with no overlap.');
    const bad = run({ ...BANDPASS_EXAMPLES[2] });
    expect(bad).toMatchObject({ range: null, folds: [22], landLo: 0, landHi: 3 });
    expect(bad.answer).toBe('22 MHz does not work: the band folds onto itself at 22 MHz.');
  });

  it('a band starting at 0 needs the ordinary Nyquist rate', () => {
    const r = run({ lo: '0', hi: '4', fs: '8', tone: '1' });
    expect(r.nMax).toBe(1);
    expect(r.minRate).toBe(8);
    expect(r.range?.n).toBe(1);
    expect(run({ lo: '0', hi: '4', fs: '7', tone: '1' }).range).toBeNull();
  });

  it('matches a direct check: a rate works when no two tones of the band share an alias', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let good = 0;
    for (let t = 0; t < 400; t++) {
      const lo = Math.floor(rnd() * 60);
      const hi = lo + 2 + Math.floor(rnd() * 20);
      const fs = Number((((2 * hi) / 20) + rnd() * 2.2 * hi).toFixed(1)) + 0.03;
      if (hi / (hi - lo) > 40) continue;
      const r = solveBandpass({ lo, hi, fs, tone: lo });
      // Sampled tones move steadily up or down when nothing folds.
      const f = Array.from({ length: 2001 }, (_, i) => foldFrequency(lo + ((hi - lo) * (i + 0.5)) / 2001, fs));
      const up = f.every((v, i) => i === 0 || v > f[i - 1]!);
      const down = f.every((v, i) => i === 0 || v < f[i - 1]!);
      const edge = r.folds.some((k) => Math.min(k - lo, hi - k) < (hi - lo) / 1000);
      if (edge) continue;
      expect(r.range !== null, `${lo} ${hi} ${fs}`).toBe(up || down);
      expect(r.folds.length === 0).toBe(r.range !== null);
      if (r.range) {
        good++;
        expect(r.range.reversed).toBe(down);
        expect(r.landHi - r.landLo).toBeCloseTo(hi - lo, 8);
      }
      expect(Math.min(...f)).toBeGreaterThanOrEqual(r.landLo - 1e-9);
      expect(Math.max(...f)).toBeLessThanOrEqual(r.landHi + 1e-9);
    }
    expect(good).toBeGreaterThan(50);
  });

  it('a tone and its alias really give the same samples', () => {
    const r = run();
    for (let n = 0; n < 40; n++) expect(Math.cos((2 * Math.PI * r.input.tone * n) / r.input.fs)).toBeCloseTo(Math.cos((2 * Math.PI * r.toneAt * n) / r.input.fs), 9);
  });

  it('clear mistakes', () => {
    const err = (o: Partial<Text>) => parseBandpass({ ...base, ...o }).error;
    expect(err({ lo: 'x' })).toBe('The band edges are numbers of MHz from 0 to 10000.');
    expect(err({ lo: '25' })).toBe('The upper edge must be above the lower edge.');
    expect(err({ fs: '0' })).toBe('The sampling rate is a number of MHz above 0, up to 40000.');
    expect(err({ lo: '24.9', tone: '25' })).toBe('The band is too narrow to draw: keep the upper edge within 40 times the bandwidth.');
    expect(err({ fs: '1' })).toBe('That rate is too low to draw. Use at least 1.25 MHz here.');
    expect(err({ tone: '30' })).toBe('The test tone must lie inside the band, 20 to 25 MHz.');
  });
});
