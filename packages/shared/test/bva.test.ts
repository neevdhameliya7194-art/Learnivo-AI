import { describe, expect, it } from 'vitest';
import { parseBva, solveBva, type BvaMode } from '../src/bva';

const run = (text: string, mode: string) => {
  const p = parseBva(text, mode);
  if (!p.values) throw new Error(p.error);
  return solveBva(p.values);
};

describe('Boundary value analysis', () => {
  it('textbook: two inputs, normal BVA gives 4n + 1 = 9 cases', () => {
    const r = run('a 1 100; b 1 100', 'normal');
    expect(r.points[0]!.values).toEqual([1, 2, 50, 99, 100]);
    expect(r.count).toBe(9);
    expect(r.cases[0]).toEqual({ values: [50, 50], label: 'all nominal', valid: true });
    expect(r.cases.map((c) => c.values.join(','))).toEqual(['50,50', '1,50', '2,50', '99,50', '100,50', '50,1', '50,2', '50,99', '50,100']);
    expect(r.cases[1]!.label).toBe('a = min');
    expect(r.answer).toBe('Normal boundary value analysis of 2 inputs gives 9 test cases (4n + 1 = 4 × 2 + 1).');
  });

  it('robust adds the invalid min−1 and max+1 for each input', () => {
    const r = run('age 18 60', 'robust');
    expect(r.points[0]!.values).toEqual([17, 18, 19, 39, 59, 60, 61]);
    expect(r.count).toBe(7);
    expect(r.invalidCount).toBe(2);
    expect(r.cases.filter((c) => !c.valid).map((c) => c.label)).toEqual(['age = min−1', 'age = max+1']);
    expect(r.answer).toBe('Robust boundary value analysis of 1 input gives 7 test cases (6n + 1 = 6 × 1 + 1), 2 of them invalid.');
  });

  it('counts match the formulas, and every variant agrees with a brute-force check', () => {
    const formula: Record<BvaMode, (n: number) => number> = { normal: (n) => 4 * n + 1, robust: (n) => 6 * n + 1, worst: (n) => 5 ** n, robustworst: (n) => 7 ** n };
    const specs = ['x -10 10', 'x 0 4; y 5 20', 'p 1 31; q 1 12; r 1900 2100'];
    for (const spec of specs) {
      for (const mode of Object.keys(formula) as BvaMode[]) {
        const r = run(spec, mode);
        const n = r.input.vars.length;
        expect(r.count).toBe(formula[mode](n));
        // No duplicate cases.
        expect(new Set(r.cases.map((c) => c.values.join(','))).size).toBe(r.count);
        // Validity matches a direct range check.
        for (const c of r.cases) expect(c.valid).toBe(c.values.every((x, i) => x >= r.input.vars[i]!.lo && x <= r.input.vars[i]!.hi));
        const nominal = r.points.map((p) => p.nominal);
        if (mode === 'normal' || mode === 'robust') {
          // Single fault: each case differs from the all-nominal case in at most one input.
          for (const c of r.cases) expect(c.values.filter((x, i) => x !== nominal[i]).length).toBeLessThanOrEqual(1);
          expect(r.invalidCount).toBe(mode === 'robust' ? 2 * n : 0);
        } else {
          // Worst case is the full product: only the 5^n all-valid combinations are valid.
          expect(r.invalidCount).toBe(r.count - 5 ** n);
        }
      }
    }
  });

  it('worst-case robust invalid count is 7^n − 5^n', () => {
    for (const [spec, n] of [['x 0 10', 1], ['x 0 10; y 0 10', 2], ['x 0 10; y 0 10; z 0 10', 3]] as const) {
      expect(run(spec, 'robustworst').invalidCount).toBe(7 ** n - 5 ** n);
      expect(run(spec, 'worst').invalidCount).toBe(0);
    }
  });

  it('normal cases are a subset of worst-case cases', () => {
    const normal = run('x 3 40; y -5 5', 'normal').cases.map((c) => c.values.join(','));
    const worst = new Set(run('x 3 40; y -5 5', 'worst').cases.map((c) => c.values.join(',')));
    for (const c of normal) expect(worst.has(c)).toBe(true);
  });

  it('nominal rounds down and negatives work; equivalence classes', () => {
    const r = run('t −9 −4', 'normal');
    expect(r.points[0]).toEqual({ name: 't', nominal: -7, values: [-9, -8, -7, -5, -4] });
    expect(r.classes[0]!.parts.map((p) => p.text)).toEqual(['t < −9', '−9 ≤ t ≤ −4', 't > −4']);
    expect(r.lines[0]).toBe('t: valid −9 to −4, nominal ⌊(−9 + −4) ÷ 2⌋ = −7; test values −9, −8, −7, −5, −4');
  });

  it('accepts lines, commas and ranges written with ..', () => {
    expect(run('a 0..10\nb 1..5', 'normal').count).toBe(9);
    expect(run('a 0 10, b 1 5', 'normal').count).toBe(9);
  });

  it('clear mistakes', () => {
    expect(parseBva('a 1 10', 'random').error).toBe('Choose normal, robust, worst case or robust worst case.');
    expect(parseBva('  ', 'normal').error).toBe('Type each input as a name and its lowest and highest value, such as age 18 60.');
    expect(parseBva('a 1 10; b 1 10; c 1 10; d 1 10', 'normal').error).toBe('Use 1 to 3 inputs.');
    expect(parseBva('a 1', 'normal').error).toBe('"a 1" should be a name then two whole numbers, such as age 18 60.');
    expect(parseBva('a 1.5 10', 'normal').error).toBe('"a 1.5 10" should be a name then two whole numbers, such as age 18 60.');
    expect(parseBva('9a 1 10', 'normal').error).toBe('"9a 1 10" should be a name then two whole numbers, such as age 18 60.');
    expect(parseBva('a 1 2000000', 'normal').error).toBe('Keep the values between −1000000 and 1000000.');
    expect(parseBva('a 1 10; A 1 10', 'normal').error).toBe('The name "A" is used twice.');
    expect(parseBva('a 1 4', 'normal').error).toBe('Leave a gap of at least 4 between the lowest and highest a, so the five test values differ.');
    expect(parseBva('a 10 1', 'normal').error).toBe('Leave a gap of at least 4 between the lowest and highest a, so the five test values differ.');
  });
});
