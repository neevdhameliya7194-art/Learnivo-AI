import { describe, expect, it } from 'vitest';
import { minimiseDfa, runAutomaton, toDfa } from '../src/automata';
import { parseBrzo, solveBrzo } from '../src/brzo';

const run = (text: string, word = '') => {
  const p = parseBrzo(text, word);
  if (!p.values) throw new Error(p.error);
  return solveBrzo(p.values);
};
// Hopcroft and Ullman's kind of example: A ~ B and C ~ D ~ E can be joined.
const DFA = 'start: A; accept: C D E; A 0 -> B; A 1 -> C; B 0 -> A; B 1 -> D; C 0 -> E; C 1 -> F; D 0 -> E; D 1 -> F; E 0 -> E; E 1 -> F; F 0 -> F; F 1 -> F';

describe('Brzozowski minimisation', () => {
  it('six states become three (0*10*)', () => {
    const r = run(DFA, '001');
    expect(r.minimal).toBe(3);
    expect(r.stages[1]!.machine.starts).toEqual(['C', 'D', 'E']);
    expect(r.stages[1]!.machine.accept).toEqual(['A']);
    expect(r.stages[4]!.machine.accept.length).toBe(1);
    expect(r.accepted).toBe(true);
    expect(run(DFA, '0110').accepted).toBe(false);
  });

  it('the reversed words can need far more states: third symbol from the end', () => {
    // "The third symbol is 1" needs few states, "the third symbol from the end is 1" needs 8.
    const r = run('start: a; accept: d; a 0 1 -> b; b 0 1 -> c; c 1 -> d; d 0 1 -> d', '001');
    expect(r.reversed).toBe(8);
    expect(r.minimal).toBe(5);
  });

  it('same size as splitting groups, same words, and reversed words in stage 3 (400 random machines)', () => {
    let seed = 17;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    const words: string[][] = [[]];
    for (let i = 0; words[i]!.length < 6; i++) words.push([...words[i]!, '0'], [...words[i]!, '1']);
    let done = 0;
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(4);
      const lines = ['start: q0', `accept: ${Array.from({ length: n }, (_, i) => i).filter(() => rnd(3) === 0).map((i) => `q${i}`).join(' ') || '-'}`];
      for (let i = 0; i < n; i++) for (const x of ['0', '1', 'eps']) if (x === 'eps' ? rnd(6) === 0 : rnd(5) > 0) lines.push(`q${i} ${x} -> q${rnd(n)}${rnd(4) === 0 ? ` q${rnd(n)}` : ''}`);
      const p = parseBrzo(lines.join('\n'), '');
      if (!p.values || p.values.automaton.alphabet.length < 2) continue;
      done++;
      const r = solveBrzo(p.values);
      const a = p.values.automaton;
      expect(r.minimal).toBe(minimiseDfa(toDfa(a).result!.dfa).dfa.states.length);
      const go = (k: number, w: string[]) => {
        const m = r.stages[k]!.machine;
        return m.accept.includes(w.reduce((s, x) => m.edges.find((e) => e.from === s && e.sym === x)!.to, m.starts[0]!));
      };
      for (const w of words) {
        const truth = runAutomaton(a, w).accepted;
        expect(go(4, w)).toBe(truth);
        expect(go(2, [...w].reverse())).toBe(truth);
      }
    }
    expect(done).toBeGreaterThan(300);
  });

  it('empty and full languages have one state', () => {
    expect(run('start: a; accept: -; a 0 -> b; b 0 -> a').answer).toBe('The smallest DFA has 1 state. Your machine has 2, and the DFA for the reversed words has 1.');
    expect(run('start: a; accept: a b; a 0 -> b; b 0 -> a').minimal).toBe(1);
  });

  it('clear mistakes', () => {
    expect(parseBrzo('a 0 -> b', '').error).toBe('Add a line with the accepting states, for example "accept: q2".');
    expect(parseBrzo(`accept: a; ${'abcdefghi'.split('').map((s) => `${s} 0 -> a`).join(';')}`, '').error).toBe('Use at most 8 states here.');
    expect(parseBrzo('accept: a; a 0 1 2 3 -> a', '').error).toBe('Use at most 3 input symbols here.');
    expect(parseBrzo('accept: a; a go -> a', '').error).toBe('Use input symbols of one character, such as 0, 1 or a.');
    expect(parseBrzo(DFA, '012').error).toBe('"2" in the test word is not an input symbol of the machine.');
    expect(parseBrzo(DFA, '0'.repeat(21)).error).toBe('The test word can have at most 20 symbols.');
    expect(parseBrzo('accept: g; a 0 1 -> b; b 0 1 -> c; c 0 1 -> d; d 0 1 -> e; e 1 -> g; g 0 1 -> g', '').error).toBe('This machine needs more than 16 sets of states on the way, which is too many to show.');
  });
});
