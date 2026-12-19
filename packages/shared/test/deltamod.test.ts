import { describe, expect, it } from 'vitest';
import { DELTAMOD_EXAMPLES, parseDeltaMod, solveDeltaMod } from '../src/deltamod';

const run = (...a: Parameters<typeof parseDeltaMod>) => {
  const p = parseDeltaMod(...a);
  if (!p.values) throw new Error(p.error);
  return solveDeltaMod(p.values);
};
const ex = (i: number) => {
  const e = DELTAMOD_EXAMPLES[i]!;
  return run(e.am, e.fm, e.fs, e.step);
};

/** Independent check: the error a staircase with this Δ and fs makes on a finely sampled sine, over many periods. */
function worstLag(am: number, fm: number, fsHz: number, step: number) {
  let mq = 0;
  let worst = 0;
  for (let i = 0; i < Math.ceil((5 * fsHz) / fm); i++) {
    const m = am * Math.sin((2 * Math.PI * fm * i) / fsHz);
    mq += m >= mq ? step : -step;
    worst = Math.max(worst, Math.abs(m - mq));
  }
  return worst;
}

describe('delta modulation', () => {
  it('textbook values: slope 2π·fm·Am against Δ·fs, Δmin and Am,max', () => {
    const r = ex(0);
    expect(r.bitRate).toBe(64000);
    expect(r.perPeriod).toBe(64);
    expect(r.slope).toBeCloseTo(2000 * Math.PI, 9);
    expect(r.limit).toBeCloseTo(6400, 9);
    expect(r.overload).toBe(false);
    expect(r.stepMin).toBeCloseTo((2000 * Math.PI) / 64000, 12);
    expect(r.amMax).toBeCloseTo(6400 / (2000 * Math.PI), 12);
    expect(r.noise).toBeCloseTo(0.01 / 3, 12);
    expect(r.answer).toBe("No slope overload: the staircase climbs up to 6400 V/s, enough for the sine's 6283 V/s. The bit rate is 64 kbit/s.");
  });

  it('SNR formula agrees with signal power over filtered granular noise at the overload limit', () => {
    const r = ex(0);
    const { fm } = r.input;
    const fsHz = 64000;
    const signal = r.amMax ** 2 / 2;
    const noise = (r.input.step ** 2 * fm) / (3 * fsHz);
    expect(r.snr).toBeCloseTo(signal / noise, 6);
    expect(r.snrDb).toBeCloseTo(10 * Math.log10(signal / noise), 9);
    // Doubling fs gains 9 dB.
    const twice = run('1', '1000', '128', '0.1');
    expect(twice.snrDb - r.snrDb).toBeCloseTo(30 * Math.log10(2), 9);
  });

  it('slope overload example: answer, the staircase falls behind, the fix removes it', () => {
    const r = ex(1);
    expect(r.overload).toBe(true);
    expect(r.answer).toBe('Slope overload: the staircase climbs at most 8000 V/s but the sine needs 12570 V/s. Use Δ ≥ 0.3927 V or keep Am ≤ 1.273 V.');
    expect(r.behind).toBe(7);
    expect(r.maxError).toBeGreaterThan(r.input.step * 2);
    expect(r.bits).toBe('11111111100000000000000000111111');
  });

  it('simulation: bits rebuild the staircase, and the error stays within Δ exactly when there is no overload', () => {
    for (const [am, fm, fs, step] of [
      [1, 1000, 64, 0.1],
      [0.5, 500, 40, 0.2],
      [3, 200, 8, 0.5],
      [2, 1000, 32, 0.25],
      [1, 1000, 20, 0.2],
    ] as const) {
      const r = run(String(am), String(fm), String(fs), String(step));
      let mq = 0;
      for (const s of r.samples) {
        mq += s.bit ? step : -step;
        expect(s.mq).toBeCloseTo(mq, 9);
      }
      const lag = worstLag(am, fm, fs * 1000, step);
      if (!r.overload) {
        expect(r.behind).toBe(0);
        expect(lag).toBeLessThanOrEqual(step + 1e-9);
      } else expect(lag).toBeGreaterThan(step);
    }
  });

  it('granular noise: a big step on a slow sine makes bits alternate', () => {
    const r = ex(2);
    expect(r.overload).toBe(false);
    expect(r.bits).toBe('10101011010110101010101010101001');
    expect(r.lines[4]).toBe('Granular noise power ≈ Δ²/3 = 0.01333 V² (the error swings evenly over ±Δ)');
  });

  it('every error message', () => {
    expect(parseDeltaMod('x', '1000', '64', '0.1').error).toBe('Enter the message amplitude Am (V) as a number.');
    expect(parseDeltaMod('0', '1000', '64', '0.1').error).toBe('Keep the message amplitude Am (V) between 0.001 and 100.');
    expect(parseDeltaMod('1', '', '64', '0.1').error).toBe('Enter the message frequency fm (Hz) as a number.');
    expect(parseDeltaMod('1', '1000', '20000', '0.1').error).toBe('Keep the sampling rate fs (kHz) between 0.01 and 10000.');
    expect(parseDeltaMod('1', '1000', '64', '−1').error).toBe('Keep the step size Δ (V) between 0.0001 and 100.');
    expect(parseDeltaMod('1', '1000', '3', '0.1').error).toBe('Sample at least 4 times per message period (fs ≥ 4·fm); delta modulation needs fs far above the Nyquist rate.');
    expect(parseDeltaMod('1', '10', '20', '0.1').error).toBe('Keep fs at most 1000 times fm, so one message period has at most 1000 samples to draw.');
    expect(parseDeltaMod('1', '1000', '4', '0.1').values).toBeDefined();
  });
});
