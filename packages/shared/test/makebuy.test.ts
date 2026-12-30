import { describe, expect, it } from 'vitest';
import { MAKEBUY_EXAMPLES, parseMakeBuy, solveMakeBuy } from '../src/makebuy';

const run = (options: string, budget = '400') => {
  const p = parseMakeBuy(options, budget);
  if (!p.values) throw new Error(p.error);
  return solveMakeBuy(p.values);
};

describe('Make-or-buy decision tree', () => {
  it('the usual textbook figures: build 429, reuse 382.4, buy 267, contract 410', () => {
    const r = run('Build: 0.3 380, 0.7 450\nReuse: 0.4 275, 0.6 (0.2 310, 0.8 490)\nBuy: 0.7 210, 0.3 400\nContract: 0.6 350, 0.4 500');
    [429, 382.4, 267, 410].forEach((v, i) => expect(r.rows[i]!.expected).toBeCloseTo(v, 9));
    expect(r.rows[1]!.inner[0]).toBeCloseTo(454, 9);
    expect(r.rows[1]!.working).toBe('0.4 × 275 + 0.6 × 454 = 382.4');
    expect(r.answer).toBe('Buy has the lowest expected cost, 267. Next is Reuse at 382.4.');
    expect(r.lead).toBeCloseTo(115.4, 9);
  });

  it('the cheapest on average can have the worst bad case', () => {
    const r = run(MAKEBUY_EXAMPLES[1].options, '250');
    expect(r.rows.map((x) => x.expected)).toEqual([220, 200]);
    expect(r).toMatchObject({ choice: 1, safest: 0, budgetChoice: 0 });
    expect(r.rows.map((x) => x.within)).toEqual([1, 0.8]);
    expect(r.rows[1]).toMatchObject({ best: 100, worst: 600 });
  });

  it('expected cost and budget chance agree with walking 100,000 evenly spaced draws', () => {
    const r = run(MAKEBUY_EXAMPLES[0].options, '400');
    for (const row of r.rows) {
      expect(row.leaves.reduce((s, l) => s + l.p, 0)).toBeCloseTo(1, 12);
      const N = 100000;
      let [sum, ok] = [0, 0];
      for (let i = 0; i < N; i++) {
        let u = (i + 0.5) / N;
        const leaf = row.leaves.find((l) => (u -= l.p) < 0) ?? row.leaves.at(-1)!;
        sum += leaf.cost;
        if (leaf.cost <= 400) ok++;
      }
      expect(sum / N).toBeCloseTo(row.expected, 1);
      expect(ok / N).toBeCloseTo(row.within, 3);
      expect(row.expected).toBeGreaterThanOrEqual(row.best);
      expect(row.expected).toBeLessThanOrEqual(row.worst);
    }
  });

  it('ties, and an outcome with no chance is not a worst case', () => {
    expect(run('A: 1 100\nB: 0.5 50, 0.5 150').answer).toBe('A and B tie for the lowest expected cost, 100.');
    expect(run('A: 1 100, 0 900\nB: 1 300').rows[0]!.worst).toBe(100);
  });

  it('clear mistakes', () => {
    const err = (t: string, b = '400') => parseMakeBuy(t, b).error;
    const B = '\nBuy: 1 10';
    expect(err('Build: 1 5')).toBe('Give 2 to 5 options, one on each line.');
    expect(err(`0.4 5${B}`)).toBe('Start each line with a name and a colon, such as Buy: 0.7 210, 0.3 400.');
    expect(err(`A very long name here: 1 5${B}`)).toBe('Keep names to 14 letters: “A very long name here” is too long.');
    expect(err(`buy: 1 5${B}`)).toBe('Buy is listed twice.');
    expect(err(`Build: 0.4${B}`)).toBe('Build: “0.4” should be a chance and a cost, such as 0.3 380.');
    expect(err(`Build:${B}`)).toBe('Build needs at least one chance and cost.');
    expect(err(`Build: 30 5, 70 8${B}`)).toBe('Build: a chance cannot be more than 1.');
    expect(err(`Build: 0.3 5, 0.6 8${B}`)).toBe('Build: the chances add up to 0.9, not 1.');
    expect(err(`Build: 0.3 5, 0.7 (0.5 1, 0.4 2)${B}`)).toBe('Build: the chances in the bracket add up to 0.9, not 1.');
    expect(err(`Build: 1 2000000${B}`)).toBe('Keep every cost at 1000000 or less.');
    expect(err(`Build: 0.1 1, 0.1 1, 0.1 1, 0.1 1, 0.1 1, 0.5 1${B}`)).toBe('Build: use at most 5 outcomes.');
    expect(err(`Build: 1 5${B}`, '0')).toBe('The budget is a number above 0, up to 1000000.');
  });
});
