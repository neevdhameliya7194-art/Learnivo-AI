import { describe, expect, it } from 'vitest';
import { SUITE_EXAMPLES, parseSuite, solveSuite, suiteMissing, type SuiteInput } from '../src/suitemin';

const run = (text: string) => {
  const p = parseSuite(text);
  if (!p.values) throw new Error(p.error);
  return solveSuite(p.values);
};

/** A second method: cheapest cost of every set of covered requirements, one test at a time. */
function table(i: SuiteInput) {
  const full = 2 ** i.requirements.length;
  let cost = Array.from({ length: full }, (_, s) => (s ? Infinity : 0));
  for (const t of i.tests) {
    const m = t.covers.reduce((a, r) => a + 2 ** r, 0);
    const next = cost.slice();
    cost.forEach((v, s) => (next[s | m] = Math.min(next[s | m]!, v + t.minutes)));
    cost = next;
  }
  return cost[full - 1]!;
}

describe('Test suite minimisation', () => {
  it('web shop', () => {
    const r = run(SUITE_EXAMPLES[0]!.text);
    expect(r.input.requirements).toEqual(['login', 'search', 'cart', 'pay', 'refund']);
    // T3 + T4 give search, cart, pay, refund in 10 minutes; T5 adds login in 3.
    expect(r.best.map((i) => r.input.tests[i]!.name)).toEqual(['T3', 'T4', 'T5']);
    expect(r.answer).toBe('T3, T4, T5 cover everything in 13 minutes instead of 35. 3 of 6 tests can go.');
    expect(r.essential).toEqual([]);
  });

  it('greedy can be fooled', () => {
    const r = run(SUITE_EXAMPLES[1]!.text);
    // A gives 4 in 4 minutes, but then B and C are still needed.
    expect([r.bestMinutes, r.greedyMinutes]).toEqual([6, 10]);
    expect(r.essential.map((e) => r.input.tests[e.test]!.name)).toEqual(['B', 'C']);
  });

  it('all tests needed, and one test for all', () => {
    expect(run('A 1: x\nB 2: y').answer).toBe('All 2 tests are needed: leaving out any of them loses a requirement.');
    expect(run('A 1: x\nB 2: x y').answer).toBe('B covers everything in 2 minutes instead of 3. 1 of 2 tests can go.');
  });

  it('agrees with a table over sets of requirements on random suites; greedy stays within its bound', () => {
    let seed = 29;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let worse = 0;
    for (let k = 0; k < 200; k++) {
      const m = 3 + Math.floor(rnd() * 6);
      const rows = Array.from({ length: 2 + Math.floor(rnd() * 8) }, (_, i) => ({ name: `T${i}`, minutes: 1 + Math.floor(rnd() * 9), covers: Array.from({ length: m }, (_, r) => r).filter(() => rnd() < 0.35) })).filter((t) => t.covers.length);
      const used = [...new Set(rows.flatMap((t) => t.covers))].sort((a, b) => a - b);
      if (rows.length < 2) continue;
      const input = { requirements: used.map((r) => `r${r}`), tests: rows.map((t) => ({ ...t, covers: t.covers.map((r) => used.indexOf(r)) })) };
      const r = solveSuite(input);
      expect(r.bestMinutes).toBe(table(input));
      expect(suiteMissing(input, r.best)).toEqual([]);
      expect(suiteMissing(input, r.greedy.map((g) => g.test))).toEqual([]);
      // Classic bound for greedy set cover: at most 1 + 1/2 + … + 1/d times the best.
      const d = Math.max(...input.tests.map((t) => t.covers.length));
      const h = Array.from({ length: d }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b, 0);
      expect(r.greedyMinutes).toBeLessThanOrEqual(r.bestMinutes * h + 1e-9);
      if (r.greedyMinutes > r.bestMinutes) worse++;
      for (const e of r.essential) expect(r.best).toContain(e.test);
    }
    expect(worse).toBeGreaterThan(5);
  });

  it('clear mistakes', () => {
    const err = (t: string) => parseSuite(t).error;
    expect(err('T1 5: a')).toBe('Type 2 to 12 tests, one on each line.');
    expect(err('T1 5: a\nT2 b')).toBe('"T2 b" should be a name, the minutes, a colon and what it covers, such as T1 5: login search.');
    expect(err('1T 5: a\nT2 1: b')).toBe('"1T" is not a test name. Use up to 8 letters and digits, starting with a letter.');
    expect(err('T1 5: a\nt1 1: b')).toBe('t1 is there twice. Give every test its own name.');
    expect(err('T1 0: a\nT2 1: b')).toBe('T1 must take a whole number of minutes from 1 to 999.');
    expect(err('T1 5: a+\nT2 1: b')).toBe('"a+" is not a requirement. Use up to 8 letters and digits.');
    expect(err('T1 5:\nT2 1: b')).toBe('T1 covers nothing. Type at least one requirement after the colon.');
    expect(err(`T1 5: ${Array.from({ length: 17 }, (_, i) => `r${i}`).join(' ')}\nT2 1: r0`)).toBe('Use at most 16 different requirements.');
  });
});
