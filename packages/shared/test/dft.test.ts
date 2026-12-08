import { describe, expect, it } from 'vitest';
import { dft, fft, magnitude, phaseDeg, realSamples, showComplex, twiddle, type DftResult, type FftResult } from '../src/dft';

const shown = (r: { output: { re: number; im: number }[] }) => r.output.map(showComplex);

describe('DFT', () => {
  it('the 4-point DFT of 1, 2, 3, 4 (a standard exam question)', () => {
    const r = dft(realSamples([1, 2, 3, 4]), 4) as DftResult;
    expect(shown(r)).toEqual(['10', '−2 + 2j', '−2', '−2 − 2j']);
    expect(r.steps[1]).toBe('X[1] = (1)(1) + (2)(−j) + (3)(−1) + (4)(j) = −2 + 2j');
    expect(r.twiddles.map(showComplex)).toEqual(['1', '−j', '−1', 'j']);
    expect(r.notes.join(' ')).toContain('complex conjugate');
  });
  it('pads with zeros: x = 1, 1 as a 4-point DFT', () => {
    const r = dft(realSamples([1, 1]), 4) as DftResult;
    expect(shown(r)).toEqual(['2', '1 − j', '0', '1 + j']);
    expect(r.notes[0]).toBe('x[n] has 2 values, so 2 zeros were added to make 4 points.');
  });
  it('the 8-point DFT of a unit impulse is all ones; magnitude and phase', () => {
    expect(shown(dft(realSamples([1]), 8) as DftResult)).toEqual(Array(8).fill('1'));
    const z = { re: -2, im: 2 };
    expect(magnitude(z)).toBe(2.828);
    expect(phaseDeg(z)).toBe(135);
    expect(showComplex(twiddle(8, 1))).toBe('0.7071 − 0.7071j');
  });
  it('the inverse DFT undoes the DFT (random real inputs, every N)', () => {
    let seed = 13;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let t = 0; t < 200; t++) {
      const N = 2 + rnd(15);
      const xs = Array.from({ length: 1 + rnd(N) }, () => rnd(21) - 10);
      const X = (dft(realSamples(xs), N) as DftResult).output;
      const back = (dft(X, N, true) as DftResult).output;
      back.forEach((v, i) => {
        expect(v.re).toBeCloseTo(xs[i] ?? 0, 2);
        expect(v.im).toBeCloseTo(0, 2);
      });
    }
  });
  it('rejects mistakes', () => {
    expect(dft(realSamples([1, 2, 3]), 2)).toEqual({ error: 'There are 3 samples, more than N = 2. Use a larger N.' });
    expect(dft(realSamples([1]), 17)).toHaveProperty('error');
    expect(fft(realSamples([1]), 6)).toEqual({ error: 'The radix-2 FFT needs N to be 2, 4, 8 or 16.' });
  });
});

describe('FFT', () => {
  it('8-point decimation in time: bit-reversed order and three stages', () => {
    const r = fft(realSamples([1, 2, 3, 4, 4, 3, 2, 1]), 8) as FftResult;
    expect(r.order).toEqual([0, 4, 2, 6, 1, 5, 3, 7]);
    expect(r.stages).toHaveLength(3);
    expect(r.stages[0]!.butterflies).toHaveLength(4);
    expect(shown(r)).toEqual(shown(dft(realSamples([1, 2, 3, 4, 4, 3, 2, 1]), 8) as DftResult));
    expect(showComplex(r.output[1]!)).toBe('−5.828 − 2.414j');
    expect(r.multiplications).toEqual({ fft: 12, direct: 64 });
  });
  it('matches the direct DFT for random inputs and every power of two', () => {
    let seed = 21;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let t = 0; t < 200; t++) {
      const N = [2, 4, 8, 16][rnd(4)]!;
      const xs = Array.from({ length: 1 + rnd(N) }, () => rnd(19) - 9);
      const a = (fft(realSamples(xs), N) as FftResult).output;
      const b = (dft(realSamples(xs), N) as DftResult).output;
      a.forEach((v, i) => {
        expect(v.re).toBeCloseTo(b[i]!.re, 2);
        expect(v.im).toBeCloseTo(b[i]!.im, 2);
      });
    }
  });
});
