import { describe, expect, it } from 'vitest';
import { parseBandit, playBandit, solveBandit, ucbBonus } from '../src/bandit';

const base = { arms: 'A: 1 0\nB: 0 1 1 1', rounds: '8', c: '1.4142135623730951', explore: '2', rule: 'ucb' as const };
const run = (f: Partial<Record<keyof typeof base, string>> = {}) => {
  const p = parseBandit({ ...base, ...f } as Parameters<typeof parseBandit>[0]);
  if (!p.values) throw new Error(p.error);
  return solveBandit(p.values);
};

describe('multi-armed bandit', () => {
  it('UCB1 by hand', () => {
    const r = run();
    expect(ucbBonus(Math.SQRT2, 2, 1)).toBeCloseTo(Math.sqrt(2 * Math.log(2)), 12);
    // A pays 1, B pays 0, so A has the larger score in round 3 and pays 0.
    expect(r.run.rounds.slice(0, 3).map((x) => [x.arm, x.reward])).toEqual([[0, 1], [1, 0], [0, 0]]);
    // Round 4: A ½ + √(2 ln 3 ÷ 2) = 1.548; B 0 + √(2 ln 3) = 1.482.
    expect(r.run.rounds[3]!.arms.map((a) => a.score)).toEqual([expect.closeTo(0.5 + Math.sqrt(Math.log(3)), 10), expect.closeTo(Math.sqrt(2 * Math.log(3)), 10)]);
    expect(r.run.rounds[3]!.arm).toBe(0);
  });

  it('greedy can stay with the worse machine for ever; UCB1 does not', () => {
    const arms = 'A: 0.4 0.4\nB: 0 1 1 1 1';
    const greedy = run({ arms, rounds: '60', rule: 'greedy' });
    expect(greedy.run.pulls).toEqual([59, 1]);
    expect(greedy.run.regret).toBeCloseTo(59 * 0.4, 9);
    const ucb = run({ arms, rounds: '60' });
    expect(ucb.run.pulls[1]).toBeGreaterThan(ucb.run.pulls[0]!);
  });

  it('explore, then commit', () => {
    const r = run({ rule: 'etc', explore: '2', rounds: '10' });
    // Two tries each: A 1 + 0, B 0 + 1. Equal means, so the first machine is kept.
    expect(r.run.pulls).toEqual([8, 2]);
    expect(run({ rule: 'etc', explore: '4', rounds: '10' }).run.pulls).toEqual([4, 6]);
  });

  it('with the weight 0, UCB1 is greedy; the choice always has the largest score', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 200; k++) {
      const n = 2 + Math.floor(rnd() * 4);
      const arms = Array.from({ length: n }, (_, i) => `M${i}: ${Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => Math.round(rnd() * 10) / 10).join(' ')}`).join('\n');
      const input = parseBandit({ arms, rounds: '40', c: String(Math.round(rnd() * 30) / 10), explore: '3', rule: 'ucb' }).values!;
      expect(playBandit({ ...input, c: 0 }, 'ucb').pulls).toEqual(playBandit(input, 'greedy').pulls);
      for (const rule of ['ucb', 'greedy', 'etc'] as const) {
        const r = playBandit(input, rule);
        const count = input.arms.map(() => 0);
        let total = 0;
        for (const x of r.rounds) {
          expect(x.arms.map((a) => a.n)).toEqual(count);
          if (rule === 'ucb' && x.arms.every((a) => a.n)) {
            // Worked out again from the history alone.
            const own = input.arms.map((_, i) => {
              const got = r.rounds.slice(0, x.round - 1).filter((y) => y.arm === i).map((y) => y.reward);
              return got.reduce((a, b) => a + b, 0) / got.length + input.c * Math.sqrt(Math.log(x.round - 1) / got.length);
            });
            expect(own[x.arm]!).toBeCloseTo(Math.max(...own), 9);
          }
          count[x.arm]!++;
          total += x.reward;
        }
        expect(r.pulls).toEqual(count);
        expect(r.total).toBeCloseTo(total, 9);
        expect(r.regret).toBeGreaterThanOrEqual(-1e-9);
      }
    }
  });

  it('clear mistakes', () => {
    const e = (f: Partial<Record<keyof typeof base, string>>) => parseBandit({ ...base, ...f } as Parameters<typeof parseBandit>[0]).error;
    expect(e({ arms: 'A: 1' })).toBe('Type from 2 to 5 machines, one on each line, such as A: 1 0 1.');
    expect(e({ arms: 'A: 1\n1 0' })).toBe('"1 0" has no name. Begin with a short name and a colon, such as A:.');
    expect(e({ arms: 'A: 1\nA: 0' })).toBe('Machine A is there twice.');
    expect(e({ arms: 'A: 1\nB:' })).toBe('Machine B: type from 1 to 20 rewards.');
    expect(e({ arms: 'A: 1\nB: 2' })).toBe('Machine B: every reward must be a number from 0 to 1.');
    expect(e({ rounds: '1' })).toBe('The number of rounds must be a whole number from 2 to 60.');
    expect(e({ c: '9' })).toBe('The weight c must be from 0 to 5.');
    expect(e({ explore: '0' })).toBe('The tries of each machine must be a whole number from 1 to 10.');
  });
});
