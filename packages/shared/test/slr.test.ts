import { describe, expect, it } from 'vitest';
import { parseSlr, showItem, showSlrAction, solveSlr } from '../src/slr';

const EXPR = 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id';
const solve = (g: string, input = '') => solveSlr(parseSlr(g, input).values!);
const cell = (r: ReturnType<typeof solve>, s: number, t: string) => (r.action[s]![t] ?? []).map(showSlrAction).join('/');

/** An independent recursive-descent recogniser for the expression grammar (left recursion as loops). */
function exprOk(tokens: string[]): boolean {
  let i = 0;
  const factor = (): boolean => {
    if (tokens[i] === 'id') return (i++, true);
    if (tokens[i] === '(') {
      i++;
      if (!expr()) return false;
      if (tokens[i] !== ')') return false;
      i++;
      return true;
    }
    return false;
  };
  const term = (): boolean => {
    if (!factor()) return false;
    while (tokens[i] === '*') {
      i++;
      if (!factor()) return false;
    }
    return true;
  };
  const expr = (): boolean => {
    if (!term()) return false;
    while (tokens[i] === '+') {
      i++;
      if (!term()) return false;
    }
    return true;
  };
  return expr() && i === tokens.length;
}

describe('SLR(1) parsing', () => {
  it('the expression grammar: 12 item sets, the textbook table and a parse of id + id * id', () => {
    const r = solve(EXPR, 'id + id * id');
    expect(r.answer).toBe('12 LR(0) item sets; the grammar is SLR(1). Input accepted.');
    expect(r.states[0]!.items.map((i) => showItem(r.productions, i))).toEqual(["E' → • E", 'E → • E + T', 'E → • T', 'T → • T * F', 'T → • F', 'F → • ( E )', 'F → • id']);
    expect(r.states[5]!.items.map((i) => showItem(r.productions, i))).toEqual(['F → id •']);
    expect(cell(r, 0, 'id')).toBe('s5');
    expect(cell(r, 1, '$')).toBe('acc');
    expect(cell(r, 2, '+')).toBe('r2');
    expect(cell(r, 2, '*')).toBe('s7');
    expect(cell(r, 9, '*')).toBe('s7');
    expect(cell(r, 9, ')')).toBe('r1');
    expect(r.goto[0]).toEqual({ E: 1, T: 2, F: 3 });
    expect(r.parse!.rows.map((x) => `${x.stack} | ${x.action}`)).toEqual([
      '0 | Shift id, go to 5',
      '0 id 5 | Reduce by 6: F → id, goto(0, F) = 3',
      '0 F 3 | Reduce by 4: T → F, goto(0, T) = 2',
      '0 T 2 | Reduce by 2: E → T, goto(0, E) = 1',
      '0 E 1 | Shift +, go to 6',
      '0 E 1 + 6 | Shift id, go to 5',
      '0 E 1 + 6 id 5 | Reduce by 6: F → id, goto(6, F) = 3',
      '0 E 1 + 6 F 3 | Reduce by 4: T → F, goto(6, T) = 9',
      '0 E 1 + 6 T 9 | Shift *, go to 7',
      '0 E 1 + 6 T 9 * 7 | Shift id, go to 5',
      '0 E 1 + 6 T 9 * 7 id 5 | Reduce by 6: F → id, goto(7, F) = 10',
      '0 E 1 + 6 T 9 * 7 F 10 | Reduce by 3: T → T * F, goto(6, T) = 9',
      '0 E 1 + 6 T 9 | Reduce by 1: E → E + T, goto(0, E) = 1',
      '0 E 1 | Accept',
    ]);
    expect(r.parse!.message).toBe('Accepted in 13 moves.');
  });

  it('S → CC, C → cC | d: seven item sets', () => {
    const r = solve('S -> CC\nC -> cC | d', 'cdcd');
    expect(r.states.length).toBe(7);
    expect(r.states.map((s) => (s.from ? `${s.from.state}${s.from.symbol}` : '-'))).toEqual(['-', '0S', '0C', '0c', '0d', '2C', '3C']);
    expect(cell(r, 4, 'c')).toBe('r3');
    expect(cell(r, 5, 'c')).toBe('');
    expect(r.parse!.accepted).toBe(true);
    expect(solve('S -> CC\nC -> cC | d', 'cdc').parse!.message).toBe('Rejected: state 3 has no action on $ (the end of the input). It expects c or d.');
  });

  it('conflicts: L = R is not SLR(1), and the dangling else', () => {
    const r = solve('S -> L = R | R\nL -> * R | id\nR -> L', 'id = id');
    expect(r.slr).toBe(false);
    expect(r.conflicts.map((c) => c.message)).toEqual(['State 2 on =: shift, or reduce by R → L because = is in FOLLOW(R).']);
    expect(r.parse!.rows[2]!.action).toBe('Shift =, go to 6 (conflict: shift chosen)');
    expect(r.answer).toBe('10 LR(0) item sets; not SLR(1): 1 conflict. Input accepted.');
    const ifElse = solve('S -> i E t S | i E t S e S | a\nE -> b');
    expect(ifElse.conflicts.map((c) => `${c.kind} ${c.state} ${c.symbol}`)).toEqual(['shift/reduce 7 e']);
    const rr = solve('S -> A a | B a\nA -> c\nB -> c');
    expect(rr.conflicts.map((c) => c.message)).toEqual(['State 4 on a: reduce by A → c or by B → c.']);
  });

  it('ε-productions: aⁿbⁿ', () => {
    for (let n = 0; n <= 6; n++) expect(solve('S -> aSb | ε', 'a'.repeat(n) + 'b'.repeat(n) || ' ').slr).toBe(true);
    for (const w of ['aabb', 'ab', 'aaabbb']) expect(solve('S -> aSb | ε', w).parse!.accepted).toBe(true);
    for (const w of ['aab', 'abb', 'ba', 'abab']) expect(solve('S -> aSb | ε', w).parse!.accepted).toBe(false);
  });

  it('accepts exactly the expressions an independent recogniser accepts, on random token strings', () => {
    let seed = 17;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const tokens = ['id', '+', '*', '(', ')'];
    let accepted = 0;
    for (let trial = 0; trial < 400; trial++) {
      // Bias towards well-formed strings so both answers are common.
      const len = 1 + Math.floor(rnd() * 9);
      const w = Array.from({ length: len }, (_, i) => (i % 2 === 0 && rnd() < 0.8 ? 'id' : tokens[Math.floor(rnd() * tokens.length)]!));
      const r = solve(EXPR, w.join(' '));
      expect(r.parse!.accepted, w.join(' ')).toBe(exprOk(w));
      if (r.parse!.accepted) accepted++;
    }
    expect(accepted).toBeGreaterThan(40);
  });

  it('parsing and mistakes', () => {
    expect(parseSlr(EXPR, '').values!.input).toBeUndefined();
    expect(parseSlr('', 'id').error).toBe('Type a grammar, one production per line, for example E -> T + E | T.');
    expect(parseSlr('E -> E + T', '').error).toBe('Line 1: T looks like a nonterminal but has no production. Add one, or use a lower-case letter for a terminal.');
    expect(parseSlr(EXPR, 'id - id').error).toBe('"-" is not a terminal of this grammar. Its terminals are: + * ( ) id.');
    expect(solve("S -> S'\nS' -> a", 'a').augmentedStart).toBe("S''");
  });
});
