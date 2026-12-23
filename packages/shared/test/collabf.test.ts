import { describe, expect, it } from 'vitest';
import { collabShow, collabSimilarity, parseCollab, solveCollab } from '../src/collabf';

const TABLE = '5 3 4 4 -\n3 1 2 3 3\n4 3 4 3 5\n3 3 1 5 4\n1 5 5 2 1';

const run = (...a: Parameters<typeof parseCollab>) => {
  const p = parseCollab(...a);
  if (!p.values) throw new Error(p.error);
  return solveCollab(p.values);
};

describe('User-based collaborative filtering', () => {
  it('reproduces the classic five-user example (Pearson, k = 2 gives 4.87)', () => {
    const r = run(TABLE, 'pearson', '1', '5', '2');
    const sims = r.neighbours.map((n) => Number(n.sim!.toFixed(2)));
    expect(sims).toEqual([0.85, 0.71, 0, -0.79]);
    expect(r.means[0]).toBe(4);
    expect(r.means[1]).toBeCloseTo(2.4, 12);
    expect(r.prediction!).toBeCloseTo(4 + (0.8528 * 0.6 + 0.7071 * 1.2) / (0.8528 + 0.7071), 3);
    expect(r.answer).toBe('Predicted rating for user 1, item 5: 4.872, from U2 (0.8528), U3 (0.7071) by Pearson similarity.');
    expect(r.neighbours.map((n) => n.why)).toEqual(['used', 'used', 'not similar (≤ 0)', 'not similar (≤ 0)']);
  });

  it('cosine similarity gives a weighted average of the neighbours’ ratings', () => {
    const r = run(TABLE, 'cosine', '1', '5', '2');
    const top = [...r.neighbours].sort((a, b) => b.sim! - a.sim!).slice(0, 2);
    const expected = (top[0]!.sim! * top[0]!.rating + top[1]!.sim! * top[1]!.rating) / (top[0]!.sim! + top[1]!.sim!);
    expect(r.prediction!).toBeCloseTo(expected, 12);
    // A weighted average lies between the smallest and largest rating used.
    expect(r.prediction!).toBeGreaterThanOrEqual(Math.min(top[0]!.rating, top[1]!.rating));
    expect(r.prediction!).toBeLessThanOrEqual(Math.max(top[0]!.rating, top[1]!.rating));
  });

  it('agrees with a plain vector calculation on random tables', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 3 + Math.floor(rnd() * 5);
      const m = 3 + Math.floor(rnd() * 5);
      const ratings = Array.from({ length: n }, () => Array.from({ length: m }, () => (rnd() < 0.25 ? null : 1 + Math.floor(rnd() * 5))));
      ratings[0]![0] = null;
      ratings[0]![1] = 3;
      const method = t % 2 ? 'pearson' : 'cosine';
      const k = 1 + Math.floor(rnd() * (n - 1));
      const r = solveCollab({ ratings, method, user: 0, item: 0, k });
      // Independent: dot products on centred vectors restricted to shared items.
      const cands: { v: number; s: number; rv: number; mv: number }[] = [];
      for (let v = 1; v < n; v++) {
        if (ratings[v]![0] === null) continue;
        const idx = [...Array(m).keys()].filter((j) => ratings[0]![j] !== null && ratings[v]![j] !== null);
        if (idx.length < 2) continue;
        const a = idx.map((j) => ratings[0]![j]!);
        const b = idx.map((j) => ratings[v]![j]!);
        const ca = method === 'pearson' ? a.map((x) => x - a.reduce((p, q) => p + q, 0) / a.length) : a;
        const cb = method === 'pearson' ? b.map((x) => x - b.reduce((p, q) => p + q, 0) / b.length) : b;
        const dot = ca.reduce((s, x, i) => s + x * cb[i]!, 0);
        const na = Math.hypot(...ca);
        const nb = Math.hypot(...cb);
        if (na < 1e-9 || nb < 1e-9) continue;
        const s = dot / (na * nb);
        expect(s).toBeGreaterThanOrEqual(-1 - 1e-9);
        expect(s).toBeLessThanOrEqual(1 + 1e-9);
        const all = ratings[v]!.filter((x): x is number => x !== null);
        if (s > 1e-12) cands.push({ v, s, rv: ratings[v]![0]!, mv: all.reduce((p, q) => p + q, 0) / all.length });
      }
      cands.sort((x, y) => y.s - x.s || x.v - y.v);
      const use = cands.slice(0, k);
      if (!use.length) {
        expect(r.prediction).toBeNull();
        continue;
      }
      const own = ratings[0]!.filter((x): x is number => x !== null);
      const mu = own.reduce((p, q) => p + q, 0) / own.length;
      const den = use.reduce((p, c) => p + c.s, 0);
      const pred = method === 'pearson' ? mu + use.reduce((p, c) => p + c.s * (c.rv - c.mv), 0) / den : use.reduce((p, c) => p + c.s * c.rv, 0) / den;
      expect(r.prediction!).toBeCloseTo(pred, 9);
    }
  });

  it('explains users it cannot use', () => {
    const r = run('4 - 2 -\n- 5 3 1\n4 4 2 5\n3 3 3 2', 'pearson', '1', '4', '3');
    expect(r.neighbours.map((n) => n.why)).toEqual(['only 1 item in common', 'used', 'no spread in the common ratings']);
    const none = run('4 - 2 -\n- 5 3 1', 'cosine', '1', '4', '1');
    expect(none.prediction).toBeNull();
    expect(none.answer).toBe('No prediction for user 1, item 4: no user who rated item 4 has a positive cosine similarity on 2 or more shared items.');
    expect(collabSimilarity([1, null, 3], [2, 5, null], 'cosine')).toEqual({ common: [0], sim: null });
    expect(collabShow(-0.25)).toBe('−0.25');
  });

  it('gives a friendly message for each mistake', () => {
    expect(parseCollab(TABLE, 'jaccard', '1', '5', '2').error).toBe('Choose cosine or Pearson similarity.');
    expect(parseCollab('5 3', 'cosine', '1', '1', '1').error).toBe('Type 2 to 8 users, one row each (or separated by ;).');
    expect(parseCollab('5; 3', 'cosine', '1', '1', '1').error).toBe('Row 1 needs 2 to 8 items.');
    expect(parseCollab('5 3 1; 3 2', 'cosine', '1', '1', '1').error).toBe('Row 2 has 2 items but row 1 has 3. Use - for a missing rating.');
    expect(parseCollab('5 x; 3 2', 'cosine', '1', '1', '1').error).toBe('"x" in row 1 is not a rating from 0 to 10 or - for missing.');
    expect(parseCollab(TABLE, 'cosine', '6', '5', '2').error).toBe('The user is a whole number from 1 to 5.');
    expect(parseCollab(TABLE, 'cosine', '1', '0', '2').error).toBe('The item is a whole number from 1 to 5.');
    expect(parseCollab(TABLE, 'cosine', '1', '2', '2').error).toBe('User 1 has already rated item 2 (3). Pick a cell with -.');
    expect(parseCollab('- -; 1 2', 'cosine', '1', '1', '1').error).toBe('User 1 has no ratings yet, so there is nothing to compare.');
    expect(parseCollab(TABLE, 'cosine', '1', '5', '5').error).toBe('k is a whole number from 1 to 4.');
  });
});
