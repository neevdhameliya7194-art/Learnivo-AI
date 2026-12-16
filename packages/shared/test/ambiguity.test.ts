import { describe, expect, it } from 'vitest';
import { parseAmbiguity, solveAmbiguity, treeYield } from '../src/ambiguity';
import type { Grammar } from '../src/grammar';

const run = (g: string, s: string) => {
  const p = parseAmbiguity(g, s);
  if (!p.values) throw new Error(p.error);
  return solveAmbiguity(p.values);
};
const EXPR = 'E -> E + E | E * E | id';

// Independent count: every complete leftmost derivation, found by searching sentential forms.
function leftmostCount(g: Grammar, w: string[]): number {
  const isNt = (x: string) => g.nonterminals.includes(x);
  let total = 0;
  const go = (form: string[]) => {
    if (form.length > w.length) return; // no ε-productions: forms never shrink
    const k = form.findIndex(isNt);
    for (let i = 0; i < (k < 0 ? form.length : k); i++) if (form[i] !== w[i]) return;
    if (k < 0) {
      if (form.length === w.length) total++;
      return;
    }
    for (const p of g.productions) if (p.lhs === form[k]) go([...form.slice(0, k), ...p.rhs, ...form.slice(k + 1)]);
  };
  go([g.start]);
  return total;
}

describe('Derivations and ambiguity', () => {
  it('id + id * id has two parse trees under E → E + E | E * E | id', () => {
    const r = run(EXPR, 'id + id * id');
    expect(r.count).toBe(2);
    expect(r.answer).toBe('Ambiguous: id + id * id has 2 parse trees, so the grammar is ambiguous.');
    expect(r.leftmost[0]!.map((f) => f.join(' '))).toEqual(['E', 'E + E', 'id + E', 'id + E * E', 'id + id * E', 'id + id * id']);
    expect(r.leftmost[1]!.map((f) => f.join(' '))).toEqual(['E', 'E * E', 'E + E * E', 'id + E * E', 'id + id * E', 'id + id * id']);
    expect(r.rightmost[0]!.map((f) => f.join(' '))).toEqual(['E', 'E + E', 'E + E * E', 'E + E * id', 'E + id * id', 'id + id * id']);
    for (const t of r.trees) expect(treeYield(t)).toEqual(['id', '+', 'id', '*', 'id']);
  });

  it('Catalan numbers of trees for a chain of operators, and one tree with precedence levels', () => {
    expect(run(EXPR, 'id+id+id+id').count).toBe(5);
    expect(run(EXPR, 'id * id + id * id + id').count).toBe(14);
    const r = run('E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id', 'id + id * id');
    expect(r.count).toBe(1);
    expect(r.answer).toBe('id + id * id has exactly one parse tree, so one leftmost and one rightmost derivation. (Other strings may still have more.)');
    expect(r.leftmost[0]!.length).toBe(9);
  });

  it('strings outside the language, and the dangling else', () => {
    expect(run('S -> a S b | a b', 'a a b').answer).toBe('a a b cannot be derived from S: it is not in the language of this grammar.');
    expect(run('S -> a S b | a b', 'aaabbb').count).toBe(1);
    const r = run('S -> i E t S | i E t S e S | a\nE -> b', 'i b t i b t a e a');
    expect(r.count).toBe(2);
  });

  it('agrees with counting leftmost derivations by search on random strings', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const grammars = [EXPR, 'S -> S S | a | b', 'S -> a S | S a | a', 'S -> a B | b A\nA -> a | a S | b A A\nB -> b | b S | a B B'];
    let ambiguous = 0;
    for (const text of grammars) {
      const base = parseAmbiguity(text, text.includes('id') ? 'id' : 'a').values!.grammar;
      for (let t = 0; t < 40; t++) {
        const len = 1 + Math.floor(rnd() * 7);
        const w = Array.from({ length: len }, () => base.terminals[Math.floor(rnd() * base.terminals.length)]!);
        const r = solveAmbiguity({ grammar: base, symbols: w });
        expect(r.count).toBe(leftmostCount(base, w));
        expect(r.trees.length).toBe(Math.min(2, r.count));
        for (const tr of r.trees) expect(treeYield(tr)).toEqual(w);
        if (r.count > 1) {
          ambiguous++;
          expect(JSON.stringify(r.trees[0])).not.toBe(JSON.stringify(r.trees[1]));
        }
      }
    }
    expect(ambiguous).toBeGreaterThan(5);
  });

  it('clear mistakes', () => {
    expect(parseAmbiguity('', 'a').error).toBe('Type a grammar, one production per line, for example E -> T + E | T.');
    expect(parseAmbiguity('S -> a S | ε', 'a').error).toBe('S → ε is an ε-production. This lab needs a grammar without them; remove them first.');
    expect(parseAmbiguity('A -> B | a\nB -> A | b', 'a').error).toBe('A can derive itself through unit productions (such as A → … → A), so a string would have infinitely many parse trees. Remove the cycle.');
    expect(parseAmbiguity(EXPR, ' ').error).toBe('Type a string to derive, such as id + id * id.');
    expect(parseAmbiguity(EXPR, 'id - id').error).toBe('"-" is not a terminal of this grammar. Its terminals are: + * id.');
    expect(parseAmbiguity(EXPR, Array.from({ length: 13 }, () => 'id').join(' ')).error).toBe('Use at most 12 input symbols.');
  });
});
