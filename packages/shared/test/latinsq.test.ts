import { describe, expect, it } from 'vitest';
import { parseLatin, solveLatin } from '../src/latinsq';

const run = (text: string, alpha: 0.1 | 0.05 | 0.01 = 0.05) => {
  const p = parseLatin(text, alpha);
  if (!p.values) throw new Error(p.error);
  return solveLatin(p.values);
};
const error = (text: string) => parseLatin(text, 0.05).error;

describe('Latin square design', () => {
  it('a 3 × 3 square by hand', () => {
    const r = run('A1 B2 C6\nB4 C9 A2\nC8 A3 B1');
    // Totals: rows 9, 15, 12; columns 13, 14, 9; A 6, B 7, C 23; G = 36, G²/9 = 144, Σx² = 216.
    expect(r.treatments.totals).toEqual([6, 7, 23]);
    expect(r.sst).toBeCloseTo(72, 10);
    expect(r.rows.ss).toBeCloseTo(6, 10);
    expect(r.columns.ss).toBeCloseTo((169 + 196 + 81) / 3 - 144, 10);
    expect(r.treatments.ss).toBeCloseTo((36 + 49 + 529) / 3 - 144, 10);
    expect(r.sse).toBeCloseTo(72 - 6 - 14 / 3 - 182 / 3, 10);
    expect(r.dfe).toBe(2);
    // F(2, 2) has the closed form p = 1 ÷ (1 + F).
    expect(r.treatments.p).toBeCloseTo(1 / (1 + r.treatments.f), 8);
    expect(r.critical).toBeCloseTo(19, 2);
  });

  it('matches least squares worked out another way for random squares', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 3 + (t % 4);
      const letters = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i + j) % n)).sort(() => rnd() - 0.5);
      const values = letters.map((row) => row.map((x) => Math.round(50 + 5 * x + rnd() * 20)));
      const r = solveLatin({ letters, values, alpha: 0.05 });
      expect(r.rows.ss + r.columns.ss + r.treatments.ss + r.sse).toBeCloseTo(r.sst, 6);
      // Sweep out row, column and letter means one after another: the design is balanced, so what is left is the error.
      const left = values.map((row) => row.slice());
      const sweep = (group: (i: number, j: number) => number) => {
        const sum: number[] = Array(n).fill(0);
        left.forEach((row, i) => row.forEach((x, j) => (sum[group(i, j)]! += x / n)));
        left.forEach((row, i) => row.forEach((_, j) => (row[j]! -= sum[group(i, j)]!)));
      };
      sweep((i) => i);
      sweep((_, j) => j);
      sweep((i, j) => letters[i]![j]!);
      expect(left.flat().reduce((a, x) => a + x * x, 0)).toBeCloseTo(r.sse, 6);
      expect(r.treatments.reject).toBe(r.treatments.p < 0.05);
      expect(r.means.reduce((a, b) => a + b, 0) / n).toBeCloseTo(values.flat().reduce((a, b) => a + b, 0) / (n * n), 8);
    }
  });

  it('adding a constant to a row changes only the row part', () => {
    const a = run('A1 B2 C6\nB4 C9 A2\nC8 A3 B1');
    const b = run('A101 B102 C106\nB4 C9 A2\nC8 A3 B1');
    expect(b.treatments.f).toBeCloseTo(a.treatments.f, 6);
    expect(b.columns.f).toBeCloseTo(a.columns.f, 6);
    expect(b.rows.f).toBeGreaterThan(a.rows.f);
    expect(b.plainF).toBeLessThan(a.plainF);
  });

  it('explains every mistake', () => {
    expect(error('A1 B2; B1 A2')).toBe('Type 3 to 6 rows, one on each line; there are 2.');
    expect(error('A1 B2; B1 C2 A3; C1 A2 B3')).toBe('Row 1 has 2 cells, but a square with 3 rows needs 3.');
    expect(error('A1 B2 D3; B1 C2 A3; C1 A2 B3')).toBe('Row 1: "D3" is not readable. Write a letter from A to C and the result together, such as A12.');
    expect(error('A1 B2 A3; B1 C2 A3; C1 A2 B3')).toBe('Row 1 has A twice. Every letter must stand once in each row.');
    expect(error('A1 B2 C3; A1 C2 B3; C1 A2 B3')).toBe('Column 1 has A twice. Every letter must stand once in each column.');
    expect(error('A1 B2 C3; B2 C3 A1; C3 A1 B2')).toContain('the error is 0 and F cannot be worked out.');
  });
});
