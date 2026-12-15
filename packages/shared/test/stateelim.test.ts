import { describe, expect, it } from 'vitest';
import { runAutomaton } from '../src/automata';
import { STATEELIM_EXAMPLES, elimReMatches, parseStateElim, solveStateElim } from '../src/stateelim';

const run = (text: string, order = '', tests = '') => {
  const p = parseStateElim(text, order, tests);
  if (!p.values) throw new Error(p.error);
  return solveStateElim(p.values);
};

/** Every string over the alphabet up to a length, shortest first. */
const strings = (alphabet: string[], max: number) => {
  const out: string[][] = [[]];
  let layer: string[][] = [[]];
  for (let n = 1; n <= max; n++) {
    layer = layer.flatMap((s) => alphabet.map((c) => [...s, c]));
    out.push(...layer);
  }
  return out;
};

/** An independent check: the printed expression as a JavaScript regular expression. */
const jsRegex = (printed: string) => new RegExp(`^(?:${printed.replace(/ \+ /g, '|').replace(/ε/g, '(?:)').replace(/∅/g, '(?!)')})$`);

describe('State elimination: automaton to regular expression', () => {
  it('textbook examples', () => {
    const answers = STATEELIM_EXAMPLES.map((e) => run(e.text, e.order, e.tests).regex);
    expect(answers).toEqual(['(1 + 01*0)*', '(a + b)*ab', '1*00*1(0 + 1)*', '1* + 1*0(1 + 01*0)*01*', 'a*b*']);
    for (const e of STATEELIM_EXAMPLES) for (const t of run(e.text, e.order, e.tests).tests) expect(t.regex).toBe(t.automaton);
  });

  it('records every stage and every path through the removed state', () => {
    const r = run(STATEELIM_EXAMPLES[0].text);
    expect(r.order).toEqual(['B', 'A']);
    expect(r.stages.map((s) => s.removed)).toEqual([null, 'B', 'A']);
    expect(r.stages[0]!.edges.map((e) => `${e.from} ${e.label} ${e.to}`)).toEqual(['S ε A', 'A 1 A', 'A 0 B', 'A ε F', 'B 0 A', 'B 1 B']);
    expect(r.stages[1]!.changes).toEqual(['A → B → A: 1 + 01*0']);
    expect(r.stages[2]!.edges).toEqual([{ from: 'S', to: 'F', label: '(1 + 01*0)*' }]);
    // A typed order is followed, and gives a longer but equal expression.
    const typed = run(STATEELIM_EXAMPLES[0].text, 'A B');
    expect(typed.order).toEqual(['A', 'B']);
    expect(typed.stages[2]!.changes).toEqual(['S → B → F: 1* + 1*0(1 + 01*0)*01*']);
  });

  it('an automaton with no reachable accepting state gives ∅, and new names avoid clashes', () => {
    const none = run('start: q0\naccept: q2\nq0 a -> q1\nq1 b -> q1');
    expect(none.regex).toBe('∅');
    expect(none.answer).toBe('The automaton accepts no string at all: the expression is ∅.');
    const clash = run('start: S\naccept: F\nS a -> F');
    expect([clash.startName, clash.finalName]).toEqual(['start', 'final']);
    expect(clash.regex).toBe('a');
    expect(run('start: q0\naccept: q0\nq0 a -> q1').regex).toBe('ε');
  });

  it('matches the automaton on every string up to length 6 for random DFAs, NFAs and ε-NFAs, in any removal order', () => {
    let seed = 17;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 120; t++) {
      const n = 1 + Math.floor(rnd() * 4);
      const states = Array.from({ length: n }, (_, i) => `q${i}`);
      const lines = ['start: q0', `accept: ${states.filter(() => rnd() < 0.4).join(' ') || 'none'}`];
      for (const s of states)
        for (const sym of ['a', 'b', 'eps']) {
          if (sym === 'eps' && rnd() < 0.8) continue;
          const targets = states.filter(() => rnd() < 0.35);
          if (targets.length) lines.push(`${s} ${sym} -> ${targets.join(' ')}`);
        }
      if (!lines.some((l) => / (a|b) -> /.test(l))) lines.push('q0 a -> q0');
      const text = lines.join('\n');
      const a = parseStateElim(text, '', '').values!.automaton;
      const reversed = run(text, [...a.states].reverse().join(' '));
      const chosen = run(text);
      for (const r of [chosen, reversed]) {
        const js = jsRegex(r.regex);
        for (const s of strings(a.alphabet, 6)) {
          const want = runAutomaton(a, s).accepted;
          expect(elimReMatches(r.re, s)).toBe(want);
          expect(js.test(s.join(''))).toBe(want);
        }
      }
    }
  });

  it('clear mistakes', () => {
    const ok = STATEELIM_EXAMPLES[0].text;
    expect(parseStateElim('', '', '').error).toBe('Type the transitions, one per line, for example "q0 a -> q1".');
    expect(parseStateElim('start: a\naccept: g\na 0 -> b\nb 0 -> c\nc 0 -> d\nd 0 -> e\ne 0 -> f\nf 0 -> g', '', '').error).toBe('Use at most 6 states here: the expression grows very fast with more.');
    expect(parseStateElim('start: A\naccept: B\nA ab -> B', '', '').error).toBe('"ab" is longer than one character. Use one-character symbols such as a, b, 0 or 1 so the expression can be read.');
    expect(parseStateElim('start: A\naccept: B\nA + -> B', '', '').error).toBe('"+" is used by the expression itself. Choose letters or digits as input symbols.');
    expect(parseStateElim('start: S\naccept: start\nS a -> start', '', '').error).toBe('Rename the states: S and F, or start and final, are taken by the new start and final states.');
    expect(parseStateElim(ok, 'A C', '').error).toBe('"C" in the removal order is not a state of the automaton.');
    expect(parseStateElim(ok, 'A A', '').error).toBe('A appears twice in the removal order.');
    expect(parseStateElim(ok, 'A', '').error).toBe('The removal order must list every state once: A, B. Leave it empty to let the lab choose.');
    expect(parseStateElim(ok, '', '0 1 00 11 01 10 0').error).toBe('Type at most 6 test strings.');
    expect(parseStateElim(ok, '', '0000000000000').error).toBe('Test strings can be up to 12 symbols long.');
    expect(parseStateElim(ok, '', '012').error).toBe('The test string "012" uses "2", which is not an input symbol (0, 1).');
    expect(parseStateElim(ok, '', 'ε 01').values!.tests).toEqual(['', '01']);
  });
});
