import { describe, expect, it } from 'vitest';
import { MAXSUB_LIMITS, parseMaxSub, solveMaxSub } from '../src/maxsub';

const run = (t: string) => {
  const p = parseMaxSub(t);
  if (!p.values) throw new Error(p.error);
  return solveMaxSub(p.values);
};

/** Brute force: every non-empty subarray. */
function brute(a: number[]): number {
  let best = -Infinity;
  for (let l = 0; l < a.length; l++) {
    let s = 0;
    for (let r = l; r < a.length; r++) {
      s += a[r]!;
      best = Math.max(best, s);
    }
  }
  return best;
}

describe('Maximum subarray (Kadane)', () => {
  it('the classic array gives 6 from a[3..6]', () => {
    const r = run('-2 1 -3 4 -1 2 1 -5 4');
    expect(r.best).toBe(6);
    expect([r.bestL, r.bestR]).toEqual([3, 6]);
    expect(r.rows.map((x) => x.cur)).toEqual([-2, 1, -2, 4, 3, 5, 6, 1, 5]);
    expect(r.rows.map((x) => x.choice)).toEqual(['first', 'restart', 'extend', 'restart', 'extend', 'extend', 'extend', 'extend', 'extend']);
    expect(r.rows[3]!.note).toBe('a[3] = 4: the running sum −2 is negative and would only drag this down, so start again here: cur = 4. New best 4, a[3..3].');
    expect(r.rows[7]!.note).toBe('a[7] = −5: the running sum 6 is not negative, so extend it: cur = 6 − 5 = 1 (a[3..7]). Best stays 6.');
    expect(r.prefix).toEqual([0, -2, -1, -4, 0, -1, 1, 2, -3, 1]);
    expect(r.subarrays).toBe(45);
    expect(r.answer).toBe("The largest sum is 6, from a[3..6] = 4, −1, 2, 1 (0-based). Kadane's scan looked at each of the 9 numbers once; trying all 45 subarrays gives the same sum.");
  });

  it('an all-negative array gives its largest element', () => {
    const r = run('−8, −3, −6, −2, −5');
    expect(r.best).toBe(-2);
    expect([r.bestL, r.bestR]).toEqual([3, 3]);
    expect(r.allNegative).toBe(true);
    expect(r.answer).toContain('Every number is negative');
  });

  it('a single number and all-positive arrays', () => {
    expect(run('7').answer).toBe("The largest sum is 7, from a[0..0] = 7 (0-based). Kadane's scan looked at each of the 1 number once; trying all 1 subarray gives the same sum.");
    const r = run('1 2 3');
    expect([r.best, r.bestL, r.bestR]).toEqual([6, 0, 2]);
  });

  it('agrees with the brute force, the prefix-sum form and its own subarray on random arrays', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const n = 1 + Math.floor(rnd() * MAXSUB_LIMITS.maxN);
      const a = Array.from({ length: n }, () => Math.floor(rnd() * 41) - 20);
      const r = solveMaxSub({ a });
      expect(r.best).toBe(brute(a));
      let viaPrefix = -Infinity;
      for (let j = 1; j <= n; j++) for (let i = 0; i < j; i++) viaPrefix = Math.max(viaPrefix, r.prefix[j]! - r.prefix[i]!);
      expect(r.best).toBe(viaPrefix);
      expect(a.slice(r.bestL, r.bestR + 1).reduce((s, v) => s + v, 0)).toBe(r.best);
      // cur at each step is the best sum of a subarray ending there.
      r.rows.forEach((row, i) => expect(row.cur).toBe(Math.max(...Array.from({ length: i + 1 }, (_, l) => a.slice(l, i + 1).reduce((s, v) => s + v, 0)))));
    }
  });

  it('rejects every kind of mistake with a friendly message', () => {
    expect(parseMaxSub('  ').error).toBe('Type the array as whole numbers, such as −2 1 −3 4 −1 2 1 −5 4.');
    expect(parseMaxSub('1 2.5').error).toBe('"2.5" is not a whole number.');
    expect(parseMaxSub('1 -x').error).toBe('"−x" is not a whole number.');
    expect(parseMaxSub('1 10000').error).toBe('Each number is between −9999 and 9999.');
    expect(parseMaxSub(Array.from({ length: 21 }, () => '1').join(' ')).error).toBe('Use at most 20 numbers.');
    expect(parseMaxSub('-0 +3').values!.a).toEqual([0, 3]);
  });
});
