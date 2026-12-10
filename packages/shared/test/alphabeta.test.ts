import { describe, expect, it } from 'vitest';
import { parseAlphaBeta, showAbNode, solveAlphaBeta } from '../src/alphabeta';

const run = (b: string, d: string, leaves: string) => {
  const p = parseAlphaBeta(b, d, leaves);
  if (!p.values) throw new Error(p.error);
  return solveAlphaBeta(p.values);
};

describe('Minimax with alpha-beta pruning', () => {
  it('a textbook tree: two cut-offs, three leaves never looked at', () => {
    const r = run('2', '3', '3 5 6 9 1 2 0 -1');
    expect(r.value).toBe(5);
    expect(r.bestMove).toBe(1);
    expect(r.prunedLeaves).toEqual([3, 6, 7]);
    expect(r.evaluated).toBe(5);
    expect(r.answer).toBe('Minimax value 5: best first move is 1. Alpha-beta evaluated 5 of 8 leaves.');
    expect(r.cuts).toEqual([
      'At 1.2 (MAX): value so far 6 ≥ β = 5, so MIN above will never allow this; skip 1.2.2.',
      'At 2 (MIN): value so far 2 ≤ α = 5, so MAX above already has something better; skip 2.2.',
    ]);
    expect(r.levels[1]!.map(showAbNode)).toEqual(['5', '≤ 2']);
    expect(r.levels[2]!.map(showAbNode)).toEqual(['5', '≥ 6', '2', 'pruned']);
  });

  it('pruning never changes the answer: matches plain minimax on many trees', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (const [b, d] of [[2, 2], [2, 3], [3, 2], [3, 3], [2, 4], [3, 4], [4, 3]] as const) {
      for (let t = 0; t < 20; t++) {
        const leaves = Array.from({ length: b ** d }, () => Math.floor(rnd() * 21) - 10);
        const r = solveAlphaBeta({ branching: b, depth: d, leaves });
        expect(r.value).toBe(r.levels[0]![0]!.minimax);
        expect(r.levels[1]![r.bestMove - 1]!.minimax).toBe(r.value);
        expect(r.evaluated + r.prunedLeaves.length).toBe(b ** d);
        // Every node that was searched fully has its exact minimax value.
        for (const level of r.levels) for (const n of level) if (n.bound === '=') expect(n.value).toBe(n.minimax);
      }
    }
  });

  it('best ordering prunes, worst ordering prunes nothing', () => {
    expect(run('2', '2', '1 2 3 4').prunedLeaves).toEqual([]);
    expect(run('2', '2', '4 3 2 1').prunedLeaves).toEqual([3]);
    expect(run('3', '2', '3 12 8 2 4 6 14 5 2').value).toBe(3);
    expect(run('3', '2', '3 12 8 2 4 6 14 5 2').prunedLeaves).toEqual([4, 5]);
  });

  it('clear mistakes', () => {
    expect(parseAlphaBeta('5', '2', '1').error).toBe('Choose 2 to 4 moves per position.');
    expect(parseAlphaBeta('2', '6', '1').error).toBe('Choose a depth from 1 to 4.');
    expect(parseAlphaBeta('4', '4', '1').error).toBe('4 moves to depth 4 needs 256 leaves; the limit is 81.');
    expect(parseAlphaBeta('2', '2', '1 2 3').error).toBe('2 moves to depth 2 needs exactly 4 leaf scores; you gave 3.');
    expect(parseAlphaBeta('2', '1', '1 x').error).toBe('"x" is not a score. Use whole or decimal numbers, such as 3 or -2.');
  });
});
