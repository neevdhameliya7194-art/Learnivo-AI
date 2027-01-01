import { describe, expect, it } from 'vitest';
import { AIMD_EXAMPLES, AIMD_ROUNDS, jainTwo, parseAimd, solveAimd, type AimdRule } from '../src/aimd';

const run = (rule: AimdRule, cap: string, x: string, y: string, up: string, down: string) => {
  const v = parseAimd(rule, cap, x, y, up, down);
  if (!v.values) throw new Error(v.error);
  return solveAimd(v.values);
};
const ex = (i: number) => {
  const e = AIMD_EXAMPLES[i]!;
  return run(e.rule, e.capacity, e.x, e.y, e.up, e.down);
};

describe('AIMD: two flows sharing a link', () => {
  it('the first rounds by hand', () => {
    const r = ex(0);
    expect(r.rows.slice(0, 6).map((p) => [p.x, p.y, p.event])).toEqual([[5, 35, 'start'], [7, 37, 'up'], [9, 39, 'up'], [11, 41, 'up'], [5.5, 20.5, 'down'], [7.5, 22.5, 'up']]);
    expect(r.rows[4]!.note).toBe('Total was 52, above 50, so both are multiplied by 0.5: 5.5 and 20.5.');
    expect(r).toMatchObject({ losses: 5, firstLoss: 4, gapStart: 30, gapEnd: 30 / 32 });
    expect(r.answer).toBe('After 40 rounds the flows send 24.22 and 25.16 Mbps. Fairness went from 0.64 to 0.9996, where 1 means equal shares.');
  });

  it('AIMD: the gap shrinks by the cut factor at each loss and never otherwise', () => {
    for (const down of [0.3, 0.5, 0.8]) {
      const r = run('aimd', '100', '3', '71', '1.5', String(down));
      expect(r.gapEnd).toBeCloseTo(68 * down ** r.losses, 9);
      r.rows.slice(1).forEach((p, i) => expect(p.fairness).toBeGreaterThanOrEqual(r.rows[i]!.fairness - 1e-12));
    }
  });

  it('AIAD keeps the gap, MIMD keeps the ratio, MIAD pushes the slower flow out', () => {
    const [aiad, mimd, miad] = [ex(1), ex(2), ex(3)];
    expect(aiad.gapEnd).toBeCloseTo(30, 9);
    for (const p of mimd.rows) expect(p.y / p.x).toBeCloseTo(7, 9);
    expect(miad.rows[AIMD_ROUNDS]!.x).toBe(0);
    expect(miad.rows[AIMD_ROUNDS]!.fairness).toBe(0.5);
  });

  it('equal starts stay equal, and landing exactly on the capacity is not a loss', () => {
    const r = run('aimd', '20', '4', '4', '2', '0.5');
    expect(r.rows.every((p) => p.x === p.y && p.fairness === 1)).toBe(true);
    expect(r.rows[3]!.sum).toBe(20);
    expect(r.rows[4]!.event).toBe('up');
    expect(r.firstLoss).toBe(5);
    expect(r.used).toBeGreaterThan(0.5);
    expect(r.used).toBeLessThanOrEqual(1);
  });

  it('Jain’s index runs from 1/2 to 1', () => {
    expect(jainTwo(10, 0)).toBe(0.5);
    expect(jainTwo(7, 7)).toBe(1);
    expect(jainTwo(0, 0)).toBe(1);
    expect(jainTwo(1, 3)).toBeCloseTo(0.8, 12);
  });

  it('clear mistakes', () => {
    expect(parseAimd('aimd', '0', '1', '1', '1', '0.5').error).toBe('The link capacity is a number from 1 to 1000 Mbps.');
    expect(parseAimd('aimd', '50', '0', '1', '1', '0.5').error).toBe('Each starting rate is above 0 and at most 50 Mbps.');
    expect(parseAimd('mimd', '50', '1', '1', '1', '0.5').error).toBe('The increase factor is a number from 1.01 to 2.');
    expect(parseAimd('aimd', '50', '1', '1', '20', '0.5').error).toBe('The amount added is above 0 and at most 12.5, a quarter of the link.');
    expect(parseAimd('aimd', '50', '1', '1', '2', '1').error).toBe('The cut factor is a number from 0.1 to 0.95. TCP uses 0.5.');
    expect(parseAimd('aiad', '50', '1', '1', '2', '30').error).toBe('The amount taken away is above 0 and at most 12.5, a quarter of the link.');
  });
});
