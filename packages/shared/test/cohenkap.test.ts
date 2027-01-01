import { describe, expect, it } from 'vitest';
import { COHENKAP_EXAMPLES, kappaWord, parseCohenKap, solveCohenKap, type CohenKapFields, type KappaWeight } from '../src/cohenkap';

const run = (table: string, weight: KappaWeight = 'none') => {
  const p = parseCohenKap({ table, weight });
  if (!p.values) throw new Error(p.error);
  return solveCohenKap(p.values);
};
const err = (table: string) => parseCohenKap({ table, weight: 'none' } as CohenKapFields).error;
let seed = 57;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const random = (k: number, most: number) => Array.from({ length: k }, () => Array.from({ length: k }, () => 1 + rnd(most)));
const text = (m: number[][]) => m.map((r) => r.join(' ')).join('\n');

describe('Cohen’s kappa', () => {
  it('textbook table 20, 5, 10, 15: 0.7 observed, 0.5 by luck, kappa 0.4', () => {
    const r = run('20 5\n10 15');
    expect(r.po).toBeCloseTo(0.7, 12);
    expect(r.pe).toBeCloseTo(0.5, 12);
    expect(r.kappa).toBeCloseTo(0.4, 12);
    // √(0.7 × 0.3 / 50) / 0.5
    expect(r.error).toBeCloseTo(0.12961, 5);
  });

  it('much agreement, little kappa: when nearly everything is in one category', () => {
    const r = run(COHENKAP_EXAMPLES[1]!.fields.table);
    expect(r.po).toBeCloseTo(0.91, 12);
    expect(r.pe).toBeCloseTo(0.94 * 0.95 + 0.06 * 0.05, 12);
    expect(r.word).toBe('slight');
  });

  it('luck: the mean agreement over every way of pairing the two lists of answers', () => {
    const orders = (v: number[]): number[][] => (v.length < 2 ? [v] : v.flatMap((x, i) => orders([...v.slice(0, i), ...v.slice(i + 1)]).map((o) => [x, ...o])));
    for (let t = 0; t < 25; t++) {
      const a = Array.from({ length: 6 }, () => rnd(3));
      const b = Array.from({ length: 6 }, () => rnd(3));
      const table = [0, 1, 2].map((i) => [0, 1, 2].map((j) => a.filter((x, k) => x === i && b[k] === j).length));
      if (parseCohenKap({ table: text(table), weight: 'none' }).error) continue;
      const all = orders(b);
      const mean = all.reduce((s, o) => s + o.filter((x, k) => x === a[k]).length / 6, 0) / all.length;
      expect(run(text(table)).pe).toBeCloseTo(mean, 10);
    }
  });

  it('with squared weights kappa equals the concordance of the two scores', () => {
    for (let t = 0; t < 200; t++) {
      const m = random(2 + rnd(4), 12);
      const pairs = m.flatMap((r, i) => r.flatMap((v, j) => Array.from({ length: v }, () => [i, j] as const)));
      const n = pairs.length;
      const mean = (k: 0 | 1) => pairs.reduce((s, p) => s + p[k], 0) / n;
      const [x, y] = [mean(0), mean(1)];
      const cov = (f: (p: readonly [number, number]) => number) => pairs.reduce((s, p) => s + f(p), 0) / n;
      const ccc = (2 * cov((p) => (p[0] - x) * (p[1] - y))) / (cov((p) => (p[0] - x) ** 2) + cov((p) => (p[1] - y) ** 2) + (x - y) ** 2);
      expect(run(text(m), 'square').kappa).toBeCloseTo(ccc, 10);
    }
  });

  it('two categories: weights change nothing; swapping the judges never does', () => {
    for (let t = 0; t < 100; t++) {
      const m = random(2, 30);
      const k = run(text(m)).kappa;
      expect(run(text(m), 'linear').kappa).toBeCloseTo(k, 12);
      expect(run(text(m), 'square').kappa).toBeCloseTo(k, 12);
      const big = random(4, 20);
      const turned = big.map((_, i) => big.map((r) => r[i]!));
      for (const w of ['none', 'linear', 'square'] as const) expect(run(text(big), w).kappa).toBeCloseTo(run(text(turned), w).kappa, 12);
    }
  });

  it('bounds: 1 when they always agree, about 0 when the table is what luck gives, never above the ceiling', () => {
    expect(run('7 0\n0 9').kappa).toBe(1);
    expect(run('12 18\n8 12').kappa).toBeCloseTo(0, 12);
    expect(run('0 5\n5 0').kappa).toBe(-1);
    for (let t = 0; t < 200; t++) {
      const r = run(text(random(3, 25)));
      expect(r.plain).toBeLessThanOrEqual(r.most + 1e-12);
      expect(r.most).toBeLessThanOrEqual(1 + 1e-12);
    }
    expect([0.2, 0.21, 0.6, 0.8, 0.81, -0.1].map(kappaWord)).toEqual(['slight', 'fair', 'moderate', 'substantial', 'almost perfect', 'worse than luck']);
  });

  it('clear mistakes', () => {
    expect(err('1 2')).toBe('Type 2 to 5 rows, one on each line.');
    expect(err('1 2\n3 x')).toBe('Row 2: "x" is not a whole number from 0 to 9999.');
    expect(err('1 2\n3')).toBe('Row 2 has 1 number. The table must be square, so it needs 2.');
    expect(err('0 0\n0 0')).toBe('All counts are 0. Put in at least one item.');
    expect(err('8 0\n0 0')).toBe('Both judges used one category only, so kappa is 0 divided by 0.');
  });
});
