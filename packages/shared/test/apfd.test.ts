import { describe, expect, it } from 'vitest';
import { APFD_EXAMPLES, apfdAdditionalOrder, apfdOf, apfdTotalOrder, parseApfd, solveApfd } from '../src/apfd';

const run = (finds: string, order = '') => {
  const p = parseApfd(finds, order);
  if (!p.values) throw new Error(p.error);
  return solveApfd(p.values);
};

/** A tiny seeded random number generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const FIVE = APFD_EXAMPLES[0].finds;

describe('APFD test case prioritisation', () => {
  it('gives the textbook 50%, 64% and 84% for three orders of five tests', () => {
    const a = run(FIVE, '1 2 3 4 5');
    expect(a.chosen.apfd).toBeCloseTo(50, 9);
    expect(a.chosen.tf).toEqual([1, 3, 3, 3, 1, 2, 2, 5, 5, 5]);
    expect(a.steps[3]).toBe('APFD = 1 − 30 ÷ (5 × 10) + 1 ÷ (2 × 5) = 0.4 + 0.1 = 0.5, that is 50%.');
    expect(a.answer).toBe('APFD 50% for T1 → T2 → T3 → T4 → T5; the best order, T3 → T5 → T1 → T2 → T4, reaches 84%.');
    expect(run(FIVE, '5 4 3 2 1').chosen.apfd).toBeCloseTo(64, 9);
    const c = run(FIVE, 'T3, T5, T2, T1, T4');
    expect(c.chosen.apfd).toBeCloseTo(84, 9);
    expect(c.answer).toBe('APFD 84% for T3 → T5 → T2 → T1 → T4: no order finds the faults sooner.');
    expect(c.chosen.found).toEqual([0, 7, 10, 10, 10, 10]);
  });

  it('compares total and additional greedy with the best and worst orders', () => {
    const r = run(FIVE);
    expect(r.total.order).toEqual([2, 1, 4, 0, 3]);
    expect(r.total.apfd).toBeCloseTo(78, 9);
    expect(r.additional.order).toEqual([2, 4, 1, 0, 3]);
    expect(r.additional.apfd).toBeCloseTo(84, 9);
    expect(r.best.apfd).toBeCloseTo(84, 9);
    expect(r.bestCount).toBe(6);
    expect(r.worst.apfd).toBeCloseTo(38, 9);
    expect(r.worst.order).toEqual([3, 0, 1, 2, 4]);
  });

  it('shows that additional greedy can miss the best order', () => {
    const r = run(APFD_EXAMPLES[3].finds, APFD_EXAMPLES[3].order);
    expect(r.additional.order).toEqual([0, 1, 2]);
    expect(r.additional.apfd).toBeCloseTo(200 / 3, 9);
    expect(r.best.order).toEqual([1, 2, 0]);
    expect(r.best.apfd).toBeCloseTo(72.2222222, 6);
    expect(r.answer).toBe('APFD 66.67% for T1 → T2 → T3; the best order, T2 → T3 → T1, reaches 72.22%.');
  });

  it('APFD equals the area under the faults-found line (trapezium rule), random check', () => {
    const r = rng(11);
    for (let k = 0; k < 300; k++) {
      const n = 1 + Math.floor(r() * 6);
      const m = 1 + Math.floor(r() * 8);
      const finds = Array.from({ length: n }, () => Array.from({ length: m }, (_, j) => j + 1).filter(() => r() < 0.4));
      // Make sure every fault is found by some test.
      for (let f = 1; f <= m; f++) if (!finds.some((s) => s.includes(f))) finds[Math.floor(r() * n)]!.push(f);
      finds.forEach((s) => s.sort((a, b) => a - b));
      const order = finds.map((_, i) => i).sort(() => r() - 0.5);
      const o = apfdOf(finds, m, order);
      let area = 0;
      for (let i = 1; i <= n; i++) area += (o.found[i - 1]! + o.found[i]!) / 2 / m / n;
      expect(o.apfd).toBeCloseTo(100 * area, 9);
      expect(o.found[n]).toBe(m);
      expect(o.apfd).toBeLessThanOrEqual(100 - 50 / n + 1e-9);
      // The best order is at least as good as both greedy orders.
      const res = solveApfd({ finds, faults: m, order });
      expect(res.best.apfd).toBeGreaterThanOrEqual(Math.max(res.total.apfd, res.additional.apfd, res.chosen.apfd) - 1e-9);
      expect(res.worst.apfd).toBeLessThanOrEqual(res.chosen.apfd + 1e-9);
    }
  });

  it('greedy orders keep every test once and break ties by test number', () => {
    const finds = [[1], [2], [1, 2], []];
    expect(apfdTotalOrder(finds)).toEqual([2, 0, 1, 3]);
    expect(apfdAdditionalOrder(finds)).toEqual([2, 0, 1, 3]);
  });

  it('a single test, tests that find nothing and repeated faults', () => {
    const one = run('1 2 3');
    expect(one.chosen.apfd).toBeCloseTo(50, 9);
    expect(one.answer).toBe('APFD 50% for T1: no order finds the faults sooner.');
    const r = run('-; 1 1 2', '1 2');
    expect(r.input.finds).toEqual([[], [1, 2]]);
    expect(r.chosen.apfd).toBeCloseTo(25, 9);
    expect(r.best.apfd).toBeCloseTo(75, 9);
    expect(run('none; F1').input.finds).toEqual([[], [1]]);
    expect(run('1;2;', '').input.finds).toEqual([[1], [2]]);
  });

  it('rejects mistakes with friendly messages', () => {
    expect(parseApfd('', '').error).toBe('Enter the faults each test finds, one test per group separated by semicolons, such as "1 2; 3; 1 4".');
    expect(parseApfd('1;2;3;4;5;6;7;8;9', '').error).toBe('Use at most 8 tests.');
    expect(parseApfd('1; ; 2', '').error).toBe('Test T2 is empty: write "-" for a test that finds no faults.');
    expect(parseApfd('1; 13', '').error).toBe('In test T2, "13" is not a fault number from 1 to 12.');
    expect(parseApfd('1 x', '').error).toBe('In test T1, "x" is not a fault number from 1 to 12.');
    expect(parseApfd('-; -', '').error).toBe('At least one test must find a fault.');
    expect(parseApfd('1; 3', '').error).toBe('Fault 2 is not found by any test: APFD needs every fault from 1 to 3 to be found. Add it to a test or renumber the faults.');
    expect(parseApfd('1; 2', '1 3').error).toBe('"3" in the order is not a test number from 1 to 2.');
    expect(parseApfd('1; 2', '1 1').error).toBe('The order must list each test from 1 to 2 exactly once.');
    expect(parseApfd('1; 2', '1').error).toBe('The order must list each test from 1 to 2 exactly once.');
  });

  it('every example parses', () => {
    for (const e of APFD_EXAMPLES) expect(parseApfd(e.finds, e.order).values).toBeDefined();
  });
});
