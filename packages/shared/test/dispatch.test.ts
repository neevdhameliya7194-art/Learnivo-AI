import { describe, expect, it } from 'vitest';
import { dispatchCost, parseDispatch, solveDispatch, type DispatchUnit } from '../src/dispatch';

const run = (units: string, demand: string) => {
  const p = parseDispatch(units, demand);
  if (!p.values) throw new Error(p.error);
  return solveDispatch(p.values);
};
const THREE = '561 7.92 0.001562 150 600\n310 7.85 0.00194 100 400\n78 7.97 0.00482 50 200';

describe('Economic load dispatch', () => {
  it('the classic three units at 850 MW: λ = 9.148, 393.2, 334.6 and 122.2 MW', () => {
    const r = run(THREE, '850');
    expect(r.lambda).toBeCloseTo(9.148, 3);
    [393.2, 334.6, 122.2].forEach((p, i) => expect(r.shares[i]!.p).toBeCloseTo(p, 1));
    expect(r.shares.every((x) => x.at === null)).toBe(true);
    expect(r.lines[2]).toBe('Every unit is within its limits, so this is the answer.');
  });

  it('with cheaper coal in unit 1 it is held at 600 MW: 187.1 and 62.9 MW, λ = 8.576', () => {
    const r = run(THREE.replace('561 7.92 0.001562', '459 6.48 0.00128'), '850');
    expect(r.shares[0]).toMatchObject({ p: 600, at: 'max' });
    expect(r.shares[1]!.p).toBeCloseTo(187.1, 1);
    expect(r.shares[2]!.p).toBeCloseTo(62.9, 1);
    expect(r.lambda).toBeCloseTo(8.576, 3);
    expect(r.free.p[0]).toBeGreaterThan(600);
    // Held at its most, a unit is cheaper at the margin than λ.
    expect(r.shares[0]!.incremental).toBeLessThan(r.lambda!);
  });

  it('every unit at a limit', () => {
    const r = run('0 1 0.01 10 50; 0 9 0.01 10 50', '60');
    expect(r.lambda).toBeNull();
    expect(r.shares.map((x) => x.at)).toEqual(['max', 'min']);
    expect(r.answer).toContain('with every unit at a limit');
    expect(run('0 1 0.01 10 50; 0 9 0.01 10 50', '100').shares.map((x) => x.p)).toEqual([50, 50]);
    expect(run('0 1 0.01 10 50; 0 9 0.01 10 50', '20').shares.map((x) => x.p)).toEqual([10, 10]);
  });

  it('meets the demand inside the limits, and no swap between two units is cheaper', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const units: DispatchUnit[] = Array.from({ length: 2 + Math.floor(rnd() * 4) }, () => {
        const min = Math.round(rnd() * 100);
        return { a: rnd() * 500, b: 2 + rnd() * 8, c: 0.001 + rnd() * 0.01, min, max: min + 50 + Math.round(rnd() * 400) };
      });
      const lo = units.reduce((s, u) => s + u.min, 0);
      const hi = units.reduce((s, u) => s + u.max, 0);
      const demand = lo + rnd() * (hi - lo);
      const r = solveDispatch({ units, demand });
      expect(r.shares.reduce((s, x) => s + x.p, 0)).toBeCloseTo(demand, 5);
      units.forEach((u, i) => {
        expect(r.shares[i]!.p).toBeGreaterThanOrEqual(u.min - 1e-6);
        expect(r.shares[i]!.p).toBeLessThanOrEqual(u.max + 1e-6);
      });
      expect(r.proportional).toBeGreaterThanOrEqual(r.cost - 1e-6);
      for (let i = 0; i < units.length; i++)
        for (let j = 0; j < units.length; j++)
          for (const d of [0.01, 1, 20]) {
            const [p, q] = [r.shares[i]!.p + d, r.shares[j]!.p - d];
            if (i === j || p > units[i]!.max || q < units[j]!.min) continue;
            const change = dispatchCost(units[i]!, p) + dispatchCost(units[j]!, q) - r.shares[i]!.cost - r.shares[j]!.cost;
            expect(change).toBeGreaterThan(-1e-6);
          }
    }
  });

  it('explains mistakes', () => {
    const e = (u: string, d = '100') => parseDispatch(u, d).error;
    expect(e('1 2 3 4 5')).toBe('Type 2 to 5 units, one on each line: a, b, c, least MW, most MW.');
    expect(e('1 2 3 4\n1 2 3 4 5')).toBe('Unit 1 needs five numbers: a, b, c, least MW, most MW, like 500 5.3 0.004 200 450.');
    expect(e('1 2 0 4 5\n1 2 3 4 5')).toBe('Unit 1 needs c above 0, so that its incremental cost rises with output.');
    expect(e('1 2 3 4 5\n1 2 3 5 5')).toBe('The most MW of unit 2 must be above its least MW, and at most 100000.');
    expect(e(THREE, '1300')).toBe('The demand must be from 300 to 1200 MW, the least and the most these units can give together.');
  });
});
