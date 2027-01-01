import { describe, expect, it } from 'vitest';
import { nQueensDistinct, nQueensSolutions, parseNQueens, solveNQueens } from '../src/nqueens';

const run = (...a: Parameters<typeof parseNQueens>) => {
  const p = parseNQueens(...a);
  if (!p.values) throw new Error(p.error);
  return solveNQueens(p.values);
};

/** Independent check: every permutation of columns, keeping those with no shared diagonal. */
function brute(n: number): number[][] {
  const out: number[][] = [];
  const perm = (prefix: number[], rest: number[]) => {
    if (!rest.length) {
      const ok = prefix.every((a, i) => prefix.every((b, j) => i === j || Math.abs(a - b) !== Math.abs(i - j)));
      if (ok) out.push(prefix);
      return;
    }
    for (const x of rest) perm([...prefix, x], rest.filter((y) => y !== x));
  };
  perm([], Array.from({ length: n }, (_, i) => i));
  return out;
}

const safe = (board: number[]) => board.every((a, i) => board.every((b, j) => i === j || (a !== b && Math.abs(a - b) !== Math.abs(i - j))));

describe('N-Queens backtracking', () => {
  it('solves the textbook 4-queens trace step by step', () => {
    const r = run('4', '1');
    expect(r.events.map((e) => e.note)).toEqual([
      'Empty 4 × 4 board. Rows are filled from the top; in each row the leftmost safe column is tried first.',
      'Row 1: queen in column 1.',
      'Row 2: columns 1 and 2 are attacked; queen in column 3.',
      'Row 3: columns 1, 2, 3 and 4 are attacked; no safe column left. Backtrack: lift the queen in row 2, column 3.',
      'Row 2: queen in column 4.',
      'Row 3: column 1 is attacked; queen in column 2.',
      'Row 4: columns 1, 2, 3 and 4 are attacked; no safe column left. Backtrack: lift the queen in row 3, column 2.',
      'Row 3: columns 3 and 4 are attacked; no safe column left. Backtrack: lift the queen in row 2, column 4.',
      'Row 2: no safe column left. Backtrack: lift the queen in row 1, column 1.',
      'Row 1: queen in column 2.',
      'Row 2: columns 1, 2 and 3 are attacked; queen in column 4.',
      'Row 3: queen in column 1.',
      'Row 4: columns 1 and 2 are attacked; queen in column 3.',
      'Solution 1: every row has a queen and none attacks another (columns 2 4 1 3).',
    ]);
    expect(r.answer).toBe('n = 4: 2 solutions, 1 distinct up to rotation and reflection. Solution 1 (columns 2 4 1 3, row by row) is reached after placing 8 queens and lifting 4.');
    expect(run('4', '2').solution).toEqual([3, 1, 4, 2]);
  });

  it('finds the classic first 8-queens solution and the known counts', () => {
    const r = run('8', '1');
    expect(r.solution).toEqual([1, 5, 8, 6, 3, 7, 2, 4]);
    expect(r.answer).toBe('n = 8: 92 solutions, 12 distinct up to rotation and reflection. Solution 1 (columns 1 5 8 6 3 7 2 4, row by row) is reached after placing 113 queens and lifting 105.');
    expect(Array.from({ length: 10 }, (_, i) => nQueensSolutions(i + 1).length)).toEqual([1, 0, 0, 2, 10, 4, 40, 92, 352, 724]);
    expect(Array.from({ length: 10 }, (_, i) => nQueensDistinct(i + 1))).toEqual([1, 0, 0, 1, 2, 1, 6, 12, 46, 92]);
  });

  it('reports boards with no solution', () => {
    const r = run('3', '1');
    expect(r.solution).toEqual([]);
    expect(r.answer).toBe('n = 3: no solution. Backtracking places 5 queens, lifts every one again and runs out of columns in row 1.');
    expect(r.events.at(-1)!.note).toBe('Row 1: every column has been tried, so the search is over: no solution exists.');
    expect(run('2', '1').answer).toBe('n = 2: no solution. Backtracking places 2 queens, lifts every one again and runs out of columns in row 1.');
    expect(run('1', '1').answer).toBe('n = 1: 1 solution, 1 distinct up to rotation and reflection. Solution 1 (column 1, row by row) is reached after placing 1 queen and lifting 0.');
  });

  it('agrees with brute force over permutations, and every trace step is consistent', () => {
    for (let n = 1; n <= 7; n++) {
      const all = nQueensSolutions(n);
      // Backtracking with leftmost columns first lists solutions in lexicographic order.
      expect(all).toEqual(brute(n));
      for (let k = 1; k <= Math.max(1, all.length); k++) {
        const r = run(String(n), String(k));
        expect(r.found.map((s) => s.map((c) => c - 1))).toEqual(all.slice(0, k));
        let board: number[] = [];
        for (const e of r.events.slice(1)) {
          if (e.kind === 'place') {
            expect(e.board).toEqual([...board, e.col]);
            expect(e.row).toBe(board.length);
          } else if (e.kind === 'lift') {
            expect(e.board).toEqual(board.slice(0, -1));
            expect(board.at(-1)).toBe(e.col);
          } else if (e.kind === 'solution') {
            expect(e.board.length).toBe(n);
          }
          expect(safe(e.board)).toBe(true);
          board = e.board;
        }
        expect(r.placed - r.lifted).toBe(all.length ? n : 0);
        expect(r.events.length).toBe(1 + r.placed + r.lifted + r.found.length + (all.length ? 0 : 1));
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseNQueens('0', '1').error).toBe('The board size n must be a whole number from 1 to 10.');
    expect(parseNQueens('11', '1').error).toBe('The board size n must be a whole number from 1 to 10.');
    expect(parseNQueens('', '1').error).toBe('The board size n must be a whole number from 1 to 10.');
    expect(parseNQueens('8', '0').error).toBe('The solution number must be a whole number from 1 up.');
    expect(parseNQueens('8', '').error).toBe('The solution number must be a whole number from 1 up.');
    expect(parseNQueens('8', '93').error).toBe('The 8 × 8 board has only 92 solutions; choose a solution number from 1 to 92.');
    expect(parseNQueens('3', '2').error).toBe('The 3 × 3 board has no solution at all; use solution number 1 to watch the search fail.');
    expect(parseNQueens('8', '92').error).toBe('Reaching solution 92 takes 3987 steps, more than 3000; choose an earlier solution.');
    expect(parseNQueens('8', '76').values).toEqual({ n: 8, k: 76 });
  });
});
