import { describe, expect, it } from 'vitest';
import { cyk, type CnfGrammar } from '../src/cyk';
import { isChomskyNormalForm, parseToCnf, solveToCnf, TOCNF_LIMITS, type ToCnfResult, type ToCnfRule } from '../src/tocnf';

const SIPSER = 'S -> ASA | aB\nA -> B | S\nB -> b | ε';
const run = (text: string) => {
  const p = parseToCnf(text);
  if (!p.values) throw new Error(p.error);
  return solveToCnf(p.values);
};
const stage = (r: ToCnfResult, k: string) => r.stages.find((s) => s.key === k)!;

/**
 * Exact membership for any context-free grammar, ε-rules and unit cycles included: the least
 * fixed point of "A derives w[i..j)", grown until nothing changes. Independent of the conversion.
 */
function derives(rules: readonly ToCnfRule[], start: string, w: string): boolean {
  const n = w.length;
  const has = new Set<string>();
  const seqDerives = (body: readonly string[], i: number, j: number): boolean => {
    if (!body.length) return i === j;
    const [x, ...rest] = body;
    for (let m = i; m <= j; m++) {
      const ok = /^[A-Z]/.test(x!) ? has.has(`${x}|${i}|${m}`) : m === i + 1 && w[i] === x;
      if (ok && seqDerives(rest, m, j)) return true;
    }
    return false;
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (let i = 0; i <= n; i++)
      for (let j = i; j <= n; j++)
        for (const r of rules) {
          const k = `${r.head}|${i}|${j}`;
          if (!has.has(k) && seqDerives(r.body, i, j)) {
            has.add(k);
            changed = true;
          }
        }
  }
  return has.has(`${start}|0|${n}`);
}

function cnfAccepts(r: ToCnfResult, w: string): boolean {
  if (!w) return r.acceptsEmpty;
  const g: CnfGrammar = {
    start: r.start,
    variables: [...new Set(r.rules.map((x) => x.head))],
    pairs: r.rules.filter((x) => x.body.length === 2).map((x) => ({ head: x.head, left: x.body[0]!, right: x.body[1]! })),
    units: r.rules.filter((x) => x.body.length === 1).map((x) => ({ head: x.head, terminal: x.body[0]! })),
  };
  if ([...w].some((ch) => !g.units.some((u) => u.terminal === ch))) return false;
  return cyk(g, w).accepted;
}

const strings = (max: number, alphabet = ['a', 'b']) => {
  const all = [''];
  for (let i = 0; i < all.length; i++) if (all[i]!.length < max) for (const ch of alphabet) all.push(all[i] + ch);
  return all;
};

describe('Chomsky normal form conversion', () => {
  it('Sipser’s example: S0, ε-rules, unit rules, Ta and X1', () => {
    const r = run(SIPSER);
    expect(stage(r, 'given').lines).toEqual(['S → ASA | aB', 'A → B | S', 'B → b | ε']);
    expect(stage(r, 'start').lines[0]).toBe('S0 → S');
    expect(r.nullable).toEqual(['A', 'B']);
    expect(stage(r, 'eps').lines).toEqual(['S0 → S', 'S → A S A | S A | A S | S | a B | a', 'A → B | S', 'B → b']);
    expect(r.unitPairs).toEqual(['S0 ⇒ S', 'A ⇒ B', 'A ⇒ S']);
    expect(stage(r, 'bin').lines).toEqual(['S0 → A X1 | S A | A S | Ta B | a', 'S → A X1 | S A | A S | Ta B | a', 'A → b | A X1 | S A | A S | Ta B | a', 'B → b', 'Ta → a', 'X1 → S A']);
    expect(r.newVariables).toEqual(['S0', 'Ta', 'X1']);
    expect(r.ruleCount).toBe(19);
    expect(r.variableCount).toBe(6);
    expect(r.answer).toBe('Chomsky normal form: 19 rules over 6 variables, 3 of them new (S0, Ta, X1).');
    expect(isChomskyNormalForm(r.start, r.rules)).toBe(true);
  });

  it('aⁿbⁿ keeps the empty string as S0 → ε', () => {
    const r = run('S -> aSb | ε');
    expect(r.acceptsEmpty).toBe(true);
    expect(r.nullable).toEqual(['S0', 'S']);
    expect(stage(r, 'bin').lines).toEqual(['S0 → ε | Ta X1 | Ta Tb', 'S → Ta X1 | Ta Tb', 'Ta → a', 'Tb → b', 'X1 → S Tb']);
    expect(r.answer).toBe('Chomsky normal form: 8 rules over 5 variables, 4 of them new (S0, Ta, Tb, X1); S0 → ε keeps the empty string.');
    for (const w of strings(6)) expect(cnfAccepts(r, w), w).toBe(/^(a*)(b*)$/.test(w) && w.split('a').length - 1 === w.split('b').length - 1 && !/ba/.test(w));
  });

  it('removes non-generating and then unreachable symbols', () => {
    const r = run('S -> AB | a\nA -> b\nB -> C\nC -> Cc');
    expect(stage(r, 'start').note).toBe('S never appears on the right of a rule, so no new start symbol is needed.');
    expect(r.removed).toEqual(['B', 'C', 'A']);
    expect(stage(r, 'useless').note).toBe('B, C derive no string of terminals (non-generating); A cannot be reached from S (unreachable). Every rule that uses them is dropped.');
    expect(r.rules).toEqual([{ head: 'S', body: ['a'] }]);
    expect(r.answer).toBe('Chomsky normal form: 1 rule over 1 variable, none of them new.');
  });

  it('a variable whose only rule is ε becomes non-generating after ε-removal', () => {
    const r = run('S -> aB | b\nB -> ε');
    expect(r.nullable).toEqual(['B']);
    expect(stage(r, 'eps').lines).toEqual(['S → aB | a | b']);
    expect(isChomskyNormalForm(r.start, r.rules)).toBe(true);
    expect(r.rules.map((x) => x.body.join(''))).toEqual(['a', 'b']);
  });

  it('shares equal tails and breaks a body of five into a chain', () => {
    const r = run('S -> ABCDE | BCDE\nA -> a\nB -> b\nC -> c\nD -> d\nE -> e');
    expect(stage(r, 'bin').lines).toEqual(['S → A X1 | B X2', 'A → a', 'B → b', 'C → c', 'D → d', 'E → e', 'X1 → B X2', 'X2 → C X3', 'X3 → D E']);
    expect(isChomskyNormalForm(r.start, r.rules)).toBe(true);
  });

  it('an empty language and the language {ε}', () => {
    const r = run('S -> aS | SA\nA -> a');
    expect(r.empty).toBe(true);
    expect(r.rules).toEqual([]);
    expect(r.answer).toBe('The grammar generates no strings, so its Chomsky normal form has no rules.');
    const e = run('S -> A\nA -> ε');
    expect(e.rules).toEqual([{ head: 'S', body: [] }]);
    expect(e.acceptsEmpty).toBe(true);
    expect(isChomskyNormalForm(e.start, e.rules)).toBe(true);
  });

  it('a unit cycle A → B → A is resolved', () => {
    const r = run('S -> A\nA -> B | a\nB -> A | b');
    expect(r.unitPairs).toEqual(['S ⇒ A', 'S ⇒ B', 'A ⇒ B', 'B ⇒ A']);
    expect(stage(r, 'unit').lines).toEqual(['S → a | b', 'A → a | b', 'B → b | a']);
    expect(stage(r, 'useless').lines).toEqual(['S → a | b']);
  });

  it('new names skip names already used', () => {
    const r = run('T -> 0T1 | 01');
    expect(r.newVariables).toEqual(['T0', 'T0′', 'T1', 'X1']);
    expect(isChomskyNormalForm(r.start, r.rules)).toBe(true);
    expect(cnfAccepts(r, '0011')).toBe(true);
    expect(cnfAccepts(r, '0101')).toBe(false);
  });

  // Heavier than the other tests, so it gets its own time limit when the whole suite runs in parallel.
  it('keeps the language the same on 300 random grammars (brute force against CYK)', { timeout: 30000 }, () => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const vars = ['S', 'A', 'B'];
    const syms = ['a', 'b', 'S', 'A', 'B'];
    let nonEmpty = 0;
    for (let t = 0; t < 300; t++) {
      const lines = vars.map((v) => {
        const alts = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => {
          const len = Math.floor(rnd() * 4);
          return len === 0 ? 'ε' : Array.from({ length: len }, () => syms[Math.floor(rnd() * syms.length)]!).join('');
        });
        return `${v} -> ${alts.join(' | ')}`;
      });
      const text = lines.join('\n');
      const p = parseToCnf(text);
      expect(p.error, text).toBeUndefined();
      const r = solveToCnf(p.values!);
      expect(isChomskyNormalForm(r.start, r.rules), text).toBe(true);
      const want = new Set(strings(5).filter((w) => derives(p.values!.rules, 'S', w)));
      const got = new Set(strings(5).filter((w) => cnfAccepts(r, w)));
      expect([...got].sort(), text).toEqual([...want].sort());
      if (want.size) nonEmpty++;
      // The shortest string may be longer than 5, so only one direction can be checked here.
      if (want.size) expect(r.empty, text).toBe(false);
      if (r.empty) expect(r.rules, text).toEqual([]);
    }
    expect(nonEmpty).toBeGreaterThan(100);
  });

  it('reads ε words, ;-separated rules and repeated heads', () => {
    const p = parseToCnf('S -> aS | eps; S -> #; A -> λ');
    expect(p.values!.rules).toEqual([
      { head: 'S', body: ['a', 'S'] },
      { head: 'S', body: [] },
      { head: 'A', body: [] },
    ]);
    expect(p.values!.variables).toEqual(['S', 'A']);
  });

  it('gives a friendly message for every mistake', () => {
    expect(parseToCnf('  ').error).toBe('Type the grammar, one rule per line, like S -> aSb | ε.');
    expect(parseToCnf('SA -> a').error).toBe('"SA -> a" is not a rule. Write each rule as A -> aB | b, with one capital letter on the left.');
    expect(parseToCnf('S -> a |').error).toBe('A rule for S has an empty alternative. Write ε (or eps) for the empty string.');
    expect(parseToCnf('S -> a+b').error).toBe('+ in S -> a+b is not a grammar symbol. Use capital letters for variables and small letters or digits for terminals.');
    expect(parseToCnf('S -> aaaaaa').error).toBe(`S -> aaaaaa is too long. Use bodies of at most ${TOCNF_LIMITS.body} symbols.`);
    expect(parseToCnf('S -> A|B|C|D|E|F|G|H|I\nA->a\nB->a\nC->a\nD->a\nE->a\nF->a\nG->a\nH->a\nI->a').error).toBe('Use at most 8 variables.');
    expect(parseToCnf(`S -> ${Array.from({ length: 17 }, (_, i) => 'ab'[i % 2]! + 'ab'[(i >> 1) % 2]! + 'ab'[(i >> 2) % 2]! + 'ab'[(i >> 3) % 2]! + 'ab'[(i >> 4) % 2]!).join(' | ')}`).error).toBe('Use at most 16 alternatives in all.');
    expect(parseToCnf('S -> aB').error).toBe('B is used on the right of a rule but has no rule of its own.');
  });
});
