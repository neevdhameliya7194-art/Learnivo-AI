import { describe, expect, it } from 'vitest';
import { FISHER_EXAMPLES, fisherChoose, fmtFisher, parseFisher, solveFisher } from '../src/fisherexact';

const base = FISHER_EXAMPLES[0];
type Text = Parameters<typeof parseFisher>[0];
const run = (o: Partial<Text> = {}) => {
  const p = parseFisher({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveFisher(p.values);
};

describe('Fisher’s exact test', () => {
  it('lady tasting tea: 17/70', () => {
    const r = run();
    expect(r.rows.map((x) => Math.round(x.p * 70))).toEqual([1, 16, 36, 16, 1]);
    expect(r.p).toBeCloseTo(17 / 70, 14);
    expect(r.pObserved).toBeCloseTo(16 / 70, 14);
    expect(r.odds).toBe(9);
    expect(r.answer).toBe('p = 0.2429, which is above 0.05, so there is not enough evidence that the first group has the higher rate.');
    expect(run({ tail: 'two' }).p).toBeCloseTo(34 / 70, 14);
    expect(run({ a: '4', b: '0', c: '0', d: '4' }).p).toBeCloseTo(1 / 70, 14);
  });

  it('known two-sided values', () => {
    // 8/2 against 1/5: 400 of the C(16, 9) = 11440 tables.
    expect(run({ ...FISHER_EXAMPLES[1] }).p).toBeCloseTo(400 / 11440, 12);
    expect(run({ ...FISHER_EXAMPLES[2] }).p).toBeCloseTo(0.002759456, 8);
  });

  it('matches shuffling the outcomes in every possible way', () => {
    let seed = 11;
    const rnd = (k: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
    for (let t = 0; t < 40; t++) {
      const [a, b, c, d] = [rnd(5), rnd(4), rnd(4), rnd(5)];
      if (!(a + b) || !(c + d) || !(a + c) || !(b + d)) continue;
      const n = a + b + c + d;
      const count: Record<number, number> = {};
      let all = 0;
      for (let m = 0; m < 1 << n; m++) {
        const bits = m.toString(2).padStart(n, '0');
        if ([...bits].filter((x) => x === '1').length !== a + c) continue;
        const x = [...bits.slice(0, a + b)].filter((y) => y === '1').length;
        count[x] = (count[x] ?? 0) + 1;
        all++;
      }
      const tail = (f: (x: number, k: number) => boolean) => Object.entries(count).reduce((s, [x, k]) => s + (f(Number(x), k) ? k : 0), 0) / all;
      const at = { a: String(a), b: String(b), c: String(c), d: String(d) };
      expect(run({ ...at, tail: 'greater' }).p).toBeCloseTo(tail((x) => x >= a), 12);
      expect(run({ ...at, tail: 'less' }).p).toBeCloseTo(tail((x) => x <= a), 12);
      expect(run({ ...at, tail: 'two' }).p).toBeCloseTo(tail((_, k) => k <= count[a]!), 12);
    }
  });

  it('chances add to 1 at the largest size and swapping groups swaps the tails', () => {
    const r = run({ a: '60', b: '31', c: '22', d: '58' });
    expect(r.rows.reduce((s, x) => s + x.p, 0)).toBeCloseTo(1, 12);
    expect(run({ a: '5', b: '2', c: '3', d: '9', tail: 'greater' }).p).toBeCloseTo(run({ a: '3', b: '9', c: '5', d: '2', tail: 'less' }).p, 14);
  });

  it('helpers', () => {
    expect(fisherChoose(16, 9)).toBe(11440n);
    expect(fisherChoose(3, 5)).toBe(0n);
    expect(fmtFisher(0.0000123)).toBe('1.23 × 10^−5');
    expect(fmtFisher(1)).toBe('1');
    expect(run({ b: '0' }).odds).toBeNull();
  });

  it('clear mistakes', () => {
    const err = (o: Partial<Text>) => parseFisher({ ...base, ...o }).error;
    expect(err({ a: '61' })).toBe('Each count is a whole number from 0 to 60.');
    expect(err({ a: '1.5' })).toBe('Each count is a whole number from 0 to 60.');
    expect(err({ a: '0', b: '0' })).toBe('Each group needs at least one member.');
    expect(err({ a: '0', c: '0' })).toBe('Everyone had the same outcome, so there is nothing to compare.');
    expect(err({ alpha: '5' })).toBe('The significance level is a decimal above 0, up to 0.5, such as 0.05.');
  });
});
