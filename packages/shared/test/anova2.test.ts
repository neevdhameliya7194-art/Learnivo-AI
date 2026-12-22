import { describe, expect, it } from 'vitest';
import { parseAnova2, solveAnova2 } from '../src/anova2';
import { solveAnova } from '../src/anova';

const run = (text: string, alpha: 0.1 | 0.05 | 0.01 = 0.05) => {
  const p = parseAnova2(text, alpha);
  if (!p.values) throw new Error(p.error);
  return solveAnova2(p.values);
};

describe('Two-way ANOVA', () => {
  it('a 3 × 4 table worked by hand', () => {
    // Row totals 18, 24, 36; column totals 15, 18, 21, 24; G = 78, G²/N = 507, Σx² = 566.
    const r = run('3 4 5 6\n4 6 7 7\n8 8 9 11');
    expect(r.sst).toBeCloseTo(59, 10);
    expect(r.rows.ss).toBeCloseTo((18 ** 2 + 24 ** 2 + 36 ** 2) / 4 - 507, 10);
    expect(r.columns.ss).toBeCloseTo((15 ** 2 + 18 ** 2 + 21 ** 2 + 24 ** 2) / 3 - 507, 10);
    expect(r.sse).toBeCloseTo(59 - 42 - 15, 10);
    expect([r.rows.df, r.columns.df, r.dfe]).toEqual([2, 3, 6]);
    expect(r.rows.f).toBeCloseTo(63, 8);
    expect(r.columns.f).toBeCloseTo(15, 8);
    // Printed tables: F(2, 6) = 5.14, F(3, 6) = 4.76.
    expect(r.rows.critical).toBeCloseTo(5.14, 2);
    expect(r.columns.critical).toBeCloseTo(4.76, 2);
    expect(r.answer).toBe('At the 5% level, both the row means and the column means differ.');
  });

  it('with two columns, F for the columns is the square of the paired t', () => {
    const a = [12, 15, 11, 18, 14];
    const b = [14, 18, 12, 19, 18];
    const r = run(a.map((x, i) => `${x} ${b[i]}`).join('\n'));
    const d = a.map((x, i) => b[i]! - x);
    const m = d.reduce((x, y) => x + y, 0) / 5;
    const sd = Math.sqrt(d.reduce((x, y) => x + (y - m) ** 2, 0) / 4);
    expect(r.columns.f).toBeCloseTo((m / (sd / Math.sqrt(5))) ** 2, 8);
  });

  it('random tables: parts add up, error matches the interaction contrasts, and one-way agrees', () => {
    let seed = 31;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let t = 0; t < 150; t++) {
      const R = 2 + rnd(5);
      const C = 2 + rnd(5);
      const data = Array.from({ length: R }, () => Array.from({ length: C }, () => rnd(400) / 10 - 10));
      const text = data.map((x) => x.join(' ')).join('\n');
      if (!parseAnova2(text, 0.05).values) continue;
      const r = run(text);
      expect(r.rows.ss + r.columns.ss + r.sse).toBeCloseTo(r.sst, 6);
      let contrast = 0;
      for (let i = 0; i < R; i++)
        for (let k = i + 1; k < R; k++)
          for (let j = 0; j < C; j++) for (let l = j + 1; l < C; l++) contrast += (data[i]![j]! - data[i]![l]! - data[k]![j]! + data[k]![l]!) ** 2;
      expect(r.sse).toBeCloseTo(contrast / (R * C), 6);
      const one = solveAnova({ names: data[0]!.map((_, j) => String(j)), groups: data[0]!.map((_, j) => data.map((x) => x[j]!)), alpha: 0.05 });
      expect(r.oneWayF).toBeCloseTo(one.f, 6);
      expect(r.oneWayP).toBeCloseTo(one.p, 8);
      // Adding a constant to one row moves only the rows.
      const moved = run(data.map((x, i) => (i ? x : x.map((v) => v + 5)).join(' ')).join('\n'));
      expect(moved.columns.f).toBeCloseTo(r.columns.f, 5);
    }
  });

  it('clear mistakes', () => {
    const e = (t: string) => parseAnova2(t, 0.05).error;
    expect(e('1 2 3')).toBe('Type 2 to 8 rows, one on each line.');
    expect(e('1 2 3\n4 x 6')).toBe('Row 2: "x" is not a number this lab can use.');
    expect(e('1\n2')).toBe('Each row needs 2 to 8 numbers.');
    expect(e('1 2 3\n4 5')).toBe('Row 2 has 2 numbers but row 1 has 3. Every cell needs one value.');
    expect(e('1 2 3\n2 3 4')).toBe('The rows and columns explain the values exactly, so the error is 0 and F cannot be worked out.');
  });
});
