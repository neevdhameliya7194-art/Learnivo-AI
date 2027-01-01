import { describe, expect, it } from 'vitest';
import { NOTCHFILT_EXAMPLES, notchFiltGain, notchFiltRun, parseNotchFilt, solveNotchFilt } from '../src/notchfilt';

type Fields = { fs: string; f0: string; bw: string; keep: string };
const run = (t: Partial<Fields>) => {
  const p = parseNotchFilt({ ...NOTCHFILT_EXAMPLES[0]!, ...t });
  if (!p.values) throw new Error(p.error);
  return solveNotchFilt(p.values);
};

describe('notch filter', () => {
  it('50 Hz hum at 500 samples a second', () => {
    const r = run({});
    expect(r.angle).toBe(36);
    expect(r.b[1] / r.b[0]).toBeCloseTo(-2 * Math.cos(Math.PI / 5), 12);
    expect(r.a[1]).toBeCloseTo((1 - Math.tan((Math.PI * 4) / 500)) / (1 + Math.tan((Math.PI * 4) / 500)), 12);
    expect(r.gainKeep).toBeGreaterThan(0.999);
  });

  it('gain is 0 at the notch, 1 at both ends, 0.707 at the edges, for random designs', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let k = 0; k < 300; k++) {
      const fs = 100 + 9900 * rnd();
      const r = solveNotchFilt({ fs, f0: fs * (0.01 + 0.44 * rnd()), bw: fs * (0.001 + 0.099 * rnd()), keep: fs / 10 });
      const g = (f: number) => notchFiltGain(r, fs, f);
      expect(g(r.input.f0)).toBeLessThan(1e-9);
      expect(g(0)).toBeCloseTo(1, 8);
      expect(g(fs / 2)).toBeCloseTo(1, 8);
      expect(g(r.low)).toBeCloseTo(Math.SQRT1_2, 6);
      expect(g(r.high)).toBeCloseTo(Math.SQRT1_2, 6);
      expect(r.high - r.low).toBeCloseTo(r.input.bw, 6);
      expect(r.radius).toBeLessThan(1);
    }
  });

  it('the difference equation removes a real tone after the settling time, and passes the other', () => {
    for (const e of NOTCHFILT_EXAMPLES) {
      const r = run(e);
      const { fs, f0, keep } = r.input;
      const tone = (f: number) => Array.from({ length: 4 * r.settle + 2000 }, (_, i) => Math.sin((2 * Math.PI * f * i) / fs));
      const peak = (y: number[], from: number) => Math.max(...y.slice(from).map(Math.abs));
      expect(peak(notchFiltRun(r, tone(f0)), 2 * r.settle)).toBeLessThan(0.01);
      expect(peak(notchFiltRun(r, tone(keep)), 4 * r.settle)).toBeCloseTo(r.gainKeep, 1);
    }
  });

  it('a wider notch settles faster but costs more nearby', () => {
    expect(run({ bw: '30' }).settle).toBeLessThan(run({}).settle / 5);
    expect(run({ bw: '20', keep: '45' }).gainKeep).toBeLessThan(0.5);
    expect(run({ keep: '50' }).answer).toContain('keeps 0% of a 50 Hz signal');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<Fields>) => parseNotchFilt({ ...NOTCHFILT_EXAMPLES[0]!, ...t }).error;
    expect(bad({ fs: '1' })).toBe('The sampling rate is from 10 to 200000 Hz.');
    expect(bad({ f0: '300' })).toBe('Remove a frequency from 5 to 225 Hz at this sampling rate.');
    expect(bad({ bw: '100' })).toBe('The width is from 0.5 to 50 Hz at this sampling rate.');
    expect(bad({ keep: '250' })).toBe('The wanted signal is above 0 and below 250 Hz, half the sampling rate.');
  });
});
