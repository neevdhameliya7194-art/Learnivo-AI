import { describe, expect, it } from 'vitest';
import { FIR_WINDOWS, firWindowValue, parseFirwin, solveFirwin, type FirType, type FirWindow } from '../src/firwin';

const run = (n: string, fs: string, fc: string, type: FirType = 'lowpass', window: FirWindow = 'hamming') => {
  const p = parseFirwin(n, fs, fc, type, window);
  if (!p.values) throw new Error(p.error);
  return solveFirwin(p.values);
};

/** |H(e^jω)| straight from the DTFT sum, independent of the cosine form the app uses. */
const dtft = (h: number[], w: number) => {
  let re = 0;
  let im = 0;
  h.forEach((v, n) => {
    re += v * Math.cos(w * n);
    im -= v * Math.sin(w * n);
  });
  return Math.hypot(re, im);
};

describe('FIR design by windowing', () => {
  it('textbook 21-tap Hamming low-pass, fc = 1 kHz at fs = 8 kHz', () => {
    const r = run('21', '8000', '1000');
    expect(r.alpha).toBe(10);
    expect(r.wc).toBe(0.25);
    expect(r.taps[10]!.ideal).toBe(0.25);
    expect(r.taps[11]!.ideal).toBeCloseTo(Math.sin(Math.PI / 4) / Math.PI, 14);
    expect(r.taps[0]!.w).toBeCloseTo(0.08, 14);
    expect(r.answer).toBe('21-tap low-pass with a Hamming window: −6.005 dB at 1000 Hz, stopband attenuation 49.83 dB.');
    expect(r.lines[5]).toBe('Transition band ≈ 8π/N rad/sample = 1524 Hz wide, so the passband ends near 238.1 Hz and the stopband starts near 1762 Hz');
  });

  it('measured attenuation follows the textbook order for 51 taps', () => {
    const att = (['rect', 'hann', 'hamming', 'blackman'] as const).map((w) => run('51', '8000', '1000', 'lowpass', w).attenuation!);
    att.forEach((a, i) => expect(Math.abs(a - Object.values(FIR_WINDOWS)[i]!.textbook)).toBeLessThan(3));
    expect([...att].sort((x, y) => x - y)).toEqual(att);
  });

  it('a high-pass is a delayed impulse minus the low-pass', () => {
    const lp = run('31', '1000', '200', 'lowpass', 'rect');
    const hp = run('31', '1000', '200', 'highpass', 'rect');
    hp.taps.forEach((t, i) => expect(t.h).toBeCloseTo((i === 15 ? 1 : 0) - lp.taps[i]!.h, 14));
    expect(hp.lines[5]).toContain('the stopband ends near');
    expect(Math.abs(hp.response[0]!.mag)).toBeLessThan(0.15);
  });

  it('random designs: symmetric taps, DC gain, and the response matches the DTFT', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 200; t++) {
      const n = 3 + 2 * Math.floor(rnd() * 40);
      const fs = 1000 + Math.floor(rnd() * 47000);
      const fc = Math.max(1, Math.floor(rnd() * (fs / 2 - 2)) + 1);
      const type: FirType = rnd() < 0.5 ? 'lowpass' : 'highpass';
      const window = (['rect', 'hann', 'hamming', 'blackman'] as const)[Math.floor(rnd() * 4)]!;
      const r = solveFirwin({ n, fs, fc, type, window });
      const h = r.taps.map((x) => x.h);
      h.forEach((v, i) => expect(v).toBeCloseTo(h[n - 1 - i]!, 12));
      for (const p of [0, 37, 200, 400]) expect(r.response[p]!.mag).toBeCloseTo(dtft(h, (2 * Math.PI * r.response[p]!.f) / fs), 9);
      // DC gain = sum of taps.
      expect(r.response[0]!.mag).toBeCloseTo(Math.abs(h.reduce((s, v) => s + v, 0)), 12);
      r.taps.forEach((x) => expect(x.w).toBeCloseTo(firWindowValue(window, x.n, n), 14));
      expect(r.taps[0]!.w).toBeLessThanOrEqual(1);
    }
  });

  it('too few taps leaves no stopband', () => {
    const r = run('3', '1000', '50', 'lowpass', 'blackman');
    expect(r.attenuation).toBeNull();
    expect(r.lines[6]).toBe('The transition band covers the whole upper band: use more taps to get a stopband');
  });

  it('clear mistakes', () => {
    expect(parseFirwin('x', '8000', '1000', 'lowpass', 'rect').error).toBe('Enter the number of taps N as a number.');
    expect(parseFirwin('201', '8000', '1000', 'lowpass', 'rect').error).toBe('Keep the number of taps N between 3 and 101.');
    expect(parseFirwin('20', '8000', '1000', 'lowpass', 'rect').error).toBe('Use an odd whole number of taps, such as 21, so the filter has a centre tap.');
    expect(parseFirwin('21', '0', '1000', 'lowpass', 'rect').error).toBe('Keep the sampling frequency (Hz) between 1 and 1000000000.');
    expect(parseFirwin('21', '8000', '4000', 'lowpass', 'rect').error).toBe('The cut-off must be above 0 and below half the sampling frequency (4000 Hz).');
    expect(parseFirwin('21', '8000', '', 'lowpass', 'rect').error).toBe('Enter the cut-off frequency (Hz) as a number.');
  });
});
