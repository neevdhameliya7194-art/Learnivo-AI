import { describe, expect, it } from 'vitest';
import { parseResample, solveResample } from '../src/resample';

const run = (fs: string, u: string, d: string, t: string, filter: boolean) => {
  const p = parseResample(fs, u, d, t, filter);
  if (!p.values) throw new Error(p.error);
  return solveResample(p.values);
};

/** Height of each frequency of a real even signal, straight from the DFT sum; bins are 1 Hz apart. */
function heights(x: number[]): number[] {
  const N = x.length;
  return Array.from({ length: Math.floor(N / 2) + 1 }, (_, k) => {
    const c = x.reduce((a, v, n) => a + v * Math.cos((2 * Math.PI * k * n) / N), 0) / N;
    return k === 0 || 2 * k === N ? c : 2 * c;
  });
}

describe('changing the sampling rate', () => {
  it('down by 2, with and without the filter', () => {
    expect(run('8000', '1', '2', '1000 3000', true).answer).toBe('8000 Hz × 1/2 = 4000 Hz. With the filter at 2000 Hz, 1000 Hz is kept and 3000 Hz is removed.');
    const r = run('8000', '1', '2', '500 3000', false);
    expect(r.answer).toBe('8000 Hz × 1/2 = 4000 Hz. Without the filter, a false tone appears at 1000 Hz.');
    expect(r.out).toEqual([
      { f: 500, amp: 1, from: [500], original: true },
      { f: 1000, amp: 1, from: [3000], original: false },
    ]);
  });

  it('up by 3 puts images round each multiple of the old rate', () => {
    const r = run('8000', '3', '1', '1000', true);
    expect(r.mid.map((l) => l.f)).toEqual([1000, 7000, 9000]);
    expect(r.steps[1]).toBe('Put 2 zeros after every sample: the rate is 3 × 8000 = 24000 Hz. Images appear at 7000, 9000 Hz, and every line has 1/3 of its height.');
    expect(r.cutoff).toBe(4000);
    expect(r.outRate).toBe(24000);
  });

  it('a false tone can land on a real one', () => {
    // 28000 Hz, an image of 20000 Hz, folds to 4000 Hz at 32000 Hz.
    const r = run('48000', '2', '3', '4000 20000', false);
    expect(r.out.find((l) => l.f === 4000)).toMatchObject({ amp: 1, from: [4000, 20000], original: true, mixed: true });
    expect(r.steps[3]).toContain('A false tone also lands on the real one at 4000 Hz.');
  });

  it('factors are reduced and a tone exactly at the cut-off is lost', () => {
    expect(run('8000', '4', '6', '1000', true).input).toMatchObject({ up: 2, down: 3 });
    expect(run('8000', '1', '2', '2000', true).lost).toEqual([2000]);
    expect(run('8000', '1', '2', '2000', true).answer).toBe('8000 Hz × 1/2 = 4000 Hz. With the filter at 2000 Hz, nothing is kept and 2000 Hz is removed.');
    expect(run('8000', '1', '2', '1000', false).answer).toBe('8000 Hz × 1/2 = 4000 Hz. Without the filter, nothing goes wrong here.');
  });

  it('matches the DFT of samples that really were stuffed and thinned', () => {
    let seed = 4;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let k = 0; k < 60; k++) {
      const [L, M] = [1 + rnd(4), 1 + rnd(4)];
      const fs = 12 * (2 + rnd(4));
      const tones = [...new Set([1 + rnd(fs / 2 - 1), 1 + rnd(fs / 2 - 1)])];
      const r = run(String(fs), String(L), String(M), tones.join(' '), false);
      const { up, down } = r.input;
      // One second of samples.
      const x = Array.from({ length: fs }, (_, n) => tones.reduce((a, t) => a + Math.cos((2 * Math.PI * t * n) / fs), 0));
      const stuffed = x.flatMap((v) => [v, ...Array<number>(up - 1).fill(0)]);
      const thin = stuffed.filter((_, i) => i % down === 0);
      expect(thin.length).toBe(r.outRate);
      for (const [lines, sig] of [[r.mid, stuffed], [r.out, thin]] as const) {
        heights(sig).forEach((h, f) => expect(h).toBeCloseTo(lines.find((l) => Math.abs(l.f - f) < 1e-6)?.amp ?? 0, 8));
      }
    }
  });

  it('clear mistakes', () => {
    const e = (fs: string, u: string, d: string, t: string) => parseResample(fs, u, d, t, true).error;
    for (const f of ['0', '1000001', '8.5']) expect(e(f, '1', '1', '1')).toBe('The sampling rate is a whole number of hertz from 1 to 1000000.');
    for (const u of ['0', '9', '']) expect(e('8000', u, '1', '1')).toBe('L and M are whole numbers from 1 to 8.');
    expect(e('8000', '1', '2', '')).toBe('Type the frequency of at least one tone.');
    expect(e('8000', '1', '2', '1 2 3 4 5')).toBe('Use at most 4 tones.');
    expect(e('8000', '1', '2', '0')).toBe('Tones are whole numbers of hertz, at least 1.');
    expect(e('8000', '1', '2', '4000')).toBe('4000 Hz is not below half the sampling rate (4000 Hz), so these samples cannot hold it.');
    expect(e('8000', '1', '2', '5 5')).toBe('The same tone is listed twice.');
  });
});
