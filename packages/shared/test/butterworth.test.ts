import { describe, expect, it } from 'vitest';
import { butterLoss, parseButterworth, solveButterworth } from '../src/butterworth';

const run = (...a: Parameters<typeof parseButterworth>) => {
  const p = parseButterworth(...a);
  if (!p.values) throw new Error(p.error);
  return solveButterworth(p.values);
};

/** |D(jω)|² of the normalised prototype built from its factors, by complex arithmetic. */
function magFromPoles(poles: [number, number][], w: number): number {
  let re = 1;
  let im = 0;
  for (const [pr, pi] of poles) {
    // multiply by (jω − p)
    const ar = -pr;
    const ai = w - pi;
    [re, im] = [re * ar - im * ai, re * ai + im * ar];
  }
  return re * re + im * im;
}

describe('Butterworth filter design', () => {
  it('textbook low-pass: 1 dB at 1 kHz, 20 dB at 2 kHz needs order 5', () => {
    const r = run('lowpass', '1000', '2000', '1', '20');
    expect(r.nExact).toBeCloseTo(4.289, 3);
    expect(r.n).toBe(5);
    expect(r.lossAtFp).toBeCloseTo(1, 9);
    expect(r.lossAtFs).toBeGreaterThan(20);
    expect(r.factors).toBe('(s + 1)(s² + 0.618s + 1)(s² + 1.618s + 1)');
    expect(r.answer).toBe(`A 5th-order Butterworth low-pass filter with fc = ${Number(r.fc.toPrecision(4))} Hz meets the specification: ${Number(r.lossAtFs.toPrecision(4))} dB of loss at 2000 Hz.`);
  });

  it('3 dB passband gives fc close to fp; order 3 for 40 dB a factor of 5 away', () => {
    const r = run('lowpass', '1000', '5000', '3', '40');
    expect(r.n).toBe(3);
    expect(r.fc).toBeCloseTo(1000.79, 1);
    expect(r.factors).toBe('(s + 1)(s² + s + 1)');
  });

  it('high-pass mirrors low-pass', () => {
    const hp = run('highpass', '2000', '1000', '1', '20');
    const lp = run('lowpass', '1000', '2000', '1', '20');
    expect(hp.n).toBe(lp.n);
    expect(hp.lossAtFp).toBeCloseTo(1, 9);
    expect(hp.lossAtFs).toBeCloseTo(lp.lossAtFs, 9);
    expect(hp.fc).toBeCloseTo(2000 * (10 ** 0.1 - 1) ** (1 / 10), 9);
    expect(butterLoss('highpass', hp.n, hp.fc, 1e9)).toBeLessThan(1e-6);
  });

  it('n is the least order on random specs, and the poles give |H|² = 1/(1 + ω^2n)', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const fp = 100 + rnd() * 5000;
      const fs = fp * (1.3 + rnd() * 5);
      const ap = 0.1 + rnd() * 3;
      const as = ap + 5 + rnd() * 60;
      const p = parseButterworth('lowpass', String(fp), String(fs), String(ap), String(as));
      if (!p.values) continue;
      const r = solveButterworth(p.values);
      expect(r.lossAtFp).toBeCloseTo(ap, 6);
      expect(r.lossAtFs).toBeGreaterThanOrEqual(as - 1e-6);
      // One order less cannot meet both edges with any cutoff.
      if (r.n > 1) {
        const m = r.n - 1;
        const fc = fp / (10 ** (ap / 10) - 1) ** (1 / (2 * m));
        expect(butterLoss('lowpass', m, fc, fs)).toBeLessThan(as);
      }
      for (const [re, im] of r.poles) {
        expect(Math.hypot(re, im)).toBeCloseTo(1, 12);
        expect(re).toBeLessThan(1e-12);
      }
      for (const w of [0.3, 1, 2.5]) expect(magFromPoles(r.poles, w) / (1 + w ** (2 * r.n))).toBeCloseTo(1, 9);
    }
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseButterworth>) => parseButterworth(...a).error;
    expect(e('lowpass', '0', '2000', '1', '20')).toBe('Type the passband edge fp in Hz (above 0).');
    expect(e('lowpass', '1000', '', '1', '20')).toBe('Type the stopband edge fs in Hz (above 0).');
    expect(e('lowpass', '1000', '900', '1', '20')).toBe('For a low-pass filter the stopband edge fs must be above the passband edge fp.');
    expect(e('highpass', '1000', '2000', '1', '20')).toBe('For a high-pass filter the stopband edge fs must be below the passband edge fp.');
    expect(e('lowpass', '1000', '2000', '0', '20')).toBe('Type the largest passband loss Ap in dB (above 0, up to 100).');
    expect(e('lowpass', '1000', '2000', '1', 'x')).toBe('Type the least stopband loss As in dB (above 0, up to 300).');
    expect(e('lowpass', '1000', '2000', '20', '10')).toBe('The stopband loss As must be larger than the passband loss Ap.');
    expect(e('lowpass', '1000', '1050', '1', '80')).toBe('This needs order 203; widen the gap between fp and fs or relax Ap and As (the lab goes up to order 20).');
  });
});
