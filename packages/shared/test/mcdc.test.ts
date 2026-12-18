import { describe, expect, it } from 'vitest';
import { mcdcBits, parseMcdc, solveMcdc } from '../src/mcdc';

const run = (...a: Parameters<typeof parseMcdc>) => {
  const p = parseMcdc(...a);
  if (!p.values) throw new Error(p.error);
  return solveMcdc(p.values);
};

describe('MC/DC coverage', () => {
  it('a & b & c needs n + 1 = 4 tests: all true plus each one false', () => {
    const r = run('a & b & c', '');
    expect(r.minimal.map((x) => mcdcBits(x, 3))).toEqual(['011', '101', '110', '111']);
    expect(r.pairs.map((p) => p.map((x) => x.rows))).toEqual([[[3, 7]], [[5, 7]], [[6, 7]]]);
    expect(r.answer).toBe('a ∧ b ∧ c needs at least 4 tests for MC/DC, for example 011, 101, 110, 111 (order a, b, c).');
    expect(r.yours).toBe('Type some tests to measure their coverage.');
  });

  it('a & (b | c): textbook pairs and a student set', () => {
    const r = run('a & (b | c)', '110 010 100 101');
    expect(r.pairs[0]!.map((p) => p.rows)).toEqual([[1, 5], [2, 6], [3, 7]]);
    expect(r.pairs[1]!.map((p) => p.rows)).toEqual([[4, 6]]);
    expect(r.pairs[2]!.map((p) => p.rows)).toEqual([[4, 5]]);
    expect(r.minimal.length).toBe(4);
    expect(r.mcdc).toBe(true);
    expect(r.covered.map((c) => c.pair)).toEqual([[2, 6], [4, 6], [4, 5]]);
    expect(r.yours).toBe('Your 4 tests: decision coverage yes, condition coverage yes, MC/DC yes (independence shown for a, b, c).');
  });

  it('condition coverage is not MC/DC: 100 and 011 flip every condition but show nothing', () => {
    const r = run('a & (b | c)', '100 011');
    expect(r.condition).toBe(true);
    expect(r.decision).toBe(false);
    expect(r.mcdc).toBe(false);
    expect(r.yours).toBe('Your 2 tests: decision coverage no, condition coverage yes, MC/DC no (no condition shown to matter on its own).');
  });

  it('a redundant condition has no pair: a | a & b', () => {
    const r = run('a | a & b', 'TF FF');
    expect(r.noPair).toEqual(['b']);
    expect(r.minimal.map((x) => mcdcBits(x, 2))).toEqual(['00', '10']);
    expect(r.answer).toBe('a ∨ a ∧ b needs at least 2 tests for MC/DC, for example 00, 10 (order a, b). b never decides the outcome alone, so the decision can be simplified.');
    expect(r.mcdc).toBe(true);
    expect(r.yours).toBe('Your 2 tests: decision coverage yes, condition coverage no, MC/DC yes, for every condition that can decide it (independence shown for a).');
  });

  it('a tautology has nothing to cover', () => {
    const r = run('a | ~a', '1');
    expect(r.minimal).toEqual([]);
    expect(r.answer).toBe('a ∨ ¬a never changes its outcome, so no condition can be shown to matter: there is nothing for MC/DC to cover.');
  });

  it('the minimal set is no larger than any set a brute-force search finds, and covers every pair-able condition', () => {
    const exprs = ['a | b | c', 'a & b | c', '(a | b) & (c | d)', 'a xor b', 'a & ~b | c & d', '(a -> b) & c', 'a <-> b'];
    for (const e of exprs) {
      const r = run(e, '');
      const n = r.input.conditions.length;
      const total = 2 ** n;
      // Brute force over every subset by bitmask.
      let best = Infinity;
      for (let mask = 1; mask < 2 ** total; mask++) {
        const rows = Array.from({ length: total }, (_, i) => i).filter((i) => mask & (1 << i));
        if (rows.length >= best) continue;
        const ok = r.input.conditions.every((_, i) => {
          if (!r.pairs[i]!.length) return true;
          const bit = 1 << (n - 1 - i);
          return rows.some((x) => !(x & bit) && rows.includes(x | bit) && r.outcomes[x] !== r.outcomes[x | bit]);
        });
        if (ok) best = rows.length;
      }
      expect(r.minimal.length, e).toBe(best);
      // For and/or decisions with no repeated letter, n + 1 tests always suffice.
      if (!/xor|<->|->|~/.test(e)) expect(r.minimal.length, e).toBe(n + 1);
      const check = solveMcdc({ ...r.input, tests: r.minimal });
      expect(check.mcdc, e).toBe(true);
    }
  });

  it('clear mistakes', () => {
    expect(parseMcdc('', '').error).toBe('Type a decision, such as a & (b | c).');
    expect(parseMcdc('a & (b', '').error).toBeTruthy();
    expect(parseMcdc('T | F', '').error).toBe('The decision needs at least one condition letter, such as a.');
    expect(parseMcdc('a & b & c & d & e', '').error).toBe('Use at most 4 different conditions, so the truth table stays readable.');
    expect(parseMcdc('a & b', '1x').error).toBe('"1X" is not a test. Write each test as 2 digits, 1 for true and 0 for false, in the order a, b.');
    expect(parseMcdc('a & b', '101').error).toBe('"101" has 3 digits, but there are 2 conditions (a, b).');
    expect(parseMcdc('a', '11').error).toBe('"11" has 2 digits, but there is 1 condition (a).');
    expect(parseMcdc('a & b', Array(17).fill('11').join(' ')).error).toBe('Use at most 16 tests.');
  });
});
