import { describe, expect, it } from 'vitest';
import { MOVAVG_EXAMPLES, fmtMovAvg, movAvgGain, movAvgTime, parseMovAvg, solveMovAvg } from '../src/movavg';

const run = (m: string, fs: string, f: string) => {
  const p = parseMovAvg(m, fs, f);
  if (!p.values) throw new Error(p.error);
  return solveMovAvg(p.values);
};

/** Independent check: add up the M unit phasors e^(−jωk) directly and divide by M. */
function bySum(points: number, f: number, fs: number): number {
  let re = 0;
  let im = 0;
  for (let k = 0; k < points; k++) {
    re += Math.cos((2 * Math.PI * f * k) / fs);
    im -= Math.sin((2 * Math.PI * f * k) / fs);
  }
  return Math.hypot(re, im) / points;
}

describe('Moving-average filter', () => {
  it('5 points at 1000 Hz: gain at 50 Hz, delay, nulls, cutoff and noise', () => {
    const r = run('5', '1000', '50');
    expect(r.gain).toBeCloseTo(Math.sin(Math.PI * 0.25) / (5 * Math.sin(Math.PI * 0.05)), 12);
    expect(r.delaySamples).toBe(2);
    expect(r.delaySeconds).toBeCloseTo(0.002, 12);
    expect(r.nulls).toEqual([200, 400]);
    expect(movAvgGain(5, r.cutoff, 1000)).toBeCloseTo(Math.SQRT1_2, 9);
    expect(r.noiseFactor).toBeCloseTo(Math.sqrt(5), 12);
    expect(r.working).toBe('|H| = |sin(π × 50 × 5 ÷ 1000) ÷ (5 × sin(π × 50 ÷ 1000))| = 0.904');
    expect(r.answer).toBe('A 5-point moving average sampled at 1000 Hz passes 50 Hz with gain 0.904 (−0.8763 dB) and delays every frequency by 2 samples (2 ms). It removes 200 Hz and 400 Hz, is 3 dB down at 90.16 Hz, and divides random noise by √5 = 2.236 (6.99 dB).');
  });

  it('a window that holds whole cycles removes the frequency: 20 points kill 50 Hz hum at 1 kHz', () => {
    const r = run('20', '1000', '50');
    expect([r.gain, r.removed, r.gainDb]).toEqual([0, true, null]);
    expect(r.nulls).toEqual([50, 100, 150, 200, 250, 300, 350, 400, 450, 500]);
    // Once the window is full, the output really is zero.
    for (const v of r.y.slice(19)) expect(Math.abs(v)).toBeLessThan(1e-12);
    expect(r.working).toBe('50 × 20 ÷ 1000 = 1 whole cycle in the window, so the 20 samples average to 0: |H| = 0.');
    expect(r.answer).toBe('A 20-point moving average sampled at 1000 Hz removes 50 Hz completely (gain 0) and delays every frequency by 9.5 samples (9.5 ms). It also removes 100 Hz, 150 Hz and so on up to 500 Hz, is 3 dB down at 22.17 Hz, and divides random noise by √20 = 4.472 (13.01 dB).');
  });

  it('side lobes, the two-point filter and a steady level', () => {
    expect(run('8', '8000', '1500').answer).toBe('An 8-point moving average sampled at 8000 Hz passes 1500 Hz with gain 0.225 (−12.96 dB) and delays every frequency by 3.5 samples (437.5 µs). It removes 1000 Hz, 2000 Hz and so on up to 4000 Hz, is 3 dB down at 446 Hz, and divides random noise by √8 = 2.828 (9.031 dB).');
    const two = run('2', '100', '50');
    expect(two.cutoff).toBeCloseTo(25, 9);
    expect(two.answer).toBe('A 2-point moving average sampled at 100 Hz removes 50 Hz completely (gain 0) and delays every frequency by 0.5 samples (5 ms). It is 3 dB down at 25 Hz and divides random noise by √2 = 1.414 (3.01 dB).');
    const dc = run('4', '48000', '0');
    expect(dc.gain).toBe(1);
    expect(dc.working).toBe('At 0 Hz every sample is the same, so the average is that same value: |H| = 1.');
    expect(dc.answer).toBe('A 4-point moving average sampled at 48000 Hz passes a steady level unchanged (gain 1, 0 dB) and delays every frequency by 1.5 samples (31.25 µs). It removes 12000 Hz and 24000 Hz, is 3 dB down at 5465 Hz, and divides random noise by √4 = 2 (6.021 dB).');
    expect(run('3', '300', '20').answer).toContain('delays every frequency by 1 sample (3.333 ms). It removes 100 Hz, is 3 dB down at 46.58 Hz');
    expect(run('5', '1000', '400').answer).toContain('removes 400 Hz completely (gain 0) and delays every frequency by 2 samples (2 ms). It also removes 200 Hz, is 3 dB down');
    expect(run('11', '1000', '10').answer).toMatch(/^An 11-point/);
    expect(run('18', '1000', '10').answer).toMatch(/^An 18-point/);
    expect(run('10', '1000', '10').answer).toMatch(/^A 10-point/);
  });

  it('the formula agrees with adding the phasors, for every M and many frequencies', () => {
    for (let m = 2; m <= 64; m++) {
      for (let i = 0; i <= 200; i++) {
        const f = (i / 200) * 500;
        expect(movAvgGain(m, f, 1000), `${m} ${f}`).toBeCloseTo(bySum(m, f, 1000), 9);
      }
      const r = run(String(m), '1000', '100');
      expect(bySum(m, r.cutoff, 1000)).toBeCloseTo(Math.SQRT1_2, 8);
      for (const z of r.nulls) expect(bySum(m, z, 1000)).toBeLessThan(1e-9);
      // The gain only falls between 0 Hz and the first null, so the bisection is sound.
      for (let i = 1; i <= 50; i++) expect(bySum(m, (i / 50) * (1000 / m), 1000)).toBeLessThan(bySum(m, ((i - 1) / 50) * (1000 / m), 1000));
    }
  });

  it('the filtered cosine settles to the predicted gain and delay', () => {
    for (const [m, fs, f] of [[5, 1000, 50], [8, 8000, 1500], [3, 300, 20], [7, 1000, 130]] as const) {
      const r = run(String(m), String(fs), String(f));
      const sign = Math.sin((Math.PI * f * m) / fs) / Math.sin((Math.PI * f) / fs) < 0 ? -1 : 1;
      for (let n = m - 1; n < r.y.length; n++) {
        // Output = gain × the input delayed by (M − 1)/2 samples (with a sign flip in odd side lobes).
        expect(r.y[n]).toBeCloseTo(sign * r.gain * Math.cos((2 * Math.PI * f * (n - r.delaySamples)) / fs), 10);
      }
      expect(r.x.length).toBe(r.y.length);
      expect(r.x.length).toBeLessThanOrEqual(64);
    }
  });

  it('formats numbers and times', () => {
    expect(fmtMovAvg(-0.87634)).toBe('−0.8763');
    expect(fmtMovAvg(1e-15)).toBe('0');
    expect([movAvgTime(0), movAvgTime(2.5), movAvgTime(0.0095), movAvgTime(0.0004375)]).toEqual(['0 s', '2.5 s', '9.5 ms', '437.5 µs']);
  });

  it('examples parse and mistakes are explained', () => {
    for (const e of MOVAVG_EXAMPLES) expect(parseMovAvg(e.points, e.fs, e.f).values).toBeDefined();
    expect(parseMovAvg('1', '1000', '50').error).toBe('The number of points M is a whole number from 2 to 64.');
    expect(parseMovAvg('65', '1000', '50').error).toBe('The number of points M is a whole number from 2 to 64.');
    expect(parseMovAvg('2.5', '1000', '50').error).toBe('The number of points M is a whole number from 2 to 64.');
    expect(parseMovAvg('5', '0', '50').error).toBe('The sampling frequency is a number of hertz above 0, such as 1000.');
    expect(parseMovAvg('5', 'fast', '50').error).toBe('The sampling frequency is a number of hertz above 0, such as 1000.');
    expect(parseMovAvg('5', '1000', '').error).toBe('The signal frequency is a number of hertz, such as 50 (0 means a steady level).');
    expect(parseMovAvg('5', '1000', '600').error).toBe('The signal frequency must be at most half the sampling frequency (500 Hz); above that it would alias.');
  });
});
