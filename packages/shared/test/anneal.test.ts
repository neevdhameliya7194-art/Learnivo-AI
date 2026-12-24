import { describe, expect, it } from 'vitest';
import { annealProbability, parseAnneal, solveAnneal } from '../src/anneal';

const run = (start: string, temp: string, alpha: string, moves: string) => {
  const p = parseAnneal(start, temp, alpha, moves);
  if (!p.values) throw new Error(p.error);
  return solveAnneal(p.values);
};

describe('Simulated annealing', () => {
  it('worked example: downhill always, uphill by the Metropolis rule, geometric cooling', () => {
    const r = run('20', '10', '0.9', '17 0.5; 21 0.3; 19 0.9; 25 0.6; 16 0.2; 18 0.95');
    expect(r.rows.map((q) => q.accepted)).toEqual([true, true, true, false, true, false]);
    expect(r.rows.map((q) => q.current)).toEqual([17, 21, 19, 19, 16, 16]);
    expect(r.rows.map((q) => q.best)).toEqual([17, 17, 17, 17, 16, 16]);
    expect(r.rows[1]!.p).toBeCloseTo(Math.exp(-4 / 9), 12);
    expect(r.rows[3]!.p).toBeCloseTo(Math.exp(-6 / 7.29), 12);
    expect(r.rows[5]!.temp).toBeCloseTo(10 * 0.9 ** 5, 12);
    expect(r.finalTemp).toBeCloseTo(10 * 0.9 ** 6, 12);
    expect(r.rows.map((q) => q.text)).toEqual([
      'Move 1 at T = 10: 20 → 17, Δ = −3 ≤ 0, so accept.',
      'Move 2 at T = 9: 17 → 21, Δ = 4, p = e^(−4/9) = 0.6412; u = 0.3 < p, so accept the worse cost.',
      'Move 3 at T = 8.1: 21 → 19, Δ = −2 ≤ 0, so accept.',
      'Move 4 at T = 7.29: 19 → 25, Δ = 6, p = e^(−6/7.29) = 0.4391; u = 0.6 ≥ p, so reject and stay at 19.',
      'Move 5 at T = 6.561: 19 → 16, Δ = −3 ≤ 0, so accept.',
      'Move 6 at T = 5.905: 16 → 18, Δ = 2, p = e^(−2/5.905) = 0.7127; u = 0.95 ≥ p, so reject and stay at 16.',
    ]);
    expect(r.answer).toBe('After 6 moves the cost is 16 (lowest held: 16). Accepted 4 of 6 (1 uphill), and the temperature fell from 10 to 5.314.');
  });

  it('textbook value: Δ = 1 at T = 1 gives e^−1; a cold search behaves like hill climbing', () => {
    expect(annealProbability(1, 1)).toBeCloseTo(0.36788, 5);
    expect(annealProbability(0, 5)).toBe(1);
    expect(annealProbability(-3, 5)).toBe(1);
    const cold = run('20', '0.01', '1', '21 0.001; 19 0.5; 30 0.001; 18 0.99');
    expect(cold.rows.map((q) => q.accepted)).toEqual([false, true, false, true]);
    expect(cold.answer).toBe('After 4 moves the cost is 18 (lowest held: 18). Accepted 2 of 4 (0 uphill), and the temperature stayed at 0.01.');
    expect(run('17', '0.3645', '0.9', '25 0.6').rows[0]!.text).toBe('Move 1 at T = 0.3645: 17 → 25, Δ = 8, p = e^(−8/0.3645) < 0.0001; u = 0.6 ≥ p, so reject and stay at 17.');
    expect(run('5', '100', '0.5', '9 0.5').answer).toBe('After 1 move the cost is 9 (lowest held: 5). Accepted 1 of 1 (1 uphill), and the temperature fell from 100 to 50.');
  });

  it('an equal cost is taken, and u exactly at p is rejected', () => {
    expect(run('7', '3', '0.5', '7 0.999').rows[0]!.accepted).toBe(true);
    const p = Math.exp(-2 / 4);
    expect(solveAnneal({ start: 1, temp: 4, alpha: 0.9, moves: [{ cost: 3, u: p }] }).rows[0]!.accepted).toBe(false);
    expect(solveAnneal({ start: 1, temp: 4, alpha: 0.9, moves: [{ cost: 3, u: p - 1e-9 }] }).rows[0]!.accepted).toBe(true);
  });

  it('random runs agree with a separate plain loop, and the bounds hold', () => {
    let seed = 2024;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 300; i++) {
      const start = Math.floor(rnd() * 200) - 100;
      const temp = 0.1 + rnd() * 50;
      const alpha = 0.5 + rnd() * 0.5;
      const moves = Array.from({ length: 1 + Math.floor(rnd() * 10) }, () => ({ cost: Math.floor(rnd() * 200) - 100, u: rnd() }));
      const r = solveAnneal({ start, temp, alpha, moves });
      let cur = start;
      let low = start;
      let acc = 0;
      moves.forEach((m, k) => {
        const t = temp * alpha ** k;
        if (m.cost <= cur || m.u < Math.exp((cur - m.cost) / t)) {
          cur = m.cost;
          acc++;
        }
        low = Math.min(low, cur);
        expect(r.rows[k]!.temp).toBeCloseTo(t, 9);
        // Far uphill at a low temperature the probability underflows to exactly 0.
        expect(r.rows[k]!.p).toBeGreaterThanOrEqual(0);
        expect(r.rows[k]!.p).toBeLessThanOrEqual(1);
      });
      expect(r.finalCost).toBe(cur);
      expect(r.best).toBe(low);
      expect(r.accepted).toBe(acc);
      expect(r.best).toBeLessThanOrEqual(Math.min(start, r.finalCost));
      expect(r.uphillAccepted).toBeLessThanOrEqual(r.accepted);
    }
  });

  it('a hotter search accepts the same uphill move more readily', () => {
    for (const delta of [0.5, 1, 4, 20]) {
      let last = 0;
      for (const t of [0.5, 1, 2, 5, 10, 100]) {
        const p = annealProbability(delta, t);
        expect(p).toBeGreaterThan(last);
        last = p;
      }
    }
  });

  it('every error message', () => {
    const e = (...a: [string, string, string, string]) => parseAnneal(...a).error;
    expect(e('x', '10', '0.9', '17 0.5')).toBe('Type the starting cost as a number, such as 20.');
    expect(e('10001', '10', '0.9', '17 0.5')).toBe('Keep every cost between −10000 and 10000.');
    expect(e('20', '0', '0.9', '17 0.5')).toBe('Type the starting temperature as a number above 0, such as 10.');
    expect(e('20', '', '0.9', '17 0.5')).toBe('Type the starting temperature as a number above 0, such as 10.');
    expect(e('20', '10001', '0.9', '17 0.5')).toBe('Keep the temperature at 10000 or less.');
    expect(e('20', '10', '1.1', '17 0.5')).toBe('Type the cooling factor α as a number above 0 and at most 1, such as 0.9.');
    expect(e('20', '10', '0', '17 0.5')).toBe('Type the cooling factor α as a number above 0 and at most 1, such as 0.9.');
    expect(e('20', '10', '0.9', ' ; ')).toBe('Type at least one move as the new cost and a random number, such as 17 0.5.');
    expect(e('20', '10', '0.9', Array(11).fill('17 0.5').join('; '))).toBe('Use at most 10 moves.');
    expect(e('20', '10', '0.9', '17 0.5; 21')).toBe('"21" is not a move. Type the new cost, then a random number from 0 to 1, such as 17 0.5.');
    expect(e('20', '10', '0.9', '17 abc')).toBe('"17 abc" is not a move. Type the new cost, then a random number from 0 to 1, such as 17 0.5.');
    expect(e('20', '10', '0.9', '20000 0.5')).toBe('Keep every cost between −10000 and 10000.');
    expect(e('20', '10', '0.9', '17 1')).toBe('A random number must be at least 0 and below 1.');
    expect(e('20', '10', '0.9', '17 −0.1')).toBe('A random number must be at least 0 and below 1.');
    expect(parseAnneal('−5', '10', '1', '−7, 0.5\n3 .25').values).toEqual({ start: -5, temp: 10, alpha: 1, moves: [{ cost: -7, u: 0.5 }, { cost: 3, u: 0.25 }] });
  });
});
