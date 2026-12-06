import { describe, expect, it } from 'vitest';
import { APTITUDE_CATEGORIES, aptitudeQuestion, aptitudeSet, fmtNum, aptitudeRng } from '../src/aptitude';
import { isValidQuestion } from '../src/quiz';

const nums = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

describe('aptitude generators', () => {
  it('always give four distinct, finite options with the right one present (400 seeds per category)', () => {
    for (const { id } of APTITUDE_CATEGORIES) {
      const seen = new Set<string>();
      for (let seed = 0; seed < 400; seed++) {
        const q = aptitudeQuestion(id, seed);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(isValidQuestion(q)).toBe(true);
        for (const o of q.options) expect(o).not.toMatch(/NaN|Infinity|undefined|-\d/);
        expect(q.prompt).not.toMatch(/NaN|undefined/);
        expect(q.explanation.length).toBeGreaterThan(20);
        seen.add(q.prompt);
      }
      // Plenty of variety, not the same few questions.
      expect(seen.size).toBeGreaterThan(id === 'probability' ? 10 : 25);
    }
  });

  it('is repeatable: the same seed gives the same question', () => {
    expect(aptitudeQuestion('time_work', 42)).toEqual(aptitudeQuestion('time_work', 42));
    expect(aptitudeSet({ seed: 7, count: 10 })).toEqual(aptitudeSet({ seed: 7, count: 10 }));
    expect(aptitudeSet({ seed: 7, count: 10 })).not.toEqual(aptitudeSet({ seed: 8, count: 10 }));
  });

  it('puts the right answer in different positions', () => {
    const positions = new Set(Array.from({ length: 60 }, (_, s) => aptitudeQuestion('percentages', s).answerIndex));
    expect(positions.size).toBe(4);
  });

  it('gets the arithmetic right (checked independently from the question text)', () => {
    for (let seed = 0; seed < 200; seed++) {
      const p = aptitudeQuestion('percentages', seed);
      const [pct, n] = nums(p.prompt);
      expect(p.options[p.answerIndex]).toBe(fmtNum((pct! * n!) / 100));

      const si = aptitudeQuestion('simple_interest', seed);
      const [P, R, T] = nums(si.prompt);
      expect(si.options[si.answerIndex]).toBe(`₹${fmtNum((P! * R! * T!) / 100)}`);

      const tw = aptitudeQuestion('time_work', seed);
      const [a, b] = nums(tw.prompt);
      expect(tw.options[tw.answerIndex]).toBe(`${fmtNum((a! * b!) / (a! + b!))} days`);

      const ci = aptitudeQuestion('compound_interest', seed);
      const [P2, R2, T2] = nums(ci.prompt);
      expect(Number(ci.options[ci.answerIndex]!.slice(1))).toBeCloseTo(P2! * (1 + R2! / 100) ** T2! - P2!, 2);

      const sp = aptitudeQuestion('speed', seed);
      const [L, v, plat] = nums(sp.prompt);
      expect(sp.options[sp.answerIndex]).toBe(`${fmtNum(((L! + (plat ?? 0)) * 18) / (v! * 5))} seconds`);

      const av = aptitudeQuestion('averages', seed);
      const [n2, m, , rest] = nums(av.prompt);
      expect(av.options[av.answerIndex]).toBe(fmtNum(n2! * m! - (n2! - 1) * rest!));
    }
  });

  it('dice probabilities match a full count of the 36 outcomes', () => {
    for (let seed = 0; seed < 100; seed++) {
      const q = aptitudeQuestion('probability', seed);
      const m = q.prompt.match(/sum is (\d+)/);
      if (!m) continue;
      const s = Number(m[1]);
      let ways = 0;
      for (let i = 1; i <= 6; i++) for (let j = 1; j <= 6; j++) if (i + j === s) ways++;
      const [num, den] = q.options[q.answerIndex]!.split('/').map(Number);
      expect(num! / den!).toBeCloseTo(ways / 36, 10);
    }
  });

  it('builds sets from chosen categories, bounded to 1–30 questions', () => {
    const set = aptitudeSet({ seed: 3, count: 12, categories: ['ratio', 'series'] });
    expect(set).toHaveLength(12);
    expect(new Set(set.map((q) => q.category))).toEqual(new Set(['ratio', 'series']));
    expect(new Set(set.map((q) => q.id)).size).toBe(12);
    expect(aptitudeSet({ seed: 1, count: 500 })).toHaveLength(30);
    expect(aptitudeSet({ seed: 1, count: 0 })).toHaveLength(1);
  });

  it('random numbers are seeded and in [0, 1)', () => {
    const r = aptitudeRng(99);
    const xs = Array.from({ length: 1000 }, r);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(aptitudeRng(99)()).toBe(xs[0]);
  });
});
