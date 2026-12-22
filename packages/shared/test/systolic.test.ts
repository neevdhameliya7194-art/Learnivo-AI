import { describe, expect, it } from 'vitest';
import { parseSystolic, solveSystolic } from '../src/systolic';

const run = (a: string, b: string) => {
  const p = parseSystolic(a, b);
  if (!p.values) throw new Error(p.error);
  return solveSystolic(p.values);
};
const error = (a: string, b = '1') => parseSystolic(a, b).error;

describe('Systolic array', () => {
  it('2 × 2 by hand', () => {
    const r = run('1 2\n3 4', '5 6\n7 8');
    expect(r.product).toEqual([[19, 22], [43, 50]]);
    expect(r.beats).toBe(4);
    expect(r.frames.map((f) => f.busy)).toEqual([0, 1, 3, 3, 1]);
    // Beat 2: 1,1 adds 2 × 7; 1,2 gets the passed-on 1 and a new 6; 2,1 a new 3 and the passed-on 5.
    expect(r.frames[2]!.cells.map((x) => x.map((c) => [c.a, c.b, c.sum]))).toEqual([[[2, 7, 19], [1, 6, 6]], [[3, 5, 15], [null, null, 0]]]);
    expect(r.answer).toBe('The product is ready after 4 beats: [19, 22] [43, 50].');
  });

  it('a square n × n product takes 3n − 2 beats', () => {
    for (const n of [1, 2, 3, 4]) {
      const m = Array.from({ length: n }, () => Array(n).fill('1').join(' ')).join('\n');
      expect(run(m, m).beats).toBe(3 * n - 2);
      expect(run(m, m).use).toBeCloseTo((n * n * n) / ((3 * n - 2) * n * n), 12);
    }
    expect(run('3', '−4').answer).toBe('The product is ready after 1 beat: [−12].');
  });

  it('random matrices: the plain product, every pair meets in the right cell and beat, and the last beat is needed', () => {
    let seed = 3;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 400; t++) {
      const [n, k, m] = [1 + rnd(4), 1 + rnd(4), 1 + rnd(4)];
      const mk = (r: number, c: number) => Array.from({ length: r }, () => Array.from({ length: c }, () => rnd(199) - 99));
      const [a, b] = [mk(n, k), mk(k, m)];
      const r = solveSystolic({ a, b });
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          expect(r.product[i]![j]).toBe(a[i]!.reduce((s, x, q) => s + x * b[q]![j]!, 0));
          for (let beat = 1; beat <= r.beats; beat++) {
            // Term q of cell i, j is worked out at beat i + j + q + 1 (counting from 0).
            const q = beat - 1 - i - j;
            const cell = r.frames[beat]!.cells[i]![j]!;
            expect([cell.a, cell.b]).toEqual(q >= 0 && q < k ? [a[i]![q], b[q]![j]] : [null, null]);
          }
        }
      expect(r.frames.reduce((s, f) => s + f.busy, 0)).toBe(n * k * m);
      expect(r.frames.length).toBe(r.beats + 1);
      expect(r.frames.at(-1)!.busy).toBeGreaterThan(0);
    }
  });

  it('mistakes', () => {
    expect(error('')).toBe('Write the rows of A, one on each line.');
    expect(error('1 x')).toBe('Matrix A takes whole numbers from −99 to 99, with spaces between them.');
    expect(error('1', '1.5')).toBe('Matrix B takes whole numbers from −99 to 99, with spaces between them.');
    expect(error('1 2\n3')).toBe('Every row of A needs the same number of entries.');
    expect(error('1 2 3 4 5')).toBe('Matrix A can be at most 4 × 4.');
    expect(error('1 2', '1 2')).toBe('A has 2 columns and B has 1 row. These must be equal.');
    expect(error('1', '1\n2')).toBe('A has 1 column and B has 2 rows. These must be equal.');
  });
});
