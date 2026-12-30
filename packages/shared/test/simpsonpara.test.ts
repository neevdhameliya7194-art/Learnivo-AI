import { describe, expect, it } from 'vitest';
import { fmtShare, parseSimpson, SIMPSON_EXAMPLES, solveSimpson } from '../src/simpsonpara';

const run = (text: string) => {
  const v = parseSimpson(text);
  if (!v.values) throw new Error(v.error);
  return solveSimpson(v.values);
};

describe('Simpson’s paradox', () => {
  it('the kidney stone study: 78% against 83%, yet A wins in both groups', () => {
    const r = run(SIMPSON_EXAMPLES[0].text);
    expect(r.total.a).toEqual({ won: 273, n: 350 });
    expect(r.total.b).toEqual({ won: 289, n: 350 });
    expect(r.rows.map((x) => [fmtShare(x.rateA), fmtShare(x.rateB), x.better])).toEqual([['93.1%', '86.67%', 'A'], ['73%', '68.75%', 'A']]);
    expect(r).toMatchObject({ paradox: true, inGroups: 'A' });
    expect(r.answer).toBe('Overall B looks better (82.57% against 78%), but A is better in every group. This is Simpson’s paradox.');
    // Published adjusted rates: about 83.3% for A and 77.9% for B.
    expect(r.adjusted.a).toBeCloseTo(0.8325, 4);
    expect(r.adjusted.b).toBeCloseTo(0.7789, 4);
  });

  it('the adjusted rates always agree with groups that all agree, and paradoxes need unequal mixes', () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    let found = 0;
    for (let i = 0; i < 4000; i++) {
      const same = i % 2 === 0;
      const groups = Array.from({ length: 2 + rnd(2) }, (_, g) => {
        const [an, m] = [1 + rnd(30), 1 + rnd(30)];
        const bn = same ? an : m;
        return { name: `g${g}`, a: { won: rnd(an + 1), n: an }, b: { won: rnd(bn + 1), n: bn } };
      });
      const r = solveSimpson({ groups });
      if (r.inGroups) expect(r.adjusted.better).toBe(r.inGroups);
      if (r.paradox) {
        found++;
        expect(same).toBe(false);
      }
    }
    expect(found).toBeGreaterThan(5);
  });

  it('the other three verdicts', () => {
    expect(run(SIMPSON_EXAMPLES[2].text).answer).toBe('Overall A looks better (75% against 50%), and A is also better in every group. No paradox.');
    expect(run('p: 5/10, 4/10\nq: 1/10, 6/10').answer).toBe('Overall B looks better (50% against 30%). The groups do not all agree, so this is not Simpson’s paradox.');
  });

  it('equal totals are not called a paradox', () => {
    const r = run('p: 8/10, 15/20\nq: 5/20, 0/10');
    expect(r.total.a).toEqual({ won: 13, n: 30 });
    expect(r.total.b).toEqual({ won: 15, n: 30 });
    expect(r.paradox).toBe(true);
    const even = run('p: 8/10, 13/20\nq: 5/20, 0/10');
    expect(even.answer).toBe('Overall both succeed 43.33% of the time, although A is better in every group.');
    expect(even.paradox).toBe(false);
  });

  it('clear mistakes', () => {
    expect(parseSimpson('a: 1/2, 1/2').error).toBe('Give 2 to 4 groups, one on each line.');
    expect(parseSimpson('a 1/2\nb: 1/2, 1/2').error).toBe('“a 1/2” should look like Small stones: 81/87, 234/270.');
    expect(parseSimpson('a: 1/2, 1/2\nA: 1/2, 1/2').error).toBe('A is listed twice.');
    expect(parseSimpson('a: 0/0, 1/2\nb: 1/2, 1/2').error).toBe('a: each option must be tried at least once.');
    expect(parseSimpson('a: 3/2, 1/2\nb: 1/2, 1/2').error).toBe('a: successes cannot be more than tries.');
    expect(parseSimpson('a: 1/200000, 1/2\nb: 1/2, 1/2').error).toBe('Keep every count at 100000 or less.');
    expect(parseSimpson('a very long group name: 1/2, 1/2\nb: 1/2, 1/2').error).toBe('Group names have 1 to 16 letters.');
  });
});
