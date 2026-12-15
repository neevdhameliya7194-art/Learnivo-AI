import { describe, expect, it } from 'vitest';
import { PAIRWISE_EXAMPLES, parsePairwise, solvePairwise } from '../src/pairwise';

const run = (text: string) => {
  const p = parsePairwise(text);
  if (!p.values) throw new Error(p.error);
  return solvePairwise(p.values);
};

describe('Pairwise (all-pairs) testing', () => {
  it('three on/off options need only 4 of the 8 combinations (the L4 orthogonal array)', () => {
    const r = run(PAIRWISE_EXAMPLES[0].text);
    expect(r.tests.map((t) => t.join(''))).toEqual(['000', '011', '101', '110']);
    expect(r.answer).toBe('4 tests cover all 12 value pairs, against 8 for every combination (the fewest possible: 2 × 2).');
    // Tests 1 to 4 are 000, 011, 101 and 110, so Bold = 1 with Underline = 1 is first met in test 3.
    expect(r.coverBy(0, 2)).toEqual([
      [1, 2],
      [4, 3],
    ]);
  });

  it('example sizes and growth steps', () => {
    const sizes = PAIRWISE_EXAMPLES.map((e) => run(e.text).tests.length);
    expect(sizes).toEqual([4, 10, 10, 8]);
    const web = run(PAIRWISE_EXAMPLES[1].text);
    expect([web.exhaustive, web.totalPairs, web.lowerBound]).toEqual([36, 37, 9]);
    expect(web.steps.map((s) => s.added)).toEqual([9, 0, 1]);
    expect(web.steps[2]!.note).toBe('Add Language: choose its value for the 9 existing tests to cover as many new pairs as possible, then add 1 test for the pairs still missing.');
    expect(web.answer).toBe('10 tests cover all 37 value pairs, against 36 for every combination (no set can have fewer than 9).');
  });

  it('two parameters need every combination', () => {
    const r = run('A: 1, 2, 3\nB: x, y');
    expect(r.tests).toHaveLength(6);
    expect(r.tests.length).toBe(r.exhaustive);
  });

  it('covers every pair, stays between the lower bound and the exhaustive count, on random parameter sets', () => {
    let seed = 29;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 250; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const sizes = Array.from({ length: n }, () => 2 + Math.floor(rnd() * 4));
      const r = run(sizes.map((k, i) => `P${i}: ${Array.from({ length: k }, (_, v) => `v${v}`).join(', ')}`).join('\n'));
      for (const test of r.tests) test.forEach((v, i) => expect(v).toBeLessThan(sizes[i]!));
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const grid = r.coverBy(i, j);
          for (let a = 0; a < sizes[i]!; a++)
            for (let b = 0; b < sizes[j]!; b++) {
              const k = grid[a]![b]!;
              expect(k).toBeGreaterThan(0);
              expect([r.tests[k - 1]![i], r.tests[k - 1]![j]]).toEqual([a, b]);
            }
        }
      expect(r.tests.length).toBeGreaterThanOrEqual(r.lowerBound);
      expect(r.tests.length).toBeLessThanOrEqual(r.exhaustive);
      // No test is listed twice.
      expect(new Set(r.tests.map((x) => x.join(','))).size).toBe(r.tests.length);
    }
  });

  it('clear mistakes', () => {
    expect(parsePairwise('').error).toBe('Type one parameter per line, such as "Browser: Chrome, Firefox, Safari".');
    expect(parsePairwise('A: 1, 2').error).toBe('Pairwise testing needs at least 2 parameters, one per line.');
    expect(parsePairwise(Array.from({ length: 7 }, (_, i) => `P${i}: a, b`).join('\n')).error).toBe('Use at most 6 parameters.');
    expect(parsePairwise('A: 1, 2\nB 1, 2').error).toBe('Line 2 needs a name, a colon and its values, such as "OS: Windows, Linux".');
    expect(parsePairwise('A: 1, 2\nAn extremely long name: 1, 2').error).toBe('Line 2: give the parameter a name of 1 to 16 characters before the colon.');
    expect(parsePairwise('A: 1, 2\na: 1, 2').error).toBe('The parameter a is listed twice.');
    expect(parsePairwise('A: 1\nB: 1, 2').error).toBe('A needs at least 2 values, separated by commas.');
    expect(parsePairwise('A: 1, 2, 3, 4, 5, 6\nB: 1, 2').error).toBe('A has more than 5 values.');
    expect(parsePairwise('A: 1, an extremely long value\nB: 1, 2').error).toBe('A value of A is too long. Keep values to 16 characters.');
    expect(parsePairwise('A: x, X\nB: 1, 2').error).toBe('A has the same value twice.');
  });
});
