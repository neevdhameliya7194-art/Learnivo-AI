import { describe, expect, it } from 'vitest';
import { SHELLSORT_EXAMPLES, parseShellSort, shellGaps, solveShellSort } from '../src/shellsort';

const run = (...a: Parameters<typeof parseShellSort>) => {
  const p = parseShellSort(...a);
  if (!p.values) throw new Error(p.error);
  return solveShellSort(p.values);
};

describe('Shell sort', () => {
  it('the textbook eight values with gaps 4, 2, 1', () => {
    const r = run('35 33 42 10 14 19 27 44', 'shell', '');
    expect(r.passes.map((p) => [p.gap, p.after.join(' ')])).toEqual([
      [4, '14 19 27 10 35 33 42 44'],
      [2, '14 10 27 19 35 33 42 44'],
      [1, '10 14 19 27 33 35 42 44'],
    ]);
    expect(r.passes[0]!.notes).toEqual(['14 moves from place 5 to place 1', '19 moves from place 6 to place 2', '27 moves from place 7 to place 3']);
    expect(r.passes.at(-1)!.inversions).toBe(0);
  });

  it('the named gap sequences', () => {
    expect(shellGaps('shell', 16)).toEqual([8, 4, 2, 1]);
    expect(shellGaps('shell', 10)).toEqual([5, 2, 1]);
    expect(shellGaps('knuth', 16)).toEqual([13, 4, 1]);
    expect(shellGaps('hibbard', 16)).toEqual([15, 7, 3, 1]);
    expect(shellGaps('knuth', 2)).toEqual([1]);
    expect(shellGaps('shell', 2)).toEqual([1]);
  });

  it('a sorted list: comparisons only, and more of them than insertion sort', () => {
    const r = run('1 2 3 4 5 6 7 8', 'shell', '');
    expect(r).toMatchObject({ comparisons: 4 + 6 + 7, shifts: 0, plain: { comparisons: 7, shifts: 0 } });
    expect(r.answer).toBe('Sorted: 1 2 3 4 5 6 7 8. Gaps 4, 2, 1 take 17 comparisons and 0 shifts. Plain insertion sort takes 7 and 0, so Shell sort needs 10 more comparisons here.');
  });

  it('even gaps never mix odd and even places, so the last pass has all the work', () => {
    const e = SHELLSORT_EXAMPLES[3];
    const r = run(e.items, e.kind, e.gaps);
    expect(r.passes.slice(0, 3).every((p) => p.shifts === 0)).toBe(true);
    expect(r.passes[3]!.shifts).toBe(r.startInversions);
  });

  it('random lists: sorted, still gap-sorted after later passes, plain shifts = inversions', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const items = Array.from({ length: 2 + Math.floor(rnd() * 15) }, () => Math.floor(rnd() * 40) - 10);
      const r = solveShellSort({ items, gaps: shellGaps((['shell', 'knuth', 'hibbard'] as const)[t % 3]!, items.length) });
      expect(r.sorted).toEqual(items.slice().sort((a, b) => a - b));
      expect(r.plain.shifts).toBe(r.startInversions);
      r.passes.forEach((p, k) => {
        // A pass with a smaller gap does not undo the order made by a larger one.
        for (const q of r.passes.slice(0, k + 1)) for (let i = q.gap; i < items.length; i++) expect(p.after[i - q.gap]!).toBeLessThanOrEqual(p.after[i]!);
        expect(p.comparisons).toBeGreaterThanOrEqual(p.shifts);
        expect(p.comparisons).toBeLessThanOrEqual(p.shifts + items.length - p.gap);
      });
    }
  });

  it('examples parse and mistakes are clear', () => {
    for (const e of SHELLSORT_EXAMPLES) expect(parseShellSort(e.items, e.kind, e.gaps).error).toBeUndefined();
    const e = (...a: Parameters<typeof parseShellSort>) => parseShellSort(...a).error;
    expect(e('3 x', 'shell', '')).toBe('"x" is not a whole number of up to 4 digits.');
    expect(e('3', 'shell', '')).toBe('Type 2 to 16 numbers, such as 35 33 42 10.');
    expect(e('3 2 1', 'custom', '')).toBe('Type 1 to 6 gaps, such as 4 2 1.');
    expect(e('3 2 1', 'custom', '3 1')).toBe('Every gap is a whole number from 1 to 2, less than the number of values.');
    expect(e('4 3 2 1', 'custom', '1 2')).toBe('Each gap must be smaller than the one before.');
    expect(e('4 3 2 1', 'custom', '3 2')).toBe('The last gap must be 1; without that pass the list may not end up sorted.');
    expect(run('−3 2 −5', 'shell', '').answer).toContain('Sorted: −5 −3 2.');
  });
});
