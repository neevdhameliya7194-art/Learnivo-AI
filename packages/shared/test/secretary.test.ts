import { describe, expect, it } from 'vitest';
import { parseSecretary, secretaryChance, secretaryPlay, solveSecretary } from '../src/secretary';

const run = (...a: Parameters<typeof parseSecretary>) => {
  const p = parseSecretary(...a);
  if (!p.values) throw new Error(p.error);
  return solveSecretary(p.values);
};

function perms(n: number): number[][] {
  if (n === 0) return [[]];
  return perms(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n, ...p.slice(i)]));
}

describe('Secretary problem', () => {
  it('known best rules', () => {
    expect(run('3', '1', '1')).toMatchObject({ bestR: 1, p: 0.5 });
    expect(run('4', '1', '1').bestP).toBeCloseTo(11 / 24, 12);
    const h = run('100', '37', '1');
    expect(h.bestR).toBe(37);
    expect(h.p).toBeCloseTo(0.3710, 4);
    expect(h.answer).toBe('Letting 37 of 100 go by gets the very best one with chance 0.371. That is the best rule.');
    expect(run('10', '0', '1').answer).toBe('Letting 0 of 10 go by gets the very best one with chance 0.1. The best rule lets 3 go by, with chance 0.3987.');
  });

  it('the formula equals counting every order for n up to 7', () => {
    for (let n = 2; n <= 7; n++) {
      const all = perms(n);
      for (let r = 0; r < n; r++) {
        const wins = all.filter((p) => p[secretaryPlay(p, r).pick] === 1).length;
        expect(wins / all.length).toBeCloseTo(secretaryChance(n, r), 12);
      }
    }
  });

  it('the best r is near n/e and the chance falls towards 1/e', () => {
    let before = 1;
    for (const n of [5, 10, 20, 50, 100, 200]) {
      const r = run(String(n), '1', '1');
      expect(Math.abs(r.bestR - n / Math.E)).toBeLessThan(1);
      expect(r.bestP).toBeGreaterThan(1 / Math.E);
      expect(r.bestP).toBeLessThan(before);
      before = r.bestP;
    }
  });

  it('the simulation agrees with the formula, and one play is told in words', () => {
    for (const [n, k] of [[10, 3], [50, 18], [100, 60]]) {
      const r = run(String(n), String(k), '4');
      expect(Math.abs(r.simulated - r.p)).toBeLessThan(0.045);
      expect([...r.play.ranks].sort((a, b) => a - b)).toEqual(Array.from({ length: n! }, (_, i) => i + 1));
    }
    expect(secretaryPlay([3, 1, 2], 1)).toMatchObject({ pick: 1, forced: false });
    expect(secretaryPlay([1, 2, 3], 1)).toMatchObject({ pick: 2, forced: true });
    expect(secretaryPlay([3, 1, 2], 0)).toMatchObject({ pick: 0, forced: false });
    for (let t = 1; t < 60; t++) {
      const r = run('10', '3', String(t));
      const got = r.play.ranks[r.play.pick]!;
      expect(r.story).toContain(`rank ${got} of 10`);
      expect(r.story.includes('A win!')).toBe(got === 1);
    }
    expect(run('5', '0', '1').story).toMatch(/^Nobody is let go by\. Take candidate 1, the very first: rank \d of 5/);
  });

  it('clear mistakes', () => {
    expect(parseSecretary('1', '0', '1').error).toBe('The number of candidates must be a whole number from 2 to 200.');
    expect(parseSecretary('10', '10', '1').error).toBe('The number you let go by must be a whole number from 0 to 9.');
    expect(parseSecretary('10', '-1', '1').error).toBe('The number you let go by must be a whole number from 0 to 9.');
    expect(parseSecretary('10', '3', '0').error).toBe('The order number must be a whole number from 1 to 9999.');
  });
});
