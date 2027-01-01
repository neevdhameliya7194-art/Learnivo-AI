import { describe, expect, it } from 'vitest';
import { hungarianBruteForce, parseHungarian, solveHungarian } from '../src/hungarian';

const run = (text: string, max = false) => {
  const p = parseHungarian(text, max);
  if (!p.values) throw new Error(p.error);
  return solveHungarian(p.values);
};

describe('Assignment problem by the Hungarian method', () => {
  it('reduces rows and columns, covers zeros and adjusts twice', () => {
    const r = run('11 11 8 3\n5 4 2 20\n20 20 17 1\n11 8 15 3');
    expect(r.steps.map((s) => s.kind)).toEqual(['start', 'rows', 'cols', 'cover', 'adjust', 'cover', 'adjust', 'cover', 'assign']);
    expect(r.steps[1]!.note).toBe("Row reduction: subtract each row's smallest entry (W1 3, W2 2, W3 1, W4 3).");
    expect(r.steps[2]!.matrix).toEqual([[5, 6, 5, 0], [0, 0, 0, 18], [16, 17, 16, 0], [5, 3, 12, 0]]);
    expect(r.steps[3]!.note).toBe('Cover the zeros: 2 lines (row W2 and column J4). 2 < 4, so the table must be changed.');
    expect(r.steps[4]!.note).toBe('Round 1: the smallest uncovered entry is 3. Subtract 3 from every uncovered entry and add 3 where two lines cross; covered entries stay.');
    expect(r.steps[4]!.matrix).toEqual([[2, 3, 2, 0], [0, 0, 0, 21], [13, 14, 13, 0], [2, 0, 9, 0]]);
    expect(r.firstLines).toBe(2);
    expect(r.rounds).toBe(2);
    expect(r.answer).toBe('Minimum total 22: W1 → J3 (8), W2 → J1 (5), W3 → J4 (1), W4 → J2 (8). 2 different assignments reach this total.');
  });

  it('stops at once when the reduced table already needs n lines', () => {
    const r = run('10 12 19 11\n5 10 7 8\n12 14 13 11\n8 15 11 9');
    expect(r.rounds).toBe(0);
    expect(r.answer).toBe('Minimum total 38: W1 → J2 (12), W2 → J3 (7), W3 → J4 (11), W4 → J1 (8). No other assignment reaches it.');
  });

  it('adds a dummy row for an unbalanced table', () => {
    const r = run('9 11 14 11 7\n6 15 13 13 10\n12 13 6 8 8\n11 9 10 12 9');
    expect(r.n).toBe(5);
    expect(r.steps[0]!.note).toBe('Start: 1 dummy row (W5) of zeros makes the table square.');
    expect(r.answer).toBe('Minimum total 28: W1 → J5 (7), W2 → J1 (6), W3 → J3 (6), W4 → J2 (9), J4 unfilled (dummy W5). No other assignment reaches it.');
  });

  it('adds dummy columns when there are more workers than jobs', () => {
    const r = run('4 9\n7 3\n5 5\n8 2');
    expect(r.steps[0]!.note).toBe('Start: 2 dummy columns (J3 and J4) of zeros make the table square.');
    expect(r.total).toBe(6);
    expect(r.pairs).toHaveLength(2);
  });

  it('maximises by subtracting every entry from the largest', () => {
    const r = run('16 10 14 11\n14 11 15 15\n15 15 13 12\n13 12 14 15', true);
    expect(r.start[0]).toEqual([0, 6, 2, 5]);
    expect(r.answer).toBe('Maximum total 61: W1 → J1 (16), W2 → J3 (15), W3 → J2 (15), W4 → J4 (15). No other assignment reaches it.');
  });

  it('matches trying every assignment on random tables, square or not, minimising or maximising', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const rows = 2 + Math.floor(rnd() * 5);
      const cols = 2 + Math.floor(rnd() * 5);
      const max = rnd() < 0.3;
      const costs = Array.from({ length: rows }, () => Array.from({ length: cols }, () => Math.floor(rnd() * 30)));
      const r = run(costs.map((x) => x.join(' ')).join('\n'), max);
      const n = Math.max(rows, cols);
      const pad = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i < rows && j < cols ? (max ? -costs[i]![j]! : costs[i]![j]!) : 0)));
      const best = hungarianBruteForce(pad).best;
      expect(r.total).toBe(max ? -best : best);
      expect(new Set(r.assignment).size).toBe(n);
      // The final table is non-negative and the chosen cells are zeros.
      const last = r.steps.at(-1)!.matrix;
      expect(last.flat().every((v) => v >= 0)).toBe(true);
      r.assignment.forEach((j, i) => expect(last[i]![j]).toBe(0));
      // Every cover step uses as many lines as a maximum matching of zeros, so lines grow each round.
      const lines = r.steps.filter((s) => s.kind === 'cover').map((s) => s.coverRows.filter(Boolean).length + s.coverCols.filter(Boolean).length);
      expect(lines.at(-1)).toBe(n);
      for (let k = 1; k < lines.length; k++) expect(lines[k]!).toBeGreaterThanOrEqual(lines[k - 1]!);
    }
  });

  it('every zero is covered at each cover step', () => {
    const r = run('12 4 3 6 7\n10 19 5 11 15\n4 10 8 6 14\n11 14 3 10 16\n12 12 14 15 12');
    for (const s of r.steps.filter((x) => x.kind === 'cover')) s.matrix.forEach((row, i) => row.forEach((v, j) => v === 0 && expect(s.coverRows[i] || s.coverCols[j]).toBe(true)));
    expect(r.total).toBe(34);
  });

  it('clear mistakes', () => {
    expect(parseHungarian('').error).toBe('Type the cost table, one row per line, such as 9 2 7.');
    expect(parseHungarian('1 2\n3 x').error).toBe('"x" is not a whole number from 0 to 999.');
    expect(parseHungarian('1 2\n3 1000').error).toBe('"1000" is not a whole number from 0 to 999.');
    expect(parseHungarian('1 2 3\n4 5').error).toBe('Row 2 has 2 numbers but row 1 has 3; every row needs the same number.');
    expect(parseHungarian('1 2 3').error).toBe('Use 2 to 6 rows (workers) and 2 to 6 columns (jobs).');
    expect(parseHungarian('1 2 3 4 5 6 7\n1 2 3 4 5 6 7').error).toBe('Use 2 to 6 rows (workers) and 2 to 6 columns (jobs).');
  });
});
