import { describe, expect, it } from 'vitest';
import { assignments, compareFormulas, evaluate, parseFormula, relatedConditionals, showFormula, subformulas, logicTable } from '../src/proplogic';

const f = (s: string) => parseFormula(s).formula!;
const table = (s: string) => {
  const p = parseFormula(s);
  return logicTable(p.formula!, p.variables!);
};
const TF = (xs: boolean[]) => xs.map((x) => (x ? 'T' : 'F')).join('');

describe('propositional logic', () => {
  it('reads every way of writing the connectives, with the usual precedence', () => {
    expect(showFormula(f('p -> q'))).toBe('p → q');
    expect(showFormula(f('~p | q & r'))).toBe('¬p ∨ q ∧ r');
    expect(showFormula(f('(p | q) & r'))).toBe('(p ∨ q) ∧ r');
    expect(showFormula(f('p implies q iff not q implies not p'))).toBe('p → q ↔ ¬q → ¬p');
    expect(showFormula(f('p → q → r'))).toBe('p → q → r');
    expect(showFormula(f('(p → q) → r'))).toBe('(p → q) → r');
    expect(showFormula(f('¬(p ∧ q) ↔ ¬p ∨ ¬q'))).toBe('¬(p ∧ q) ↔ ¬p ∨ ¬q');
    expect(showFormula(f('P AND Q OR R'))).toBe('p ∧ q ∨ r');
    expect(showFormula(f('p xor q | r'))).toBe('(p ⊕ q) ∨ r');
    expect(showFormula(f('p & T | F'))).toBe('p ∧ T ∨ F');
    expect(showFormula(f('!!p'))).toBe('¬¬p');
    expect(parseFormula('q & p & q').variables).toEqual(['p', 'q']);
  });
  it('truth tables in textbook order with a column for every step', () => {
    const t = table('(p -> q) & p -> q'); // modus ponens
    expect(t.variables).toEqual(['p', 'q']);
    expect(t.columns).toEqual(['p → q', '(p → q) ∧ p', '(p → q) ∧ p → q']);
    expect(t.rows.map((r) => TF(r))).toEqual(['TTTTT', 'TFFFT', 'FTTFT', 'FFTFT']);
    expect(t.kind).toBe('tautology');
    expect(t.summary).toBe('Tautology: true in all 4 rows.');
    expect(TF(table('p -> q').result)).toBe('TFTT');
    expect(TF(table('p <-> q').result)).toBe('TFFT');
    expect(TF(table('p xor q').result)).toBe('FTTF');
    expect(table('p & ~p').summary).toBe('Contradiction: false in all 2 rows.');
    expect(table('p | q -> r').summary).toBe('Contingency: true in 5 of 8 rows and false in 3.');
    expect(table('p').columns).toEqual(['p']);
    expect(assignments(['p', 'q', 'r'])[1]).toEqual({ p: true, q: true, r: false });
  });
  it('repeated parts get one column', () => {
    expect(subformulas(f('(p & q) | ~(p & q)')).map(showFormula)).toEqual(['p ∧ q', '¬(p ∧ q)', 'p ∧ q ∨ ¬(p ∧ q)']);
  });
  it('logical equivalence with a counterexample', () => {
    expect(compareFormulas(f('~(p & q)'), f('~p | ~q')).summary).toBe('Logically equivalent: the same value in all 4 rows.');
    expect(compareFormulas(f('p -> q'), f('~q -> ~p')).equivalent).toBe(true);
    const c = compareFormulas(f('p -> q'), f('q -> p'));
    expect(c.equivalent).toBe(false);
    expect(c.summary).toBe('Not equivalent: they differ when p = T, q = F (the first is F, the second is T).');
    expect(compareFormulas(f('p | ~p'), f('q -> q')).variables).toEqual(['p', 'q']);
  });
  it('converse, inverse and contrapositive of an implication', () => {
    expect(relatedConditionals(f('p -> q'))).toEqual({ converse: 'q → p', inverse: '¬p → ¬q', contrapositive: '¬q → ¬p' });
    expect(relatedConditionals(f('~p -> q & r'))).toEqual({ converse: 'q ∧ r → ¬p', inverse: 'p → ¬(q ∧ r)', contrapositive: '¬(q ∧ r) → p' });
    expect(relatedConditionals(f('p & q'))).toBeNull();
  });
  it('explains mistakes', () => {
    expect(parseFormula('').error).toBe('Type a formula, like (p -> q) & p -> q.');
    expect(parseFormula('p q').error).toBe('Two statements are next to each other with no connective between them.');
    expect(parseFormula('p &').error).toBe('The formula ends too early: something is missing after the last symbol.');
    expect(parseFormula('(p & q').error).toBe('A bracket is opened but never closed.');
    expect(parseFormula('p & q)').error).toBe('There is a closing bracket without an opening one.');
    expect(parseFormula('p & | q').error).toBe('Two connectives are next to each other, or one has nothing on one side.');
    expect(parseFormula('p then q').error).toContain('"then" is not a word this lab knows');
    expect(parseFormula('p # q').error).toContain('"#" is not a symbol this lab knows');
    expect(parseFormula('a & b & c & d & e & g').error).toBe('This formula has 6 different letters. Use at most 5, so the table stays readable.');
  });
  it('random formulas: printing and re-reading gives the same truth table, and known laws hold', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const vars = ['p', 'q', 'r'];
    const make = (depth: number): string => {
      if (depth === 0 || rnd() < 0.25) return vars[Math.floor(rnd() * 3)]!;
      const k = Math.floor(rnd() * 6);
      if (k === 0) return `~${make(depth - 1)}`;
      return `(${make(depth - 1)} ${['&', '|', '->', '<->', 'xor'][k - 1]} ${make(depth - 1)})`;
    };
    for (let t = 0; t < 400; t++) {
      const text = make(3);
      const a = f(text);
      const again = parseFormula(showFormula(a));
      expect(again.error, `${text} printed as ${showFormula(a)}`).toBeUndefined();
      for (const env of assignments(vars)) expect(evaluate(again.formula!, env), `${text} => ${showFormula(a)}`).toBe(evaluate(a, env));
      // De Morgan and the contrapositive, applied to random parts.
      const b = make(2);
      expect(compareFormulas(f(`~(${text} & ${b})`), f(`~${'(' + text + ')'} | ~(${b})`)).equivalent).toBe(true);
      expect(compareFormulas(f(`(${text}) -> (${b})`), f(`~(${b}) -> ~(${text})`)).equivalent).toBe(true);
    }
  });
});
