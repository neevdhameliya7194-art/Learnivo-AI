import { describe, expect, it } from 'vitest';
import { kapChiTail, parseKapmeier, solveKapmeier, type KapTime } from '../src/kapmeier';

const run = (a: string, b = '') => {
  const p = parseKapmeier(a, b);
  if (!p.values) throw new Error(p.error);
  return solveKapmeier(p.values);
};
// The leukaemia remission data of Freireich and others (1963), used in most textbooks.
const DRUG = '6 6 6 7 10 13 16 22 23 6+ 9+ 10+ 11+ 17+ 19+ 20+ 25+ 32+ 32+ 34+ 35+';
const PLACEBO = '1 1 2 2 3 4 4 5 5 8 8 8 8 11 11 12 12 15 17 22 23';

describe('Kaplan–Meier and log-rank', () => {
  it('gives the textbook curve, errors and medians', () => {
    const r = run(DRUG, PLACEBO);
    expect(r.a.rows.map((x) => [x.t, x.risk, x.failed, Number(x.s.toFixed(3))])).toEqual([
      [6, 21, 3, 0.857],
      [7, 17, 1, 0.807],
      [10, 15, 1, 0.753],
      [13, 12, 1, 0.69],
      [16, 11, 1, 0.627],
      [22, 7, 1, 0.538],
      [23, 6, 1, 0.448],
    ]);
    expect(r.a.rows[0]!.se).toBeCloseTo(0.0764, 4);
    expect(r.a.rows.at(-1)!.se).toBeCloseTo(0.1346, 4);
    expect([r.a.median, r.b!.median]).toEqual([23, 8]);
    expect(r.b!.rows.at(-1)).toMatchObject({ s: 0, se: null });
  });

  it('gives the textbook log-rank test: χ² = 16.79, O = 9, E = 19.25', () => {
    const t = run(DRUG, PLACEBO).test!;
    expect(t.observed).toBe(9);
    expect(t.expected).toBeCloseTo(19.25, 2);
    expect(t.chi).toBeCloseTo(16.79, 2);
    expect(t.differ).toBe(true);
    // Which group is called A makes no difference.
    expect(run(PLACEBO, DRUG).test!.chi).toBeCloseTo(t.chi, 9);
    expect(run('5 8 9+', '5 8 9+').test).toMatchObject({ chi: 0, p: 1, differ: false });
  });

  it('chi-square tail matches the table', () => {
    for (const [x, p] of [[0.4549, 0.5], [2.7055, 0.1], [3.8415, 0.05], [6.6349, 0.01], [10.828, 0.001]] as const) expect(kapChiTail(x)).toBeCloseTo(p, 4);
    expect(kapChiTail(0)).toBe(1);
    // The two ways of working it out meet.
    expect(Math.abs(kapChiTail(2.9999999) - kapChiTail(3.0000001))).toBeLessThan(1e-6);
  });

  it('agrees with handing the share of each censored part to the parts that lasted longer (400 random sets)', () => {
    let seed = 3;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let n = 0; n < 400; n++) {
      const list: KapTime[] = Array.from({ length: 2 + rnd(20) }, () => ({ t: 1 + rnd(15), open: rnd(3) === 0 }));
      if (list.every((x) => x.open)) continue;
      const r = run(list.map((x) => `${x.t}${x.open ? '+' : ''}`).join(' '));
      // Efron: everybody starts with the weight 1/n; a censored part gives its weight to those after it.
      const xs = r.input.a;
      const w = xs.map(() => 1 / xs.length);
      xs.forEach((x, i) => {
        const after = xs.length - 1 - i;
        if (x.open && after) {
          for (let j = i + 1; j < xs.length; j++) w[j]! += w[i]! / after;
          w[i] = 0;
        }
      });
      for (const row of r.a.rows) expect(row.s).toBeCloseTo(xs.reduce((s, x, i) => s + (x.t > row.t || (x.open && x.t === row.t) ? w[i]! : 0), 0), 9);
      expect(r.a.rows.reduce((s, x) => s + x.failed, 0)).toBe(r.a.failures);
    }
  });

  it('without censoring the curve is the share still working', () => {
    const r = run('2 4 4 7 9');
    expect(r.a.rows.map((x) => Number(x.s.toFixed(9)))).toEqual([0.8, 0.4, 0.2, 0]);
    expect(r.answer).toBe('The curve falls to one half or less at time 4.');
  });

  it('answers in words', () => {
    expect(run('10 20+ 30+ 40+').answer).toBe('The curve stays above one half: 75% at the last failure.');
    expect(run('5 8 9+', '5 8 9+').answer).toBe('Curve A falls to one half or less at time 8. Curve B falls to one half or less at time 8. The data do not show a difference (p = 1).');
  });

  it('clear mistakes', () => {
    expect(parseKapmeier('5 x', '').error).toBe('Group A: "x" is not a time. Write 12, or 12+ if it was still working then.');
    expect(parseKapmeier('5', '').error).toBe('Group A: give 2 to 40 times.');
    expect(parseKapmeier('0 5', '').error).toBe('Group A: times must be above 0 and at most 100000.');
    expect(parseKapmeier('5+ 6+', '').error).toBe('Group A: at least one time must be a failure, without a +.');
    expect(parseKapmeier('5 6', '7').error).toBe('Group B: give 2 to 40 times.');
  });
});
