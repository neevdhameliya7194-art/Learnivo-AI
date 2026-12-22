import { describe, expect, it } from 'vitest';
import { parsePermCycle, permCompose, permCycleText, solvePermCycle } from '../src/permcycle';

const run = (s: string, t = '', k = '1') => {
  const p = parsePermCycle(s, t, k);
  if (!p.values) throw new Error(p.error);
  return solvePermCycle(p.values);
};

describe('Permutations and cycles', () => {
  it('textbook example in one-line form', () => {
    const r = run('3 1 2 5 4', '', '4');
    expect(r.cycles).toEqual([
      [1, 3, 2],
      [4, 5],
    ]);
    expect(r.answer).toBe('σ = (1 3 2)(4 5) has order 6 and is odd.');
    expect(r.inversions).toBe(3);
    expect(permCycleText(r.inverse)).toBe('(1 2 3)(4 5)');
    expect(permCycleText(r.powered)).toBe('(1 3 2)');
  });

  it('products apply the right factor first', () => {
    const r = run('(1 2)', '(2 3)');
    // 3 → 2 → 1 under στ.
    expect(permCycleText(r.sigmaTau!)).toBe('(1 2 3)');
    expect(permCycleText(r.tauSigma!)).toBe('(1 3 2)');
    expect(r.lines.at(-1)).toBe('Products (right factor first): στ = (1 2 3) and τσ = (1 3 2). They differ: σ and τ do not commute.');
    expect(run('(1 2)', '(3 4)').lines.at(-1)).toContain('σ and τ commute');
    // Overlapping cycles in one box are multiplied the same way.
    expect(run('(1 2)(2 3)').input.sigma).toEqual(run('(1 2 3)').input.sigma);
  });

  it('identity, fixed points and negative powers', () => {
    const e = run('e');
    expect(e.answer).toBe('σ is the identity e: nothing moves.');
    expect(e.order).toBe(1);
    expect(run('(5)').input.sigma).toEqual([1, 2, 3, 4, 5]);
    const r = run('(1 2 3 4 5)', '', '-1');
    expect(r.powered).toEqual(r.inverse);
    expect(r.lines[5]).toBe('Power: −1 leaves remainder 4 when divided by the order 5, so σ^(−1) = σ^4 = (1 5 4 3 2).');
  });

  it('every permutation of 5, and random ones of 10, agree with repeated application', () => {
    const all = (xs: number[]): number[][] => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => all([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
    let seed = 9;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const random = () => {
      const p = Array.from({ length: 10 }, (_, i) => i + 1);
      for (let i = 9; i > 0; i--) {
        const j = rnd(i + 1);
        [p[i], p[j]] = [p[j]!, p[i]!];
      }
      return p;
    };
    let evens = 0;
    const id = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
    const small = all([1, 2, 3, 4, 5]);
    for (const p of [...small, ...Array.from({ length: 100 }, random)]) {
      const k = rnd(40);
      const r = run(p.join(' '), '', String(k));
      if (p.length === 5 && r.even) evens++;
      // Order by brute force.
      let q = p;
      let order = 1;
      while (q.some((x, i) => x !== i + 1)) {
        q = permCompose(p, q);
        order++;
      }
      expect(r.order).toBe(order);
      let pow = id(p.length);
      for (let i = 0; i < k; i++) pow = permCompose(p, pow);
      expect(r.powered).toEqual(pow);
      expect(permCompose(p, r.inverse)).toEqual(id(p.length));
      expect(r.even).toBe(r.inversions % 2 === 0);
      // The swaps multiply back to σ, and the cycle text reads back as σ.
      const swapped = r.swaps.reduceRight((acc, [a, b]) => acc.map((x) => (x === a ? b : x === b ? a : x)), id(p.length));
      expect(swapped).toEqual(p);
      expect(run(permCycleText(p) === 'e' ? `(${p.length})` : `${permCycleText(p)}(${p.length})`).input.sigma).toEqual(p);
    }
    expect(evens).toBe(60);
  });

  it('clear mistakes', () => {
    const e = (s: string, t = '', k = '1') => parsePermCycle(s, t, k).error;
    expect(e('')).toBe('Type σ as 3 1 2 5 4 or as cycles like (1 3 2)(4 5).');
    expect(e('3 1 4')).toBe('σ: a one-line permutation of 3 numbers uses each of 1 to 3 once, but 2 is missing.');
    expect(e('(1 2 1)')).toBe('σ: a number is repeated inside the cycle (1 2 1).');
    expect(e('(1 2')).toBe('σ: write cycles in brackets, like (1 3 2)(4 5).');
    expect(e('(1 2)', '(1 12)')).toBe('τ: "12" must be a whole number from 1 to 10.');
    expect(e('(1 2)', '', '1.5')).toBe('The power must be a whole number from −1000 to 1000.');
    expect(e('(1 2)', '', '')).toBe('The power must be a whole number from −1000 to 1000.');
  });
});
