import { describe, expect, it } from 'vitest';
import { parseRunsTest, runsDistribution, runsMedian, solveRunsTest } from '../src/runstest';

const run = (text: string, mode = 'symbols', alpha = '5') => {
  const p = parseRunsTest({ mode, text, alpha });
  if (!p.values) throw new Error(p.error);
  return solveRunsTest(p.values);
};

describe('Runs test', () => {
  it('counts runs and gives mean and variance by the formula', () => {
    const r = run('HHTTTHTHHT');
    expect(r.runs).toEqual(['HH', 'TTT', 'H', 'T', 'HH', 'T']);
    expect([r.n1, r.n2, r.r]).toEqual([5, 5, 6]);
    expect(r.mean).toBe(6);
    expect(r.sd ** 2).toBeCloseTo((50 * 40) / 900, 10);
    expect(r.p).toBe(1);
  });

  it('matches every possible order for all small sizes', () => {
    for (let n1 = 2; n1 <= 6; n1++)
      for (let n2 = 2; n2 <= 6; n2++) {
        const n = n1 + n2;
        const count = Array(n + 1).fill(0) as number[];
        let total = 0;
        for (let m = 0; m < 1 << n; m++) {
          let ones = 0;
          let runs = 1;
          for (let i = 0; i < n; i++) {
            ones += (m >> i) & 1;
            if (i && ((m >> i) & 1) !== ((m >> (i - 1)) & 1)) runs++;
          }
          if (ones !== n1) continue;
          total++;
          count[runs]!++;
        }
        const d = runsDistribution(n1, n2);
        count.forEach((c, k) => expect(d[k]).toBeCloseTo(c / total, 12));
        // The formulas for mean and variance come out of the exact distribution too.
        const mean = d.reduce((a, p, k) => a + p * k, 0);
        const r = run('X'.repeat(n1) + 'Y'.repeat(n2));
        expect(mean).toBeCloseTo(r.mean, 10);
        expect(d.reduce((a, p, k) => a + p * (k - mean) ** 2, 0)).toBeCloseTo(r.sd ** 2, 10);
      }
  });

  it('has the critical values of the usual 5% table', () => {
    const at = (a: number, b: number) => {
      const r = run('X'.repeat(a) + 'Y'.repeat(b));
      return [r.low, r.high];
    };
    expect(at(10, 10)).toEqual([6, 16]);
    expect(at(8, 8)).toEqual([4, 14]);
    expect(at(20, 20)).toEqual([14, 28]);
    expect(at(2, 2)).toEqual([null, null]);
    expect(at(5, 5)).toEqual([2, 10]);
  });

  it('says too few, too many or neither, in step with p', () => {
    expect(run('AAAAAAAABBBBBBBB').verdict).toBe('few');
    expect(run('ABABABABABABABAB').verdict).toBe('many');
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const text = `AABB${Array.from({ length: Math.floor(rnd() * 40) }, () => (rnd() < 0.5 ? 'A' : 'B')).join('')}`;
      const a = ['1', '5', '10'][t % 3]!;
      const r = run(text, 'symbols', a);
      expect(r.verdict !== 'random').toBe(r.p <= r.input.alpha + 1e-11);
      expect(r.runs.join('')).toBe(text);
      expect(r.dist.reduce((x, y) => x + y, 0)).toBeCloseTo(1, 10);
    }
  });

  it('numbers: above and below the median, with ties left out', () => {
    expect(runsMedian([5, 1, 3])).toBe(3);
    const r = run('12 15 11 13 18 13 9 20', 'numbers');
    expect(r.median).toBe(13);
    expect(r.left).toBe(2);
    expect(r.seq.join('')).toBe('BABABA');
    expect(r.lines[0]).toBe('Median 13: A stands for above it and B for below. 2 values equal the median and are left out.');
  });

  it('clear mistakes', () => {
    const e = (text: string, mode = 'symbols') => parseRunsTest({ mode, text, alpha: '5' }).error;
    expect(e('')).toBe('Type the sequence, such as H H T H T T.');
    expect(e(' ', 'numbers')).toBe('Type the numbers in the order in which they came.');
    expect(e('HTX')).toBe('The sequence must have exactly two different symbols. This one has 3.');
    expect(e('HHHT')).toBe('Each symbol must come at least twice.');
    expect(e('HT'.repeat(31))).toBe('Use at most 60 values.');
    expect(e('1 2 x', 'numbers')).toBe('"x" is not a number.');
    expect(e('4 4 4 5', 'numbers')).toBe('At least 2 numbers must lie above the median and 2 below it.');
  });
});
