import { describe, expect, it } from 'vitest';
import { MEDIANFILT_EXAMPLES, parseMedianFilt, solveMedianFilt } from '../src/medianfilt';

const run = (x: string, window: number) => {
  const p = parseMedianFilt({ x, window });
  if (!p.values) throw new Error(p.error);
  return solveMedianFilt(p.values);
};
let seed = 11;
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

describe('Median filter', () => {
  it('removes one spike, while the average spreads it over three samples', () => {
    const r = run('10 10 10 40 10 10 10', 3);
    expect(r.steps.map((s) => s.median)).toEqual([10, 10, 10, 10, 10, 10, 10]);
    expect(r.steps.map((s) => s.mean)).toEqual([10, 10, 20, 20, 20, 10, 10]);
    expect([r.worst, r.medianChanged, r.meanChanged]).toEqual([3, 1, 3]);
  });

  it('agrees with the definition of a median on random signals, without sorting', () => {
    for (let t = 0; t < 400; t++) {
      const n = 7 + Math.floor(rnd() * 17);
      const x = Array.from({ length: n }, () => Math.floor(rnd() * 40) - 20);
      const size = [3, 5, 7][t % 3]!;
      const half = (size - 1) / 2;
      for (const s of run(x.join(' '), size).steps) {
        // Take the window straight from the padded signal.
        const w = [...Array(half).fill(x[0]), ...x, ...Array(half).fill(x[n - 1])].slice(s.n, s.n + size);
        expect(w).toContain(s.median);
        expect(w.filter((v) => v < s.median).length).toBeLessThanOrEqual(half);
        expect(w.filter((v) => v > s.median).length).toBeLessThanOrEqual(half);
        expect(s.mean * size).toBeCloseTo(w.reduce((a, b) => a + b, 0), 9);
      }
    }
  });

  it('leaves every rising or falling signal alone', () => {
    for (let t = 0; t < 100; t++) {
      const x = Array.from({ length: 12 }, () => Math.floor(rnd() * 100)).sort((a, b) => (t % 2 ? a - b : b - a));
      const r = run(x.join(' '), [3, 5, 7][t % 3]!);
      expect(r.medianChanged).toBe(0);
      expect(r.answer).toMatch(/^The median filter changes nothing here\./);
    }
  });

  it('removes a burst of up to r samples from a flat signal, and keeps a longer one', () => {
    for (const size of [3, 5, 7])
      for (let width = 1; width <= 5; width++) {
        const x = Array.from({ length: 21 }, (_, i) => (i >= 8 && i < 8 + width ? 50 : 5));
        const r = run(x.join(' '), size);
        expect(r.steps.map((s) => s.median)).toEqual(width <= r.burst ? x.map(() => 5) : x);
      }
  });

  it('turns a fast wave upside down', () => {
    const r = run('0 30 0 30 0 30 0', 3);
    expect(r.steps.map((s) => s.median)).toEqual([0, 0, 30, 0, 30, 0, 0]);
  });

  it('examples work and mistakes are explained', () => {
    for (const e of MEDIANFILT_EXAMPLES) expect(parseMedianFilt(e.fields).error).toBeUndefined();
    expect(parseMedianFilt({ x: '1 2 3', window: 3 }).error).toBe('Type 5 to 24 samples with spaces between, such as 10 11 60 12 11.');
    expect(parseMedianFilt({ x: '1 2 a 4 5', window: 3 }).error).toBe('"a" is not a sample. Use numbers from −999 to 999.');
    expect(parseMedianFilt({ x: '1 2 3 4 5', window: 4 }).error).toBe('The window is 3, 5 or 7 samples.');
    expect(parseMedianFilt({ x: '1 2 3 4 5', window: 7 }).error).toBe('A window of 7 needs at least 7 samples.');
  });
});
