import { describe, expect, it } from 'vitest';
import { aliasOf, aliasSignal, parseAlias, showAlias, solveAlias, type AliasUnit } from '../src/aliasing';

const run = (f: string, fs: string, unit: AliasUnit = 'Hz') => solveAlias(parseAlias(f, fs, unit).values!);

describe('sampling and aliasing', () => {
  it('7 Hz sampled at 10 Hz looks like 3 Hz (textbook)', () => {
    const r = run('3 7', '10');
    expect(r.nyquistRate).toBe(14);
    expect(r.components.map((c) => c.alias)).toEqual([3, 3]);
    expect(r.collisions).toEqual([{ alias: 3, freqs: [3, 7] }]);
    expect(r.answer).toBe('fs = 10 Hz is below the Nyquist rate 14 Hz: 7 appears as 3 Hz.');
    expect(r.steps).toEqual([
      'Highest frequency fmax = 7 Hz, so the Nyquist rate is 2·fmax = 14 Hz; the folding frequency is fs/2 = 5 Hz.',
      '3 Hz is below fs/2, so it is kept as 3 Hz.',
      '7 Hz: nearest multiple of fs is 1 × 10 = 10 Hz, so it appears at |7 − 10| = 3 Hz.',
      '3 Hz and 7 Hz land on the same 3 Hz, so after sampling they cannot be told apart.',
    ]);
  });
  it('above, at and far below the Nyquist rate', () => {
    expect(run('3 7', '20').answer).toBe('fs = 20 Hz is above the Nyquist rate 14 Hz: no aliasing.');
    const at = run('3 7', '14');
    expect(at.answer).toBe('fs = 14 Hz equals the Nyquist rate: 7 Hz sits exactly at fs/2, so sample faster in practice.');
    expect(at.components[1]!.edge).toBe(true);
    const far = run('25 40 8', '8', 'kHz');
    expect(far.components.map((c) => [c.k, c.alias])).toEqual([[3, 1], [5, 0], [1, 0]]);
    expect(far.answer).toBe('fs = 8 kHz is below the Nyquist rate 80 kHz: 25 appears as 1, 40 appears as 0, 8 appears as 0 kHz.');
    expect(far.steps[2]).toBe('40 kHz: nearest multiple of fs is 5 × 8 = 40 kHz, so it appears at |40 − 40| = 0 kHz (a constant: every sample is the same).');
  });
  it('the samples of the signal and of its alias are identical (independent check)', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 200; k++) {
      const fs = 1 + Math.floor(rnd() * 40);
      const freqs = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => Math.round(rnd() * 200 * 10) / 10 + 0.1);
      const r = solveAlias({ freqs, fs, unit: 'Hz' });
      for (let n = 0; n < 30; n++) expect(aliasSignal(r, n / fs, true)).toBeCloseTo(aliasSignal(r, n / fs, false), 6);
      for (const c of r.components) {
        // Brute force: the smallest |f − m·fs| over all m.
        let best = Infinity;
        for (let m = 0; m <= 300; m++) best = Math.min(best, Math.abs(c.f - m * fs));
        expect(c.alias).toBeCloseTo(best, 9);
        expect(c.alias).toBeLessThanOrEqual(fs / 2 + 1e-9);
      }
    }
  });
  it('aliasOf and formatting', () => {
    expect(aliasOf(0.3, 0.1)).toEqual({ alias: 0, k: 3 });
    expect(aliasOf(1.9, 1)).toEqual({ alias: 0.1, k: 2 });
    expect(showAlias(-2.5)).toBe('−2.5');
    expect(showAlias(1234567)).toBe('1235000');
  });
  it('every error message', () => {
    const err = (f: string, fs: string) => parseAlias(f, fs, 'Hz').error;
    expect(err('', '10')).toBe('Type the signal frequencies, like 3 7.');
    expect(err('1 2 3 4 5 6 7', '10')).toBe('Use at most 6 frequencies.');
    expect(err('3 x', '10')).toBe('"x" is not a frequency; type positive numbers like 3 or 7.5.');
    expect(err('0', '10')).toBe('Each frequency must be more than 0.');
    expect(err('2000000', '10')).toBe('Use frequencies of at most 1,000,000.');
    expect(err('3', '0')).toBe('Type the sampling frequency fs as a positive number, like 10.');
    expect(err('3', '2000000')).toBe('Use a sampling frequency of at most 1,000,000.');
    expect(err('600', '10')).toBe('A frequency of more than 50 × fs is hard to draw; use fs of at least 12.');
    expect(err('3 7', '10')).toBeUndefined();
  });
});
