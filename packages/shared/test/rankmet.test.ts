import { describe, expect, it } from 'vitest';
import { RANKMET_EXAMPLES, fmtRankMet, parseRankMet, rankDcg, solveRankMet, type RankMetFields } from '../src/rankmet';

const base = RANKMET_EXAMPLES[0]!.fields;
const run = (f: Partial<RankMetFields>) => {
  const p = parseRankMet({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveRankMet(p.values);
};

/** Every order of a list. */
function orders(v: number[]): number[][] {
  if (v.length < 2) return [v];
  return v.flatMap((x, i) => orders([...v.slice(0, i), ...v.slice(i + 1)]).map((rest) => [x, ...rest]));
}

describe('Ranking quality', () => {
  it('a worked example: 3 2 3 0 1 2 with plain gains', () => {
    const r = run({ grades: '3 2 3 0 1 2', k: '6', gain: 'linear' });
    expect([r.dcg, r.ideal, r.ndcg].map((v) => v.toFixed(3))).toEqual(['6.861', '7.141', '0.961']);
  });

  it('yes or no grades: precision, recall, average precision, reciprocal rank', () => {
    const r = run(RANKMET_EXAMPLES[2]!.fields);
    expect([r.precision, r.recall, r.reciprocal].map(fmtRankMet)).toEqual(['0.6667', '0.6667', '1']);
    expect(r.averagePrecision).toBeCloseTo((1 + 2 / 3 + 3 / 6) / 3, 12);
    expect(run({ grades: '0 0 1', k: '3' }).reciprocal).toBeCloseTo(1 / 3, 12);
  });

  it('a perfect order scores 1 and has no better swap', () => {
    const r = run(RANKMET_EXAMPLES[3]!.fields);
    expect([r.ndcg, r.swap]).toEqual([1, null]);
    expect(r.answer).toBe('nDCG@4 = 1, the best possible. Of the top 4, 4 are relevant: precision 1, recall 1.');
  });

  it('random lists: the ideal is the best of all orders, and the swap is the best of all swaps', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 80; t++) {
      const grades = Array.from({ length: 2 + Math.floor(rnd() * 5) }, () => Math.floor(rnd() * 5));
      if (!grades.some(Boolean)) continue;
      const k = 1 + Math.floor(rnd() * grades.length);
      const gain = rnd() < 0.5 ? 'linear' : 'power';
      const r = solveRankMet({ grades, k, gain });
      expect(r.ideal).toBeCloseTo(Math.max(...orders(grades).map((o) => rankDcg(o, k, gain))), 9);
      expect(r.dcg).toBeCloseTo(r.rows.reduce((s, x) => s + x.part, 0), 9);
      expect(r.ndcg).toBeLessThanOrEqual(1 + 1e-12);
      expect(r.swap === null).toBe(r.ndcg > 1 - 1e-9);
      if (r.swap) {
        const o = grades.slice();
        [o[r.swap.a - 1], o[r.swap.b - 1]] = [o[r.swap.b - 1]!, o[r.swap.a - 1]!];
        expect(rankDcg(o, k, gain) / r.ideal).toBeCloseTo(r.swap.ndcg, 12);
      }
      const flags = grades.map((g) => (g > 0 ? 1 : 0) as number);
      const places = flags.flatMap((x, i) => (x ? [i + 1] : []));
      expect(r.averagePrecision).toBeCloseTo(places.reduce((s, p, i) => s + (i + 1) / p, 0) / places.length, 12);
      expect(r.precision * k).toBeCloseTo(r.recall * places.length, 9);
    }
  });

  it('clear mistakes', () => {
    const err = (f: Partial<RankMetFields>) => parseRankMet({ ...base, ...f }).error;
    expect(err({ grades: '3' })).toBe('Type the grades of 2 to 10 results, such as 3 0 2 1.');
    expect(err({ grades: '3 7' })).toBe('"7" is not a grade. Use 0 (useless) to 4 (perfect).');
    expect(err({ grades: '0 0' })).toBe('At least one result must be relevant: a grade above 0.');
    expect(err({ k: '7' })).toBe('The cut k is 1 to 6, the number of results.');
  });
});
