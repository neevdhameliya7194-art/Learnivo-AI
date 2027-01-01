import { describe, expect, it } from 'vitest';
import { ARDEN_EXAMPLES, parseArden, showArdenEq, solveArden } from '../src/arden';
import { runAutomaton } from '../src/automata';
import type { ElimRe } from '../src/stateelim';

const solve = (text: string) => solveArden(parseArden(text).values!);

/** The expression as a JavaScript regular expression: an independent way to test membership. */
function js(r: ElimRe): string {
  switch (r.k) {
    case 'empty':
      return '(?!)';
    case 'eps':
      return '(?:)';
    case 'sym':
      return r.c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    case 'alt':
      return `(?:${r.xs.map(js).join('|')})`;
    case 'cat':
      return r.xs.map(js).join('');
    case 'star':
      return `(?:${js(r.x)})*`;
  }
}

describe("Arden's theorem", () => {
  it('solves the even-number-of-0s DFA step by step', () => {
    const r = solve(ARDEN_EXAMPLES[0].text);
    expect(r.stages[0]!.equations.map(showArdenEq)).toEqual(['A = A·1 + B·0 + ε', 'B = A·0 + B·1']);
    expect(r.stages[1]!.arden).toBe("A = A·1 + B·0 + ε has the form R = Q + RP with P = 1, so by Arden's theorem A = Q·P* = B·01* + 1*.");
    expect(r.stages[1]!.substitutions).toEqual(['Put A into B: B = B·(1 + 01*0) + 1*0']);
    expect(r.stages[2]!.arden).toBe("B = B·(1 + 01*0) + 1*0 has the form R = Q + RP with P = 1 + 01*0, so by Arden's theorem B = Q·P* = 1*0(1 + 01*0)*.");
    expect(r.answer).toBe('Regular expression: 1* + 1*0(1 + 01*0)*01*');
    expect(r.lines[r.lines.length - 1]).toBe('Check: the expression and the automaton agree on all 2047 strings of length 0 to 10.');
  });

  it('gives the textbook answers', () => {
    expect(solve(ARDEN_EXAMPLES[1].text).regex).toBe('(a + b)*ab');
    expect(solve(ARDEN_EXAMPLES[2].text).regex).toBe('1*00*1(0 + 1)*');
    const two = solve(ARDEN_EXAMPLES[3].text);
    expect(two.regex).toBe('a* + a*bb*');
    expect(two.solutions.map((s) => `${s.state} = ${s.regex}`)).toEqual(['q1 = a*', 'q2 = a*bb*', 'q3 = a*bb*a(a + b)*']);
    expect(solve(ARDEN_EXAMPLES[1].text).stages[2]!.arden).toBe("q3 does not appear on its own right-hand side, so Arden's theorem is not needed: q3 = q2·b.");
  });

  it('handles no accepting state and unreachable states', () => {
    const none = solve('start: A\naccept:\nA a -> B\nB a -> A');
    expect(none.answer).toBe('The automaton accepts no string at all: the expression is ∅.');
    expect(none.lines).toContain('There is no accepting state, so the language is empty.');
    const unreach = solve('start: A\naccept: B\nA a -> A\nB a -> B');
    expect(unreach.regex).toBe('∅');
    expect(solve('start: A\naccept: A\nA a -> A').regex).toBe('a*');
  });

  it('agrees with the automaton on random DFAs and NFAs (checked with a JavaScript regex)', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const R = (n: number) => Math.floor(rnd() * n);
    for (let trial = 0; trial < 150; trial++) {
      const n = 1 + R(4);
      const states = ['p', 'q', 'r', 's'].slice(0, n);
      const accept = states.filter(() => rnd() < 0.4);
      const lines = [`start: p`, `accept: ${accept.join(' ')}`];
      for (const s of states)
        for (const c of ['a', 'b']) {
          const ts = states.filter(() => rnd() < (trial % 2 ? 0.35 : 0.3));
          if (ts.length) lines.push(`${s} ${c} -> ${(trial % 2 ? ts : [ts[0]!]).join(' ')}`);
        }
      if (lines.length === 2) lines.push('p a -> p');
      const p = parseArden(lines.join('\n'));
      expect(p.error, lines.join(' | ')).toBeUndefined();
      const r = solveArden(p.values!);
      expect(r.agrees).toBe(true);
      const re = new RegExp(`^${js(r.re)}$`);
      for (let k = 0; k < 60; k++) {
        const w = Array.from({ length: R(8) }, () => (rnd() < 0.5 ? 'a' : 'b')).join('');
        expect(re.test(w), `${lines.join(' | ')} on "${w}": ${r.regex}`).toBe(runAutomaton(p.values!.automaton, [...w]).accepted);
      }
    }
  }, 30000);

  it('explains every mistake', () => {
    expect(parseArden('').error).toBeTruthy();
    expect(parseArden('start: A\naccept: A\nA a -> B\nB a -> C\nC a -> D\nD a -> E\nE a -> F').error).toBe('Use at most 5 states here: the expressions grow very fast with more.');
    expect(parseArden('start: A\naccept: B\nA a -> A\nA eps -> B').error).toBe("Arden's method here needs an automaton without ε-moves. Remove them first (the Finite automata lab shows how), or use the State elimination lab.");
    expect(parseArden('start: A\naccept: A\nA ab -> A').error).toBe('"ab" is longer than one character. Use one-character symbols such as a, b, 0 or 1 so the expression can be read.');
    expect(parseArden('start: A\naccept: A\nA + -> A').error).toBe('"+" is used by the expressions themselves. Choose letters or digits as input symbols.');
  });
});
