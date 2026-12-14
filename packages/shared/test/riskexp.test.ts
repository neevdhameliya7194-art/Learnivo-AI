import { describe, expect, it } from 'vitest';
import { parseRisk, solveRisk } from '../src/riskexp';

const run = (...a: Parameters<typeof parseRisk>) => {
  const p = parseRisk(...a);
  if (!p.values) throw new Error(p.error);
  return solveRisk(p.values);
};

const FIVE = 'Reuse shortfall, 80, 25200\nStaff turnover, 30, 40000\nLate hardware, 10, 15000\nUnclear requirements, 50, 18000, 20, 4000\nServer outage, 5, 30000';

describe('Risk exposure', () => {
  it("Pressman's reuse risk: 80% of 18 components × 100 LOC × 14 per LOC", () => {
    const r = run('Reuse shortfall, 80%, 25200', '80');
    expect(r.rows[0]!.exposure).toBeCloseTo(20160, 9);
    expect(r.answer).toBe('Total exposure 20160: the top 1 of 1 risks (Reuse shortfall) carry 100% of it.');
  });

  it('five risks sorted, shares, the 80% cutoff and risk reduction leverage', () => {
    const r = run(FIVE, '80');
    expect(r.rows.map((x) => x.name)).toEqual(['Reuse shortfall', 'Staff turnover', 'Unclear requirements', 'Late hardware', 'Server outage']);
    expect(r.rows.map((x) => x.exposure)).toEqual([20160, 12000, 9000, 1500, 1500]);
    expect(r.total).toBeCloseTo(44160, 9);
    expect(r.managedCount).toBe(3);
    expect(r.rows.map((x) => x.managed)).toEqual([true, true, true, false, false]);
    expect(r.managedShare).toBeCloseTo(41160 / 44160, 12);
    const u = r.rows[2]!;
    expect(u.exposureAfter).toBeCloseTo(3600, 9);
    expect(u.rrl).toBeCloseTo(1.35, 12);
    expect(r.answer).toBe('Total exposure 44160: the top 3 of 5 risks (Reuse shortfall, Staff turnover, Unclear requirements) carry 93.21% of it.');
    expect(r.lines[0]).toBe('Reuse shortfall: RE = 0.8 × 25200 = 20160 (45.65% of the total)');
    expect(r.lines[5]).toBe('Total exposure = 20160 + 12000 + 9000 + 1500 + 1500 = 44160');
    expect(r.lines[6]).toBe('Sorted from the largest, the first 3 risks reach 93.21%, at least the 80% cutoff');
    expect(r.lines[7]).toBe('Unclear requirements: RRL = (9000 − 3600) ÷ 4000 = 1.35, worth doing (saves more than it costs)');
  });

  it('a cutoff met exactly stops there; 100% takes every risk with exposure', () => {
    const r = run('A, 50, 600\nB, 50, 400', '60');
    expect(r.managedCount).toBe(1);
    expect(run('A, 50, 600\nB, 50, 400', '61').managedCount).toBe(2);
    const all = run('A, 50, 600\nB, 0, 400\nC, 10, 100', '100');
    expect(all.managedCount).toBe(2);
    expect(all.rows[2]!.name).toBe('B');
    expect(all.rows[2]!.managed).toBe(false);
  });

  it('leverage below and at 1, ties keep the typed order', () => {
    const r = run('X, 40, 1000, 30, 200\nY, 20, 2000, 10, 200', '50');
    expect(r.rows.map((x) => x.name)).toEqual(['X', 'Y']);
    expect(r.rows[0]!.rrl).toBeCloseTo(0.5, 12);
    expect(r.rows[1]!.rrl).toBeCloseTo(1, 12);
    expect(r.lines.at(-2)).toBe('X: RRL = (400 − 300) ÷ 200 = 0.5, costs more than it saves');
    expect(r.lines.at(-1)).toBe('Y: RRL = (400 − 200) ÷ 200 = 1, breaks even');
  });

  it('random lists: sorted, shares add to 1, and the cutoff set is the smallest prefix that reaches it', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 8);
      const text = Array.from({ length: n }, (_, i) => `R${i}, ${1 + Math.floor(rnd() * 99)}, ${100 + Math.floor(rnd() * 50000)}`).join('\n');
      const cutoff = 1 + Math.floor(rnd() * 100);
      const r = run(text, String(cutoff));
      for (let i = 1; i < r.rows.length; i++) expect(r.rows[i - 1]!.exposure).toBeGreaterThanOrEqual(r.rows[i]!.exposure);
      expect(r.rows.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1, 12);
      expect(r.rows.reduce((a, x) => a + x.exposure, 0)).toBeCloseTo(r.total, 6);
      // Brute force: smallest k whose top-k exposure reaches the cutoff.
      let k = 0;
      let sum = 0;
      while (sum / r.total < cutoff / 100 - 1e-9) sum += r.rows[k++]!.exposure;
      expect(r.managedCount).toBe(k);
    }
  });

  it('clear mistakes', () => {
    expect(parseRisk('', '80').error).toBe('Type one risk per line: name, probability %, cost if it happens.');
    expect(parseRisk(Array.from({ length: 13 }, (_, i) => `R${i}, 10, 100`).join('\n'), '80').error).toBe('Use at most 12 risks.');
    expect(parseRisk('30, 40, 100', '80').error).toBe('Risk 1: start the line with a name, such as "Staff leave, 30, 40000".');
    expect(parseRisk('A very long risk name that goes on and on and on, 30, 40', '80').error).toBe('Risk 1: keep the name to 40 characters.');
    expect(parseRisk('A, 10, 100\na, 20, 100', '80').error).toBe('Risk 2: "a" is listed twice.');
    expect(parseRisk('A, 10', '80').error).toBe('Risk 1: give the name, probability % and cost (and optionally the probability % after mitigation and the mitigation cost).');
    expect(parseRisk('A, 120, 100', '80').error).toBe('Risk 1: the probability must be a percentage from 0 to 100.');
    expect(parseRisk('A, 20, 0', '80').error).toBe('Risk 1: the cost must be above 0 and at most 1000000000.');
    expect(parseRisk('A, 20, 100, x, 5', '80').error).toBe('Risk 1: the probability after mitigation must be a percentage from 0 to 100.');
    expect(parseRisk('A, 20, 100, 10, 0', '80').error).toBe('Risk 1: the mitigation cost must be above 0 and at most 1000000000.');
    expect(parseRisk('A, 20, 100', '0').error).toBe('The cutoff must be a percentage above 0 and at most 100.');
    expect(parseRisk('A, 0, 100\nB, 0, 50', '80').error).toBe('Every probability is 0, so there is no exposure to rank.');
  });
});
