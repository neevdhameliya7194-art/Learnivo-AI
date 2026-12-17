import { describe, expect, it } from 'vitest';
import { CONTAB_EXAMPLES, parseContab, solveContab } from '../src/contab';
import { chiTail } from '../src/chisq';

const run = (table: string, yates = false, alpha: 0.1 | 0.05 | 0.01 = 0.05) => {
  const p = parseContab(table, alpha, yates);
  if (!p.values) throw new Error(p.error);
  return solveContab(p.values);
};

/** A tiny seeded random number generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Chi-square test of independence', () => {
  it('a 2 × 2 table by hand, with and without Yates', () => {
    const r = run(CONTAB_EXAMPLES[0].table);
    expect(r.expected).toEqual([
      [37.5, 22.5],
      [37.5, 22.5],
    ]);
    expect(r.parts.flat()).toEqual([1.5, 2.5, 1.5, 2.5]);
    expect(r.chi).toBeCloseTo(8, 12);
    expect(r.df).toBe(1);
    expect(r.p).toBeCloseTo(0.004678, 5);
    expect(r.answer).toBe("χ² = 8 with 1 degree of freedom (p = 0.0047): reject independence at 5%. Cramér's V = 0.2582.");
    const y = run(CONTAB_EXAMPLES[1].table, true);
    expect(y.corrected).toBe(true);
    // (|45 − 37.5| − 0.5)² = 49: 49/37.5 + 49/22.5, twice.
    expect(y.chi).toBeCloseTo(2 * (49 / 37.5 + 49 / 22.5), 12);
    expect(y.chiPlain).toBeCloseTo(8, 12);
    expect(y.steps[3]).toBe("With Yates' correction: χ² = Σ(|O − E| − 0.5)² ÷ E = 1.307 + 2.178 + 1.307 + 2.178 = 6.969 (without it 8).");
  });

  it('a 3 × 3 table: 4 degrees of freedom and Cramér’s V', () => {
    const r = run(CONTAB_EXAMPLES[2].table);
    expect(r.rowTotals).toEqual([40, 40, 40]);
    expect(r.colTotals).toEqual([40, 45, 35]);
    expect(r.chi).toBeCloseTo(16.8, 9);
    expect(r.df).toBe(4);
    expect(r.critical).toBe(9.488);
    expect(r.cramerV).toBeCloseTo(Math.sqrt(16.8 / 240), 12);
    expect(r.reject).toBe(true);
    expect(run(CONTAB_EXAMPLES[2].table, false, 0.01).critical).toBe(13.277);
  });

  it('small expected counts give a warning, and Yates is ignored beyond 2 × 2', () => {
    const r = run(CONTAB_EXAMPLES[3].table, true);
    expect(r.smallCells).toBe(2);
    expect(r.answer).toBe("χ² = 2.025 with 1 degree of freedom (p = 0.1547): do not reject independence at 5%. Cramér's V = 0.4472.");
    expect(r.steps.at(-1)).toBe("Warning: 2 cells have expected counts below 5, so the chi-square approximation is rough; Yates' correction or Fisher's exact test is safer.");
    const big = run('10 20 30; 30 20 10', true);
    expect(big.corrected).toBe(false);
    expect(big.chi).toBeCloseTo(big.chiPlain, 12);
    // Perfectly proportional rows: χ² = 0.
    expect(run('10 20; 30 60').chi).toBeCloseTo(0, 12);
    expect(run('10 20; 30 60').answer).toContain('do not reject');
  });

  it('agrees with the 2 × 2 shortcut and is unchanged by swapping rows, columns or transposing', () => {
    const r = rng(3);
    for (let k = 0; k < 300; k++) {
      const rows = 2 + Math.floor(r() * 3);
      const cols = 2 + Math.floor(r() * 3);
      const t = Array.from({ length: rows }, () => Array.from({ length: cols }, () => 1 + Math.floor(r() * 40)));
      const text = (m: number[][]) => m.map((row) => row.join(' ')).join('; ');
      const a = run(text(t));
      const tr = run(text(t[0]!.map((_, j) => t.map((row) => row[j]!))));
      const sw = run(text([...t].reverse()));
      expect(tr.chi).toBeCloseTo(a.chi, 9);
      expect(sw.chi).toBeCloseTo(a.chi, 9);
      // Σ O²/E − N is the same statistic.
      const alt = t.flat().reduce((s, o, idx) => s + o ** 2 / a.expected[Math.floor(idx / cols)]![idx % cols]!, 0) - a.total;
      expect(a.chi).toBeCloseTo(alt, 8);
      expect(a.cramerV).toBeGreaterThanOrEqual(0);
      expect(a.cramerV).toBeLessThanOrEqual(1 + 1e-12);
      expect(a.p).toBeCloseTo(chiTail(a.chi, a.df), 12);
      if (rows === 2 && cols === 2) {
        const [[p, q], [s, u]] = t as [[number, number], [number, number]];
        const n = p + q + s + u;
        expect(a.chi).toBeCloseTo((n * (p * u - q * s) ** 2) / ((p + q) * (s + u) * (p + s) * (q + u)), 9);
      }
    }
  });

  it('complete association gives V = 1', () => {
    expect(run('20 0; 0 30').cramerV).toBeCloseTo(1, 12);
    expect(run('10 0 0; 0 10 0; 0 0 10').cramerV).toBeCloseTo(1, 12);
  });

  it('rejects mistakes with friendly messages', () => {
    expect(parseContab('', 0.05, false).error).toBe('Enter the table of counts, one row per line or separated by semicolons, such as "45 15; 30 30".');
    expect(parseContab('1 2; 3 x', 0.05, false).error).toBe('In row 2, "x" is not a count: use whole numbers from 0 to 1,000,000.');
    expect(parseContab('1 2; 3 -4', 0.05, false).error).toBe('In row 2, "-4" is not a count: use whole numbers from 0 to 1,000,000.');
    expect(parseContab('1 2.5; 3 4', 0.05, false).error).toBe('In row 1, "2.5" is not a count: use whole numbers from 0 to 1,000,000.');
    expect(parseContab('1 2; 3 4 5', 0.05, false).error).toBe('Every row needs the same number of counts: row 1 has 2, row 2 has 3.');
    expect(parseContab('1 2 3', 0.05, false).error).toBe('The table needs at least 2 rows and 2 columns.');
    expect(parseContab('1;2', 0.05, false).error).toBe('The table needs at least 2 rows and 2 columns.');
    expect(parseContab('1 1 1 1 1 1; 1 1 1 1 1 1', 0.05, false).error).toBe('Use at most 5 rows and 5 columns.');
    expect(parseContab('1 1 1 1 1; 1 1 1 1 1; 1 1 1 1 1; 1 1 1 1 1', 0.05, false).error).toBe('(rows − 1) × (columns − 1) is 12; the critical value table here goes up to 11 degrees of freedom.');
    expect(parseContab('0 0; 1 2', 0.05, false).error).toBe('Row 1 adds up to 0: every row and column needs at least one count.');
    expect(parseContab('0 1; 0 2', 0.05, false).error).toBe('Column 1 adds up to 0: every row and column needs at least one count.');
  });

  it('every example parses', () => {
    for (const e of CONTAB_EXAMPLES) expect(parseContab(e.table, 0.05, e.yates).values).toBeDefined();
  });
});
