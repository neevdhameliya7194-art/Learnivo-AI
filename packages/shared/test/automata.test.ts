import { describe, expect, it } from 'vitest';
import { AUTOMATA_EXAMPLES, automatonKind, epsClosure, inputString, minimiseDfa, missingMoves, parseAutomaton, runAutomaton, toDfa, transitionTable, type Automaton } from '../src/automata';

const A = (text: string): Automaton => {
  const r = parseAutomaton(text);
  if (!r.automaton) throw new Error(r.error);
  return r.automaton;
};
const [NFA, DFA, ENFA] = AUTOMATA_EXAMPLES.map((e) => A(e.text)) as [Automaton, Automaton, Automaton];
const accepts = (a: Automaton, s: string) => runAutomaton(a, inputString(a, s).symbols!).accepted;

describe('parseAutomaton', () => {
  it('reads states, alphabet, start and accepting states', () => {
    expect(NFA).toMatchObject({ states: ['q0', 'q2', 'q1'], alphabet: ['a', 'b'], start: 'q0', accept: ['q2'] });
    expect(NFA.delta.q0).toEqual({ a: ['q0', 'q1'], b: ['q0'] });
    expect([automatonKind(NFA), automatonKind(DFA), automatonKind(ENFA)]).toEqual(['NFA', 'DFA', 'ε-NFA']);
  });
  it('other ways of writing the same thing', () => {
    const a = A('initial = p\nfinal: {r, s}\nδ(p, 0) = q\n(q, 0,1) → r s\nq eps -> ∅\nr 1 -> none');
    expect(a).toMatchObject({ states: ['p', 'r', 's', 'q'], alphabet: ['0', '1'], start: 'p', accept: ['r', 's'] });
    expect(a.delta.q).toEqual({ '0': ['r', 's'], '1': ['r', 's'], ε: [] });
    expect(automatonKind(a)).toBe('NFA');
  });
  it('takes the first state as the start when none is given, and says so', () => {
    const r = parseAutomaton('accept: B\nA x -> B');
    expect(r.automaton!.start).toBe('A');
    expect(r.note).toBe('No start line, so the state of the first transition, A, is taken as the start state.');
  });
  it('explains what is wrong', () => {
    expect(parseAutomaton('').error).toMatch(/Type the transitions/);
    expect(parseAutomaton('q0 a -> q1').error).toBe('Add a line with the accepting states, for example "accept: q2".');
    expect(parseAutomaton('accept: q1\nq0 q1').error).toMatch(/Line 2 is not a transition/);
    expect(parseAutomaton('accept: q1\nq0 -> q1').error).toMatch(/needs a state and a symbol before the arrow/);
    expect(parseAutomaton('start: q0 q1\naccept: q1\nq0 a -> q1').error).toMatch(/exactly one start state/);
    expect(parseAutomaton('accept: q1\nq0 a -> q#').error).toBe('Line 2: "q#" is not a state name. Use letters and digits, such as q0 or A.');
    expect(parseAutomaton('start: q0\naccept: q0').error).toMatch(/no input symbol yet/);
  });
});

describe('running a string', () => {
  it('NFA: the set of possible states after each symbol', () => {
    const r = runAutomaton(NFA, inputString(NFA, 'abab').symbols!);
    expect(r.rows.map((x) => x.states.join(','))).toEqual(['q0', 'q0,q1', 'q0,q2', 'q0,q1', 'q0,q2']);
    expect(r).toMatchObject({ accepted: true, message: 'Accepted: the machine can end in q2, which is accepting.' });
    expect(runAutomaton(NFA, ['a', 'b', 'a']).message).toBe('Rejected: none of the states it can end in (q0, q1) is accepting.');
  });
  it('DFA and ε-NFA', () => {
    expect(runAutomaton(DFA, ['0', '0', '1']).message).toBe('Accepted: the machine ends in C, an accepting state.');
    expect(runAutomaton(DFA, ['1', '1']).message).toBe('Rejected: the machine ends in F, which is not an accepting state.');
    expect(epsClosure(ENFA, ['q0'])).toEqual(['q0', 'q1']);
    expect(runAutomaton(ENFA, []).accepted).toBe(true);
    expect(runAutomaton(ENFA, ['b', 'a', 'b']).message).toBe('Rejected: there is no move on a from here, so the machine is stuck with 1 symbol unread.');
    expect(['', 'a', 'b', 'aabbb', 'ab'].every((s) => accepts(ENFA, s))).toBe(true);
    expect(['ba', 'aba', 'abab'].some((s) => accepts(ENFA, s))).toBe(false);
  });
  it('reads the input string', () => {
    expect(inputString(NFA, 'abab').symbols).toEqual(['a', 'b', 'a', 'b']);
    expect(inputString(NFA, 'a b').symbols).toEqual(['a', 'b']);
    expect(inputString(NFA, ' ').symbols).toEqual([]);
    expect(inputString(NFA, 'ε').symbols).toEqual([]);
    expect(inputString(NFA, 'abc').error).toBe('"c" is not in the alphabet {a, b}.');
  });
});

describe('subset construction', () => {
  it('NFA that ends with ab', () => {
    const r = toDfa(NFA).result!;
    expect(r.legend).toEqual([
      { name: 'A', members: ['q0'] },
      { name: 'B', members: ['q0', 'q1'] },
      { name: 'C', members: ['q0', 'q2'] },
    ]);
    expect(r.dfa).toMatchObject({ start: 'A', accept: ['C'] });
    expect(r.dfa.delta).toEqual({ A: { a: ['B'], b: ['A'] }, B: { a: ['B'], b: ['C'] }, C: { a: ['B'], b: ['A'] } });
    expect(r.steps[0]).toBe('Start state: A = {q0}.');
    expect(r.steps[1]).toBe('δ(A, a) = {q0, q1} = B (new state).');
    expect(r.steps[r.steps.length - 1]).toBe('Accepting: C, the states that contain the accepting state q2.');
    expect(automatonKind(r.dfa)).toBe('DFA');
  });
  it('ε-NFA with a dead state', () => {
    const r = toDfa(ENFA).result!;
    expect(r.legend.map((l) => l.members)).toEqual([['q0', 'q1'], ['q1'], []]);
    expect(r.dfa.accept).toEqual(['A', 'B']);
    expect(r.steps[0]).toBe('Start state: A = ε-closure(q0) = {q0, q1}.');
    expect(r.steps[3]).toBe('δ(B, a) = ∅ = C (new: the dead state, from which nothing is accepted).');
  });
  it('the DFA accepts exactly the same strings', () => {
    for (const nfa of [NFA, ENFA, A('start: s\naccept: f\ns 0 1 -> s\ns 1 -> a\na 0 1 -> b\nb 0 1 -> f')]) {
      const dfa = toDfa(nfa).result!.dfa;
      const min = minimiseDfa(dfa).dfa;
      const sym = nfa.alphabet;
      for (let n = 0; n < 3 ** 0 + 200; n++) {
        // Every string up to length 7 over the first two symbols.
        const len = n === 0 ? 0 : Math.floor(Math.log2(n + 1));
        if (len > 7) break;
        const bits = (n + 1 - 2 ** len).toString(2).padStart(len, '0');
        const word = [...bits].slice(0, len).map((b) => sym[Number(b)]!);
        const want = runAutomaton(nfa, word).accepted;
        expect(runAutomaton(dfa, word).accepted).toBe(want);
        expect(runAutomaton(min, word).accepted).toBe(want);
      }
    }
  });
  it('third symbol from the end is 1: eight DFA states', () => {
    const r = toDfa(A('start: s\naccept: f\ns 0 1 -> s\ns 1 -> a\na 0 1 -> b\nb 0 1 -> f')).result!;
    expect(r.dfa.states).toHaveLength(8);
    expect(minimiseDfa(r.dfa).alreadyMinimal).toBe(true);
  });
});

describe('minimisation', () => {
  it('the textbook six-state DFA becomes three', () => {
    const m = minimiseDfa(DFA);
    expect(m.rounds).toEqual([
      'Round 0 (accepting and non-accepting apart): {A, B, F}  {C, D, E}',
      'Round 1 (split states whose moves lead to different groups): {A, B}  {C, D, E}  {F}',
      'Round 2: no group splits, so these are the states of the minimal DFA.',
    ]);
    expect(m.dfa).toMatchObject({ states: ['{A,B}', '{C,D,E}', 'F'], start: '{A,B}', accept: ['{C,D,E}'] });
    expect(m.dfa.delta).toEqual({ '{A,B}': { '0': ['{A,B}'], '1': ['{C,D,E}'] }, '{C,D,E}': { '0': ['{C,D,E}'], '1': ['F'] }, F: { '0': ['F'], '1': ['F'] } });
    expect(m).toMatchObject({ alreadyMinimal: false, unreachable: [], trap: null });
  });
  it('drops unreachable states and completes a partial DFA with a trap state', () => {
    const d = A('start: p\naccept: r\np a -> q\nq a -> r\nx a -> p');
    expect(missingMoves(d)).toEqual([['r', 'a']]);
    const m = minimiseDfa(d);
    expect(m.unreachable).toEqual(['x']);
    expect(m.trap).toBe('dead');
    expect(m.dfa.states).toEqual(['p', 'r', 'q', 'dead']);
    expect(m.dfa.delta.r).toEqual({ a: ['dead'] });
    expect(m.alreadyMinimal).toBe(false);
  });
  it('an already minimal DFA is left as it is', () => {
    const m = minimiseDfa(toDfa(NFA).result!.dfa);
    expect(m.alreadyMinimal).toBe(true);
    expect(m.dfa.states).toEqual(['A', 'B', 'C']);
  });
  it('all states accepting collapse to one', () => {
    const m = minimiseDfa(A('start: a\naccept: a b\na 0 -> b\nb 0 -> a'));
    expect(m.dfa.states).toEqual(['{a,b}']);
    expect(m.rounds[0]).toBe('Round 0 (accepting and non-accepting apart): {a, b}');
  });
});

describe('transition table', () => {
  it('marks the start and accepting states', () => {
    expect(transitionTable(NFA)).toEqual({ header: ['State', 'a', 'b'], rows: [['→q0', '{q0, q1}', '{q0}'], ['*q2', '–', '–'], ['q1', '–', '{q2}']] });
    expect(transitionTable(DFA).rows[0]).toEqual(['→A', 'B', 'C']);
    expect(transitionTable(ENFA).header).toEqual(['State', 'a', 'b', 'ε']);
    expect(transitionTable(A('start: s\naccept: s\ns 1 -> s')).rows).toEqual([['→*s', 's']]);
  });
});
