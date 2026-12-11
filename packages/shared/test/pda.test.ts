import { describe, expect, it } from 'vitest';
import { isDeterministic, parsePda, parsePdaInput, runPda, type PdaMode } from '../src/pda';

const ANBN = 'q0 a Z -> q0 AZ; q0 a A -> q0 AA; q0 b A -> q1 e; q1 b A -> q1 e; q1 e Z -> qf Z';
const PARENS = 'q ( Z -> q XZ; q ( X -> q XX; q ) X -> q e; q e Z -> q e';
const PAL = 'q0 a Z -> q0 aZ; q0 a a -> q0 aa; q0 a b -> q0 ab; q0 b Z -> q0 bZ; q0 b a -> q0 ba; q0 b b -> q0 bb; q0 e Z -> q1 Z; q0 e a -> q1 a; q0 e b -> q1 b; q1 a a -> q1 e; q1 b b -> q1 e; q1 e Z -> qf Z';
const WCW = 'q0 a Z -> q0 aZ; q0 a a -> q0 aa; q0 a b -> q0 ab; q0 b Z -> q0 bZ; q0 b a -> q0 ba; q0 b b -> q0 bb; q0 c Z -> q1 Z; q0 c a -> q1 a; q0 c b -> q1 b; q1 a a -> q1 e; q1 b b -> q1 e; q1 e Z -> qf Z';

const machine = (rules: string, accept: string, mode: PdaMode) => {
  const p = parsePda(rules, 'Z', accept, mode);
  expect(p.error).toBeUndefined();
  return p.pda!;
};
const strings = (alphabet: string, max: number): string[] => {
  const out = [''];
  for (let i = 0; i < out.length; i++) if (out[i]!.length < max) for (const ch of alphabet) out.push(out[i]! + ch);
  return out;
};

describe('pushdown automata against the languages they recognise', () => {
  it('aⁿbⁿ (n ≥ 1), by final state', () => {
    const m = machine(ANBN, 'qf', 'final');
    expect(isDeterministic(m)).toBe(true);
    for (const w of strings('ab', 8)) {
      const n = w.length / 2;
      expect(runPda(m, w).outcome, w).toBe(n >= 1 && w === 'a'.repeat(n) + 'b'.repeat(n) ? 'accept' : 'reject');
    }
    const r = runPda(m, 'aaabbb');
    expect(r.answer).toBe('"aaabbb" is accepted: 7 moves end in a final state with all the input read.');
    expect(r.path.map((s) => s.stack)).toEqual(['Z', 'AZ', 'AAZ', 'AAAZ', 'AAZ', 'AZ', 'Z', 'Z']);
    expect(r.path[7]).toEqual({ step: 7, state: 'qf', rest: 'ε', stack: 'Z', rule: 'δ(q1, ε, Z) ∋ (qf, Z)' });
  });
  it('balanced parentheses, by empty stack', () => {
    const m = machine(PARENS, '', 'empty');
    const balanced = (w: string) => {
      let d = 0;
      for (const ch of w) if ((d += ch === '(' ? 1 : -1) < 0) return false;
      return d === 0;
    };
    for (const w of strings('()', 8)) expect(runPda(m, w).outcome, w).toBe(balanced(w) ? 'accept' : 'reject');
    expect(runPda(m, '').answer).toBe('The empty string is accepted: 1 move ends with an empty stack with all the input read.');
  });
  it('even palindromes need non-determinism; wcwᴿ does not', () => {
    const pal = machine(PAL, 'qf', 'final');
    const wcw = machine(WCW, 'qf', 'final');
    expect(isDeterministic(pal)).toBe(false);
    expect(isDeterministic(wcw)).toBe(true);
    const rev = (w: string) => [...w].reverse().join('');
    for (const w of strings('ab', 8)) expect(runPda(pal, w).outcome, w).toBe(w.length % 2 === 0 && w === rev(w) ? 'accept' : 'reject');
    for (const w of strings('abc', 6)) {
      const i = w.indexOf('c');
      const ok = i >= 0 && w.lastIndexOf('c') === i && w.slice(i + 1) === rev(w.slice(0, i));
      expect(runPda(wcw, w).outcome, w).toBe(ok ? 'accept' : 'reject');
    }
  });
  it('a rejected string shows the run that read furthest', () => {
    const r = runPda(machine(ANBN, 'qf', 'final'), 'aab');
    expect(r.outcome).toBe('reject');
    expect(r.path.at(-1)).toMatchObject({ state: 'q1', rest: 'ε', stack: 'AZ' });
    expect(r.answer).toBe('"aab" is rejected: none of the 4 reachable configurations ends in a final state with all the input read.');
  });
  it('an ε-loop that keeps pushing hits the limit and says so', () => {
    // The start configuration already accepts the empty string here: no moves needed.
    const m = machine('q0 e Z -> q0 AZ; q0 e A -> q0 AA; q0 a A -> qf A', 'q0', 'final');
    expect(runPda(m, '').answer).toBe('The empty string is accepted: 0 moves end in a final state with all the input read.');
    expect(runPda(m, 'a').outcome).toBe('limit');
    const m2 = machine('q0 e Z -> q0 AZ; q0 e A -> q0 AA; q0 a B -> qf B', 'qf', 'final');
    const r2 = runPda(m2, 'a');
    expect(r2.outcome).toBe('limit');
    expect(r2.answer).toContain('so the answer is not certain');
    expect(runPda(m2, 'a', 5).outcome).toBe('limit');
  });
  it('accepts bracketed rule syntax and arrows', () => {
    const p = parsePda('(q0, a, Z) → (q0, AZ); (q0, b, A) => (q0, ε)', 'Z', 'q0', 'final');
    expect(p.pda!.rules.map((r) => r.text)).toEqual(['δ(q0, a, Z) ∋ (q0, AZ)', 'δ(q0, b, A) ∋ (q0, ε)']);
  });
});

describe('parse errors', () => {
  const err = (rules: string, bottom = 'Z', accept = 'qf', mode: PdaMode = 'final') => parsePda(rules, bottom, accept, mode).error;
  it('names every mistake', () => {
    expect(err('')).toBe('Type the moves, one per line, like q0 a Z -> q0 AZ.');
    expect(err(Array(31).fill('q0 a Z -> q0 Z').join(';'))).toBe('Use at most 30 moves.');
    expect(err('q0 a Z -> q0 Z', 'ZZ')).toBe('The start stack symbol must be one character, like Z.');
    expect(err('q0 a Z -> q0 Z', 'e')).toBe('The start stack symbol must be one character, like Z.');
    expect(err('q0 a Z q0 Z')).toBe('"q0 a Z q0 Z" is not a move. Write it as state input top -> state push, like q0 a Z -> q0 AZ.');
    expect(err('q0 a -> q0 Z')).toBe('"q0 a -> q0 Z" is not a move. Write it as state input top -> state push, like q0 a Z -> q0 AZ.');
    expect(err('0q a Z -> q0 Z')).toBe('State names in "0q a Z -> q0 Z" must start with a letter and be short, like q0 or qf.');
    expect(err('q0 ab Z -> q0 Z')).toBe('In "q0 ab Z -> q0 Z" the input symbol must be one character, or ε (type e) for a move that reads nothing.');
    expect(err('q0 a e -> q0 Z')).toBe('In "q0 a e -> q0 Z" the stack top must be one character; every move pops exactly one symbol.');
    expect(err('q0 a Z -> q0 ABCDZ')).toBe('In "q0 a Z -> q0 ABCDZ" push at most 4 symbols.');
    expect(err('q0 a Z -> q0 Z; q0 a Z -> q0 Z')).toBe('The move "q0 a Z -> q0 Z" is written twice.');
    expect(err(Array.from({ length: 11 }, (_, i) => `s${i} a Z -> s${i + 1} Z`).join(';'))).toBe('Use at most 10 states.');
    expect(err('q0 a Z -> q0 Z', 'Z', '')).toBe('Name at least one final state, like qf, or choose accept by empty stack.');
    expect(err('q0 a Z -> q0 Z', 'Z', 'qz')).toBe('The final state qz does not appear in any move.');
    expect(err('q0 a Z -> q0 Z', 'Z', '', 'empty')).toBeUndefined();
  });
  it('checks the input', () => {
    const m = parsePda(ANBN, 'Z', 'qf', 'final').pda!;
    expect(parsePdaInput('aaxb', m).error).toBe('"x" is not read by any move. The moves read: a, b.');
    expect(parsePdaInput('a'.repeat(17), m).error).toBe('Use an input of at most 16 symbols.');
    expect(parsePdaInput('e', m).input).toBe('');
    expect(parsePdaInput(' a b ', m).input).toBe('ab');
  });
});
