import { describe, expect, it } from 'vitest';
import { parseQLearn, qLearnBest, solveQLearn } from '../src/qlearn';

const CLASSIC = '. . . +1 / . # . −1 / S . . .';
const run = (...a: Parameters<typeof parseQLearn>) => {
  const p = parseQLearn(...a);
  if (!p.values) throw new Error(p.error);
  return solveQLearn(p.values);
};

describe('Q-learning', () => {
  it('the first update is the textbook rule Q ← Q + α(r + γ max Q′ − Q)', () => {
    const r = run(CLASSIC, '0.9', '−0.04', '0.5', '0.2', '100', '1');
    expect(r.episodes[0]!.firstUpdate).toBe('Q((3, 1), up) ← 0 + 0.5 × (−0.04 + 0.9 × 0 − 0) = −0.02.');
    expect(r.answer).toBe('After 100 episodes the greedy policy goes from S to the +1 exit in 5 moves, the same as the optimal policy. Largest gap between max Q and the optimal value along it: 0.');
    expect(r.policy[0]!.slice(0, 3)).toEqual(['right', 'right', 'right']);
  });

  it('an update into an exit uses the exit reward, and episodes end there', () => {
    const r = run('S +5', '0.5', '−1', '1', '0', '1', '0');
    // Ties go up first: up bumps the edge (stays), then the Q for up is −1, so right is next.
    expect(r.episodes[0]!.moves).toEqual(['up', 'right']);
    expect(r.q[0]![0]![1]).toBe(-1 + 0.5 * 5);
    expect(r.episodes[0]!.total).toBe(3);
    expect(r.episodes[0]!.endReward).toBe(5);
  });

  it('with α = 1 and random exploration, max Q converges to the optimal values from value iteration', () => {
    for (const [grid, gamma, step] of [
      [CLASSIC, '0.9', '−0.04'],
      ['. . . . / S # −5 +10', '0.8', '−0.5'],
      ['S . . / . # . / . . +1', '1', '−0.1'],
    ] as const) {
      const r = run(grid, gamma, step, '1', '1', '500', '9');
      r.input.grid.forEach((row, i) =>
        row.forEach((cell, j) => {
          if (cell.kind !== 'empty') return;
          expect(Math.max(...r.q[i]![j]!)).toBeCloseTo(r.optimal[i]![j]!, 6);
        }),
      );
      expect(r.greedyEnds).toBe('exit');
      expect(r.greedyPath.length - 1).toBe(r.optimalPathLength);
    }
  });

  it('is repeatable from its seed, and the totals add up', () => {
    const a = run(CLASSIC, '0.9', '−0.04', '0.3', '0.3', '50', '42');
    const b = run(CLASSIC, '0.9', '−0.04', '0.3', '0.3', '50', '42');
    const c = run(CLASSIC, '0.9', '−0.04', '0.3', '0.3', '50', '43');
    expect(JSON.stringify(a.q)).toBe(JSON.stringify(b.q));
    expect(JSON.stringify(a.q)).not.toBe(JSON.stringify(c.q));
    for (const e of a.episodes) {
      expect(e.path.length).toBe(e.moves.length + 1);
      expect(e.total).toBeCloseTo(-0.04 * e.moves.length + (e.endReward ?? 0), 9);
      expect(e.explored).toBeLessThanOrEqual(e.moves.length);
    }
    expect(JSON.stringify(a.episodes.at(-1)!.q)).toBe(JSON.stringify(a.q));
  });

  it('picks the best move with ties to up, right, down, left', () => {
    expect(qLearnBest([0, 0, 0, 0])).toBe(0);
    expect(qLearnBest([-1, 2, 2, 0])).toBe(1);
    expect(qLearnBest([-1, -2, -0.5, -0.5])).toBe(2);
  });

  it('a single short episode can leave the greedy policy looping', () => {
    const r = run(CLASSIC, '0.9', '−0.04', '0.5', '0.2', '1', '1');
    expect(r.greedyEnds).toBe('loop');
    expect(r.answer).toBe('After 1 episode the greedy policy from S still goes round in a loop: it needs more episodes or more exploration.');
  });

  it('clear mistakes', () => {
    expect(parseQLearn('', '0.9', '0', '0.5', '0.2', '10', '1').error).toBe('Enter the grid, rows separated by "/", such as ". . +1 / S # −1".');
    expect(parseQLearn('. +1', '0.9', '0', '0.5', '0.2', '10', '1').error).toBe('Mark the start cell with S.');
    expect(parseQLearn(CLASSIC, '0.9', '0', '0', '0.2', '10', '1').error).toBe('The learning rate α must be above 0 and at most 1, such as 0.5.');
    expect(parseQLearn(CLASSIC, '0.9', '0', '0.5', '2', '10', '1').error).toBe('The exploration rate ε must be from 0 to 1, such as 0.2.');
    expect(parseQLearn(CLASSIC, '0.9', '0', '0.5', '0.2', '501', '1').error).toBe('Run 1 to 500 episodes (a whole number).');
    expect(parseQLearn(CLASSIC, '0.9', '0', '0.5', '0.2', '10', '−1').error).toBe('The seed must be a whole number from 0 to 1000000000.');
  });
});
