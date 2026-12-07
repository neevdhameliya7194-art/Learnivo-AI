import { describe, expect, it } from 'vitest';
import { analyseGrammar, formatGrammar, GRAMMAR_EXAMPLES, inputSymbols, leftFactor, parseGrammar, predictiveParse, removeLeftRecursion, showProduction, type Grammar } from '../src/grammar';

const G = (text: string): Grammar => {
  const r = parseGrammar(text);
  if (!r.grammar) throw new Error(r.error);
  return r.grammar;
};
const LL1 = GRAMMAR_EXAMPLES[0].text;

describe('parseGrammar', () => {
  it('reads productions with spaces, and textbook style without spaces', () => {
    const g = G(LL1);
    expect(g.start).toBe('E');
    expect(g.nonterminals).toEqual(['E', "E'", 'T', "T'", 'F']);
    expect(g.terminals).toEqual(['+', '*', '(', ')', 'id']);
    expect(g.productions.map(showProduction)).toEqual(["E → T E'", "E' → + T E'", "E' → ε", "T → F T'", "T' → * F T'", "T' → ε", 'F → ( E )', 'F → id']);
    // The same grammar typed tightly.
    const tight = G("E->TE'\nE'->+TE'|eps\nT->FT'\nT'->*FT'|#\nF->(E)|id");
    expect(tight.productions.map(showProduction)).toEqual(g.productions.map(showProduction));
    expect(G('S → aSb | ε').productions.map(showProduction)).toEqual(['S → a S b', 'S → ε']);
  });
  it('continuation lines, ::= arrows, angle-bracket names and duplicates', () => {
    const g = G('<stmt> ::= if <cond> then <stmt>\n  | other\n<cond> ::= x\n<cond> ::= x');
    expect(g.nonterminals).toEqual(['<stmt>', '<cond>']);
    expect(g.terminals).toEqual(['if', 'then', 'other', 'x']);
    expect(g.productions).toHaveLength(3);
    // Spaced style with one tight alternative: brackets still come apart, words stay whole.
    const mixed = G("E -> T E'\nE' -> + T E' | eps\nT -> (E) | id | while");
    expect(mixed.terminals).toEqual(['+', '(', ')', 'id', 'while']);
    expect(G('S -> x := S | y').terminals).toEqual(['x', ':=', 'y']);
  });
  it('explains what is wrong', () => {
    expect(parseGrammar('').error).toMatch(/Type a grammar/);
    expect(parseGrammar('E + T').error).toBe('Line 1 has no arrow. Write a production as A -> B c | d.');
    expect(parseGrammar('E T -> a').error).toMatch(/left side must be one nonterminal/);
    expect(parseGrammar('E -> T + E | T').error).toBe('Line 1: T looks like a nonterminal but has no production. Add one, or use a lower-case letter for a terminal.');
    expect(parseGrammar('E -> a |').error).toMatch(/an alternative is empty/);
    expect(parseGrammar('E -> a $').error).toMatch(/\$ is kept for the end of the input/);
    expect(parseGrammar('| a').error).toMatch(/starts with \|/);
  });
});

describe('FIRST and FOLLOW', () => {
  it('the textbook expression grammar', () => {
    const a = analyseGrammar(G(LL1));
    expect(a.first).toEqual({ E: ['(', 'id'], "E'": ['+', 'ε'], T: ['(', 'id'], "T'": ['*', 'ε'], F: ['(', 'id'] });
    expect(a.follow).toEqual({ E: [')', '$'], "E'": [')', '$'], T: ['+', ')', '$'], "T'": ['+', ')', '$'], F: ['+', '*', ')', '$'] });
    expect(a.nullable).toEqual(["E'", "T'"]);
    expect(a.ll1).toBe(true);
    expect(a.leftRecursive).toEqual([]);
  });
  it('nullable chains (Dragon book: S → ABCDE)', () => {
    const a = analyseGrammar(G('S -> A B C D E\nA -> a | ε\nB -> b | ε\nC -> c\nD -> d | ε\nE -> e | ε'));
    expect(a.first.S).toEqual(['a', 'b', 'c']);
    expect(a.follow).toEqual({ S: ['$'], A: ['b', 'c'], B: ['c'], C: ['d', 'e', '$'], D: ['e', '$'], E: ['$'] });
  });
  it('another standard exercise', () => {
    // S → ACB | CbB | Ba ; A → da | BC ; B → g | ε ; C → h | ε
    const a = analyseGrammar(G('S -> A C B | C b B | B a\nA -> d a | B C\nB -> g | ε\nC -> h | ε'));
    expect(a.first).toEqual({ S: ['b', 'a', 'd', 'g', 'h', 'ε'], A: ['d', 'g', 'h', 'ε'], B: ['g', 'ε'], C: ['h', 'ε'] });
    expect(a.follow).toEqual({ S: ['$'], A: ['g', 'h', '$'], B: ['a', 'g', 'h', '$'], C: ['b', 'g', 'h', '$'] });
  });
});

describe('LL(1) table', () => {
  it('fills the table for the expression grammar', () => {
    const g = G(LL1);
    const a = analyseGrammar(g);
    const cell = (nt: string, t: string) => (a.table[nt]![t] ?? []).map((i) => showProduction(g.productions[i]!));
    expect(cell('E', 'id')).toEqual(["E → T E'"]);
    expect(cell('E', '(')).toEqual(["E → T E'"]);
    expect(cell("E'", '+')).toEqual(["E' → + T E'"]);
    expect(cell("E'", ')')).toEqual(["E' → ε"]);
    expect(cell("E'", '$')).toEqual(["E' → ε"]);
    expect(cell("T'", '+')).toEqual(["T' → ε"]);
    expect(cell("T'", '*')).toEqual(["T' → * F T'"]);
    expect(cell('F', 'id')).toEqual(['F → id']);
    expect(cell('E', '+')).toEqual([]);
    expect(a.conflicts).toEqual([]);
  });
  it('a left-recursive grammar has FIRST/FIRST conflicts', () => {
    const a = analyseGrammar(G(GRAMMAR_EXAMPLES[1].text));
    expect(a.ll1).toBe(false);
    expect(a.leftRecursive).toEqual(['E', 'T']);
    expect(a.conflicts.map((c) => [c.nonterminal, c.terminal, c.kind])).toEqual([
      ['E', '(', 'FIRST/FIRST'],
      ['E', 'id', 'FIRST/FIRST'],
      ['T', '(', 'FIRST/FIRST'],
      ['T', 'id', 'FIRST/FIRST'],
    ]);
    expect(a.conflicts[0]!.message).toBe('On (, both E → E + T and E → T can start, so one symbol of lookahead cannot choose between them.');
  });
  it('the dangling else stays ambiguous after left factoring (FIRST/FOLLOW)', () => {
    const g = G(GRAMMAR_EXAMPLES[2].text);
    expect(analyseGrammar(g).needsFactoring).toEqual(['S']);
    const f = leftFactor(g).grammar!;
    expect(formatGrammar(f)).toBe("S -> i E t S S' | a\nS' -> ε | e S\nE -> b");
    const a = analyseGrammar(f);
    expect(a.needsFactoring).toEqual([]);
    expect(a.conflicts.map((c) => [c.nonterminal, c.terminal, c.kind])).toEqual([["S'", 'e', 'FIRST/FOLLOW']]);
    expect(a.conflicts[0]!.message).toMatch(/the other can vanish while e is in FOLLOW\(S'\)/);
  });
});

describe('transformations', () => {
  it('removes immediate left recursion: the textbook result', () => {
    const out = removeLeftRecursion(G(GRAMMAR_EXAMPLES[1].text)).grammar!;
    expect(formatGrammar(out)).toBe("E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id");
    expect(analyseGrammar(out).ll1).toBe(true);
  });
  it('removes indirect left recursion (S → Aa | b, A → Ac | Sd | ε)', () => {
    const out = removeLeftRecursion(G('S -> A a | b\nA -> A c | S d | ε')).grammar!;
    expect(formatGrammar(out)).toBe("S -> A a | b\nA -> b d A' | A'\nA' -> c A' | a d A' | ε");
    expect(analyseGrammar(out).leftRecursive).toEqual([]);
  });
  it('leaves other grammars alone and refuses a nonterminal with no way out', () => {
    const g = G(LL1);
    expect(removeLeftRecursion(g).grammar).toBe(g);
    expect(removeLeftRecursion(G('A -> A a')).error).toMatch(/Every production of A starts with A/);
  });
  it('avoids names already in use', () => {
    const out = removeLeftRecursion(G("A -> A a | A' b\nA' -> c")).grammar!;
    expect(out.nonterminals).toEqual(['A', "A''", "A'"]);
  });
  it('left factoring takes the longest common prefix, repeatedly', () => {
    const out = leftFactor(G('A -> a b c | a b d | a e | f')).grammar!;
    expect(formatGrammar(out)).toBe("A -> a A' | f\nA' -> b A'' | e\nA'' -> c | d");
    expect(analyseGrammar(out).ll1).toBe(true);
  });
});

describe('predictive parse', () => {
  const g = G(LL1);
  const a = analyseGrammar(g);
  it('accepts id + id * id with the stack at every step', () => {
    const r = predictiveParse(g, a, inputSymbols(g, 'id + id * id').symbols!);
    expect(r.accepted).toBe(true);
    expect(r.rows[0]).toEqual({ stack: '$ E', input: 'id + id * id $', action: "E → T E'" });
    expect(r.rows[1]).toEqual({ stack: "$ E' T", input: 'id + id * id $', action: "T → F T'" });
    expect(r.rows[3]).toEqual({ stack: "$ E' T' id", input: 'id + id * id $', action: 'Match id' });
    expect(r.rows[4]).toEqual({ stack: "$ E' T'", input: '+ id * id $', action: "T' → ε" });
    expect(r.rows[r.rows.length - 1]).toEqual({ stack: '$', input: '$', action: 'Accept' });
  });
  it('reads input typed without spaces', () => {
    expect(inputSymbols(g, 'id+id*(id)').symbols).toEqual(['id', '+', 'id', '*', '(', 'id', ')']);
    expect(inputSymbols(g, 'id + x').error).toBe('"x" is not a terminal of this grammar. Its terminals are: + * ( ) id.');
    expect(predictiveParse(g, a, inputSymbols(g, 'id+id*(id)').symbols!).accepted).toBe(true);
  });
  it('rejects with the reason', () => {
    expect(predictiveParse(g, a, ['id', '+']).message).toBe('Rejected: the table has no entry for T when the next symbol is the end of the input ($).');
    expect(predictiveParse(g, a, ['(', 'id']).message).toBe('Rejected: expected ) but the next input symbol is the end of the input.');
    expect(predictiveParse(g, a, ['id', 'id']).message).toBe("Rejected: the table has no entry for T' when the next symbol is id.");
    expect(predictiveParse(g, a, []).accepted).toBe(false);
  });
  it('aⁿbⁿ', () => {
    const s = G('S -> aSb | ε');
    const sa = analyseGrammar(s);
    expect(sa.ll1).toBe(true);
    expect(predictiveParse(s, sa, inputSymbols(s, 'aabb').symbols!).accepted).toBe(true);
    expect(predictiveParse(s, sa, []).accepted).toBe(true);
    expect(predictiveParse(s, sa, inputSymbols(s, 'aab').symbols!).accepted).toBe(false);
    expect(predictiveParse(s, sa, inputSymbols(s, 'abb').symbols!).message).toBe('Rejected: the stack is empty but the input still has b.');
  });
});
