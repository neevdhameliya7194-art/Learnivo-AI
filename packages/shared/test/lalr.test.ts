import { describe, expect, it } from 'vitest';
import { parseLalr, showLr1Item, showLrCell, solveLalr } from '../src/lalr';

const run = (text: string) => {
  const p = parseLalr(text);
  if (!p.values) throw new Error(p.error);
  return solveLalr(p.values);
};

describe('CLR(1) and LALR(1) parsing tables', () => {
  it('S → CC: the Dragon book collection of 10 LR(1) sets merges into 7', () => {
    const r = run('S -> C C\nC -> c C | d');
    expect(r.lr1.length).toBe(10);
    expect(r.lalr.map((x) => x.label)).toEqual(['0', '1', '2', '3/6', '4/7', '5', '8/9']);
    expect(r.lr1[0]!.items.map((it) => showLr1Item(r.productions, it))).toEqual(["S' → • S, $", 'S → • C C, $', 'C → • c C, c/d', 'C → • d, c/d']);
    expect(r.lalr[4]!.items.map((it) => showLr1Item(r.productions, it))).toEqual(['C → d •, c/d/$']);
    expect(showLrCell(r.lalrAction[0]!['c'], (s) => r.lalr[s]!.label)).toBe('s3/6');
    expect(showLrCell(r.lalrAction[4]!['$'], String)).toBe('r3');
    expect(r.lalrGoto[3]!['C']).toBe(6);
    expect(r.answer).toBe('10 LR(1) item sets; 3 groups share a core, so LALR(1) has 7 states. No conflicts: the grammar is CLR(1) and LALR(1), and SLR(1).');
  });

  it('L = R is LALR(1) but not SLR(1)', () => {
    const r = run('S -> L = R | R\nL -> * R | id\nR -> L');
    expect(r.slrConflicts).toBe(1);
    expect(r.clrConflicts.length + r.lalrConflicts.length).toBe(0);
    expect(r.lalr.length).toBe(r.slrStates);
    expect(r.answer).toContain('No conflicts: the grammar is CLR(1) and LALR(1), and not SLR(1).');
  });

  it('a grammar that is CLR(1) but not LALR(1): merging adds a reduce/reduce conflict', () => {
    const r = run('S -> a A d | b B d | a B e | b A e\nA -> c\nB -> c');
    expect(r.clrConflicts).toEqual([]);
    expect(r.lalrConflicts.map((c) => c.kind)).toEqual(['reduce/reduce', 'reduce/reduce']);
    expect(r.lalrConflicts[0]!.message).toMatch(/^State \d+\/\d+ on d: reduce by A → c or by B → c\.$/);
    expect(r.answer).toBe('14 LR(1) item sets; 1 group shares a core, so LALR(1) has 13 states. CLR(1) but not LALR(1): merging adds 2 reduce/reduce conflicts.');
  });

  it('an ambiguous grammar is not LR(1), and LALR never has more states than LR(1) or differs from SLR in state count', () => {
    const r = run('E -> E + E | id');
    expect(r.clrConflicts[0]!.kind).toBe('shift/reduce');
    expect(r.answer).toContain('Not LR(1)');
    for (const g of ['E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id', 'S -> aSb | ε', 'S -> A a | b A c | d c | b d a\nA -> d', 'S -> i E t S | i E t S e S | a\nE -> b']) {
      const x = run(g);
      expect(x.lalr.length).toBe(x.slrStates);
      expect(x.lalr.length).toBeLessThanOrEqual(x.lr1.length);
      // A merged state's lookaheads are the union of its members'.
      for (const st of x.lalr) for (const it of st.items) {
        const union = new Set(st.members.flatMap((m) => x.lr1[m]!.items.filter((i) => i.p === it.p && i.dot === it.dot).flatMap((i) => i.las)));
        expect(new Set(it.las)).toEqual(union);
      }
      // LALR conflicts are only ever reduce/reduce beyond CLR's.
      if (x.clrConflicts.length === 0) for (const c of x.lalrConflicts) expect(c.kind).toBe('reduce/reduce');
    }
    // S → Aa | bAc | dc | bda, A → d is LALR(1) but not SLR(1).
    const y = run('S -> A a | b A c | d c | b d a\nA -> d');
    expect([y.slrConflicts > 0, y.lalrConflicts.length]).toEqual([true, 0]);
  });

  it('ε-productions take lookaheads through nullable symbols', () => {
    const r = run('S -> A B\nA -> a | ε\nB -> b');
    expect(r.lr1[0]!.items.map((it) => showLr1Item(r.productions, it))).toContain('A → •, b');
    expect(r.clrConflicts).toEqual([]);
  });

  it('clear mistakes come from the grammar reader', () => {
    expect(parseLalr('').error).toBe('Type a grammar, one production per line, for example E -> T + E | T.');
    expect(parseLalr('S = a').error).toBe('Line 1 has no arrow. Write a production as A -> B c | d.');
    expect(parseLalr('S -> A b').error).toBe('Line 1: A looks like a nonterminal but has no production. Add one, or use a lower-case letter for a terminal.');
  });
});
