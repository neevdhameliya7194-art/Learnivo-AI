import { describe, expect, it } from 'vitest';
import { parseArgument, solveArgument } from '../src/argcheck';
import { evaluate, logicTable, parseFormula } from '../src/proplogic';

const run = (...a: Parameters<typeof parseArgument>) => {
  const p = parseArgument(...a);
  if (!p.values) throw new Error(p.error);
  return solveArgument(p.values);
};

describe('Validity of arguments', () => {
  it('modus ponens and modus tollens are valid and named', () => {
    const mp = run('p -> q\np', 'q');
    expect(mp.valid).toBe(true);
    expect(mp.criticalCount).toBe(1);
    expect(mp.answer).toBe('Valid: the conclusion holds in the only critical row (modus ponens).');
    expect(mp.lines[1]).toBe('Truth table over p, q: 4 rows. Rows with all 2 premises true (critical rows): 1');
    const mt = run('~q\np -> q', '~p');
    expect(mt.form?.name).toBe('modus tollens');
    expect(mt.valid).toBe(true);
  });

  it('the two fallacies have counterexamples', () => {
    const ac = run('p -> q\nq', 'p');
    expect(ac.valid).toBe(false);
    expect(ac.form).toEqual({ name: 'affirming the consequent', fallacy: true, shape: 'P → Q, Q ⊢ P' });
    expect(ac.answer).toBe('Not valid: p = F, q = T makes every premise true and the conclusion false (affirming the consequent).');
    expect(ac.lines[2]).toBe('Row 3 (p = F, q = T) makes every premise true and the conclusion false: a counterexample');
    const da = run('p -> q\n~p', '~q');
    expect(da.form?.name).toBe('denying the antecedent');
    expect(da.counterexamples).toEqual([2]);
  });

  it('larger rules match whole sub-formulas', () => {
    expect(run('p -> q\nq -> r', 'p -> r').form?.name).toBe('hypothetical syllogism');
    expect(run('(p & r) | s\n~s', 'p & r').form?.name).toBe('disjunctive syllogism');
    expect(run('p | q\n~p | r', 'q | r').form?.name).toBe('resolution');
    const cd = run('p -> q\nr -> s\np | r', 'q | s');
    expect(cd.form?.name).toBe('constructive dilemma');
    expect(cd.valid).toBe(true);
    expect(run('p & q', 'q').form?.name).toBe('simplification');
    expect(run('p\nq', 'p & q').form?.name).toBe('conjunction');
    expect(run('p', 'p | (q -> r)').answer).toBe('Valid: the conclusion holds in all 4 critical rows (addition).');
    // A valid argument with no textbook name.
    const plain = run('p -> q\nq -> r\np', 'r');
    expect(plain.valid).toBe(true);
    expect(plain.form).toBeNull();
    // Same metavariable must stand for the same formula.
    expect(run('p -> q\nr', 'q').form).toBeNull();
  });

  it('inconsistent premises are valid but vacuous', () => {
    const r = run('p\n~p', 'q');
    expect(r.criticalCount).toBe(0);
    expect(r.valid).toBe(true);
    expect(r.answer).toBe('Valid, but only because the premises can never all be true.');
  });

  it('random arguments agree with the tautology test of (premises) → conclusion', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const atoms = ['p', 'q', 'r', '~p', '~q', '~r'];
    const ops = ['&', '|', '->', '<->'];
    const f = (d: number): string => (d === 0 || rnd() < 0.3 ? atoms[Math.floor(rnd() * atoms.length)]! : `(${f(d - 1)} ${ops[Math.floor(rnd() * ops.length)]} ${f(d - 1)})`);
    for (let t = 0; t < 300; t++) {
      const ps = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => f(2));
      const c = f(2);
      const r = run(ps.join('\n'), c);
      const whole = parseFormula(`(${ps.map((x) => `(${x})`).join(' & ')}) -> (${c})`);
      expect(r.valid).toBe(logicTable(whole.formula!, whole.variables!).kind === 'tautology');
      for (const i of r.counterexamples) {
        const env = Object.fromEntries(r.input.variables.map((x, k) => [x, r.rows[i]!.values[k]!]));
        expect(evaluate(r.input.conclusion, env)).toBe(false);
        expect(r.input.premises.every((p) => evaluate(p, env))).toBe(true);
      }
      // Every named rule of inference is valid (a fallacy's shape can still be valid for special formulas, e.g. P = Q).
      if (r.form && !r.form.fallacy) expect(r.valid).toBe(true);
    }
  });

  it('clear mistakes', () => {
    expect(parseArgument('', 'q').error).toBe('Type the premises, one per line, such as p -> q.');
    expect(parseArgument('p\nq\nr\ns\nt\nu', 'q').error).toBe('Use at most 5 premises.');
    expect(parseArgument('p -> $', 'q').error).toBe('Premise 1: "$" is not a symbol this lab knows. Use ~ for not, & for and, | for or, -> for implies and <-> for if and only if.');
    expect(parseArgument('p', '').error).toBe('Conclusion: Type a formula, like (p -> q) & p -> q.');
    expect(parseArgument('p & q & r', 's | t | u').error).toBe('Use at most 5 different statement letters.');
    expect(parseArgument('p -> q\np', '∴ q').values?.conclusion).toEqual({ kind: 'var', name: 'q' });
  });
});
