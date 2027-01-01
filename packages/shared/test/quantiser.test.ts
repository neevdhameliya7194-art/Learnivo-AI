import { describe, expect, it } from 'vitest';
import { QUANTISER_LIMITS, parseQuantiser, quantiserLevel, quantiserSineSqnr, solveQuantiser } from '../src/quantiser';

const run = (peak: string, bits: string, samples: string) => {
  const p = parseQuantiser(peak, bits, samples);
  if (!p.values) throw new Error(p.error);
  return solveQuantiser(p.values);
};
const SAMPLES = '1.3, 3.6, 2.3, 0.7, -0.7, -2.4, -3.4';

describe('Uniform PCM quantiser', () => {
  it('textbook: ±4 V and 3 bits give eight 1 V steps', () => {
    const r = run('4', '3', SAMPLES);
    expect(r.levels).toBe(8);
    expect(r.step).toBe(1);
    expect(r.maxError).toBe(0.5);
    expect(r.rows.map((x) => x.level)).toEqual([5, 7, 6, 4, 3, 1, 0]);
    expect(r.rows.map((x) => x.rebuilt)).toEqual([1.5, 3.5, 2.5, 0.5, -0.5, -2.5, -3.5]);
    expect(r.stream).toBe('101 111 110 100 011 001 000');
    expect(r.totalBits).toBe(21);
    expect(r.noisePower).toBeCloseTo(1 / 12, 12);
    expect(r.sineSqnr).toBeCloseTo(19.82, 10);
    expect(r.steps).toEqual([
      'Levels L = 2^n = 2^3 = 8',
      'Step Δ = (Vmax − Vmin) / L = 8 / 8 = 1 V, so the error is at most Δ/2 = 0.5 V',
      'Sample 1: level = ⌊(1.3 + 4) / 1⌋ = 5, code 101, rebuilt at −4 + 5.5 × 1 = 1.5 V, error 0.2 V',
      'Quantisation noise power = Δ²/12 = 0.08333 V²',
      'SQNR of a full-scale sine ≈ 6.02 × 3 + 1.76 = 19.82 dB',
      'These samples: signal power 5.463 V², error power 0.02714 V², SQNR = 10 log₁₀(5.463 / 0.02714) = 23.04 dB',
    ]);
    expect(r.answer).toBe('3 bits give 8 levels 1 V apart, so no sample is off by more than 0.5 V. The 7 samples become 21 bits: 101 111 110 100 011 001 000. A full-scale sine would have an SQNR of about 19.82 dB.');
  });

  it('one more bit halves the step and adds about 6 dB', () => {
    const r = run('4', '4', SAMPLES);
    expect(r.step).toBe(0.5);
    expect(r.stream).toBe('1010 1111 1100 1001 0110 0011 0001');
    expect(r.sineSqnr - run('4', '3', SAMPLES).sineSqnr).toBeCloseTo(6.02, 10);
    expect(r.answer).toBe('4 bits give 16 levels 0.5 V apart, so no sample is off by more than 0.25 V. The 7 samples become 28 bits: 1010 1111 1100 1001 0110 0011 0001. A full-scale sine would have an SQNR of about 25.84 dB.');
    // The rule of thumb is within 0.01 dB of the exact 10 log₁₀(1.5 × 4^n).
    for (let n = 1; n <= 8; n++) expect(Math.abs(quantiserSineSqnr(n) - 10 * Math.log10(1.5 * 4 ** n))).toBeLessThan(0.01);
  });

  it('the edges: +Vmax joins the top step, −Vmax the bottom one, and a boundary goes up', () => {
    const r = run('4', '3', '4, -4, 1, 0, 0.3');
    expect(r.rows.map((x) => x.level)).toEqual([7, 0, 5, 4, 4]);
    expect(r.rows[0]!.error).toBe(-0.5);
    expect(r.rows[1]!.error).toBe(0.5);
    // 0.3 V with 0.1 V steps is exactly on a boundary, where plain floating point would slip a step down.
    expect(quantiserLevel(0.3, 0.4, 3)).toBe(7);
    expect(quantiserLevel(-0.1, 0.4, 3)).toBe(3);
  });

  it('one bit and one sample use singular words; a sample of 0 V alone has no measured SQNR', () => {
    const r = run('4', '1', '4');
    expect(r.answer).toBe('1 bit gives 2 levels 4 V apart, so no sample is off by more than 2 V. The sample becomes 1 bit: 1. A full-scale sine would have an SQNR of about 7.78 dB.');
    expect(r.measuredSqnr).toBeCloseTo(10 * Math.log10(4), 10);
    const zero = run('4', '3', '0');
    expect(zero.measuredSqnr).toBeUndefined();
    expect(zero.steps).toHaveLength(5);
    // A sample that sits exactly on a rebuilt value has no error, so no ratio either.
    expect(run('4', '3', '1.5, -2.5').measuredSqnr).toBeUndefined();
  });

  it('tiny values are written as powers of ten', () => {
    const r = run('1', '8', '0.5, 0.9, −0.25, 0');
    expect(r.steps[1]).toBe('Step Δ = (Vmax − Vmin) / L = 2 / 256 = 0.007813 V, so the error is at most Δ/2 = 0.003906 V');
    expect(r.steps[3]).toBe('Quantisation noise power = Δ²/12 = 5.086 × 10^−6 V²');
    expect(r.stream).toBe('11000000 11110011 01100000 10000000');
  });

  it('random samples: the rebuilt value is the nearest step middle and the error stays within Δ/2', () => {
    let seed = 987654321;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 400; i++) {
      const peak = 1 + Math.floor(rnd() * 20);
      const bits = 1 + Math.floor(rnd() * 8);
      const samples = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => Math.round((rnd() * 2 - 1) * peak * 1000) / 1000);
      const r = solveQuantiser({ peak, bits, samples });
      const middles = Array.from({ length: r.levels }, (_, k) => -peak + (k + 0.5) * r.step);
      r.rows.forEach((row, j) => {
        const x = samples[j]!;
        const nearest = Math.min(...middles.map((m) => Math.abs(m - x)));
        expect(Math.abs(row.error)).toBeLessThanOrEqual(r.step / 2 + 1e-9);
        expect(Math.abs(row.error)).toBeCloseTo(nearest, 9);
        expect(row.rebuilt).toBeCloseTo(middles[row.level]!, 12);
        expect(parseInt(row.code, 2)).toBe(row.level);
        expect(row.code).toHaveLength(bits);
      });
      expect(r.totalBits).toBe(samples.length * bits);
      expect(r.stream.replace(/ /g, '')).toHaveLength(r.totalBits);
      // Levels never fall as the sample rises.
      const sorted = [...r.rows].sort((a, b) => a.sample - b.sample);
      for (let j = 1; j < sorted.length; j++) expect(sorted[j]!.level).toBeGreaterThanOrEqual(sorted[j - 1]!.level);
    }
  });

  it('every error message', () => {
    const e = (a: string, b: string, c: string) => parseQuantiser(a, b, c).error;
    expect(e('', '3', SAMPLES)).toBe('Type the peak voltage as a number above 0, such as 4.');
    expect(e('0', '3', SAMPLES)).toBe('Type the peak voltage as a number above 0, such as 4.');
    expect(e('-4', '3', SAMPLES)).toBe('Type the peak voltage as a number above 0, such as 4.');
    expect(e('1001', '3', SAMPLES)).toBe(`Keep the peak voltage at ${QUANTISER_LIMITS.maxPeak} V or less.`);
    expect(e('4', '3.5', SAMPLES)).toBe('Type the bits per sample as a whole number, such as 3.');
    expect(e('4', '0', SAMPLES)).toBe('Use 1 to 8 bits per sample.');
    expect(e('4', '9', SAMPLES)).toBe('Use 1 to 8 bits per sample.');
    expect(e('4', '3', '  ')).toBe('Type the sample voltages, such as 1.3, 3.6, -2.2.');
    expect(e('4', '3', '1.3, two')).toBe('“two” is not a number. Use values such as 1.3 or -2.2.');
    expect(e('4', '3', Array.from({ length: 13 }, () => '1').join(' '))).toBe('Use 1 to 12 samples; you typed 13.');
    expect(e('4', '3', '1.3, -4.5')).toBe('Every sample must lie between −4 V and +4 V; −4.5 V is outside that range.');
    expect(parseQuantiser(' 2.5 ', ' 4 ', '1;−2 ,.5').values).toEqual({ peak: 2.5, bits: 4, samples: [1, -2, 0.5] });
  });
});
