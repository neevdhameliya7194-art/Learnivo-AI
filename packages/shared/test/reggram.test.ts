import { describe, expect, it } from 'vitest';
import { REGGRAM_LIMITS, parseReggram, reggramBody, solveReggram, type ReggramProduction } from '../src/reggram';

const run = (grammar: string, text: string) => {
  const p = parseReggram(grammar, text);
  if (!p.values) throw new Error(p.error);
  return solveReggram(p.values);
};

/** Every string of length up to `max` that the grammar derives, found straight from the productions. */
function derivable(productions: ReggramProduction[], max: number): Set<string> {
  const start = productions[0]!.head;
  const out = new Set<string>();
  const seen = new Set([`|${start}`]);
  const todo: [string, string][] = [['', start]];
  while (todo.length) {
    const [prefix, at] = todo.pop()!;
    for (const p of productions) {
      if (p.head !== at) continue;
      const now = prefix + p.terminal;
      if (now.length > max) continue;
      if (!p.next) out.add(now);
      else if (!seen.has(`${now}|${p.next}`)) (seen.add(`${now}|${p.next}`), todo.push([now, p.next]));
    }
  }
  return out;
}

const allStrings = (alphabet: string[], max: number): string[] => {
  let level = [''];
  const out = [''];
  for (let n = 1; n <= max; n++) {
    level = level.flatMap((s) => alphabet.map((a) => s + a));
    out.push(...level);
  }
  return out;
};

const EVEN_A = 'S -> aA | bS | ε\nA -> aS | bA';
const ENDS = 'S -> 0S | 1S | 1A\nA -> 0B | 1B\nB -> ε';
const UNITS = 'S -> A | B\nA -> aA | a\nB -> bB | b';

describe('Right-linear grammar to NFA', () => {
  it('textbook: an even number of a’s', () => {
    const r = run(EVEN_A, 'abab');
    expect(r.states).toEqual(['S', 'A']);
    expect(r.accepting).toEqual(['S']);
    expect(r.alphabet).toEqual(['a', 'b']);
    expect(r.moves).toEqual([
      { from: 'S', symbol: 'a', to: 'A' },
      { from: 'S', symbol: 'b', to: 'S' },
      { from: 'A', symbol: 'a', to: 'S' },
      { from: 'A', symbol: 'b', to: 'A' },
    ]);
    expect(r.deterministic).toBe(true);
    expect(r.accepted).toBe(true);
    // Half of all strings of each length have an even number of a's: 1, 1, 2, 4, 8, 16, 32.
    expect(r.counts).toEqual([1, 1, 2, 4, 8, 16, 32]);
    expect(r.answer).toBe('The grammar becomes an NFA with 2 states and 4 moves, and it is already deterministic. The string “abab” is accepted: S ⇒ aA ⇒ abA ⇒ abaS ⇒ ababS ⇒ abab.');
    expect(r.steps).toEqual(['Start in {S}', 'Read a: {S} → {A}', 'Read b: {A} → {A}', 'Read a: {A} → {S}', 'Read b: {S} → {S}', '{S} holds the accepting state S, so the string is accepted']);
    expect(run(EVEN_A, 'ab').answer).toBe('The grammar becomes an NFA with 2 states and 4 moves, and it is already deterministic. The string “ab” is rejected: at the end the NFA is in {A}, and that is not accepting.');
  });

  it('a lone terminal adds the state qf, and two moves on one symbol make the NFA non-deterministic', () => {
    const r = run(ENDS, '0110');
    expect(r.states).toEqual(['S', 'A', 'B']);
    expect(r.deterministic).toBe(false);
    expect(r.trace).toEqual([['S'], ['S'], ['S', 'A'], ['S', 'A', 'B'], ['S', 'B']]);
    expect(r.derivation).toEqual(['S', '0S', '01S', '011A', '0110B', '0110']);
    // Second symbol from the end is 1: a quarter of the strings of length n ≥ 2.
    expect(r.counts).toEqual([0, 0, 2, 4, 8, 16, 32]);
    const q = run('S -> aS | a', 'aa');
    expect(q.states).toEqual(['S', 'qf']);
    expect(q.accepting).toEqual(['qf']);
    expect(q.derivation).toEqual(['S', 'aS', 'aa']);
    expect(q.counts).toEqual([0, 1, 1, 1, 1, 1, 1]);
  });

  it('unit productions become ε-moves', () => {
    const r = run(UNITS, 'aaa');
    expect(r.moves.filter((m) => m.symbol === 'ε')).toEqual([
      { from: 'S', symbol: 'ε', to: 'A' },
      { from: 'S', symbol: 'ε', to: 'B' },
    ]);
    expect(r.trace[0]).toEqual(['S', 'A', 'B']);
    expect(r.answer).toBe('The grammar becomes an NFA with 4 states and 6 moves. The string “aaa” is accepted: S ⇒ A ⇒ aA ⇒ aaA ⇒ aaa.');
    expect(run(UNITS, '').answer).toBe('The grammar becomes an NFA with 4 states and 6 moves. The empty string ε is rejected: at the end the NFA is in {S, A, B}, and none of these is accepting.');
    expect(run(UNITS, 'ab').answer).toBe('The grammar becomes an NFA with 4 states and 6 moves. The string “ab” is rejected: no move is possible on b after reading “a”.');
    expect(run(UNITS, 'c').answer).toContain('is rejected: no move is possible on c after reading nothing.');
  });

  it('edge: the empty string, a unit cycle and a one-production grammar', () => {
    expect(run('S -> ε', '').answer).toBe('The grammar becomes an NFA with 1 state and 0 moves, and it is already deterministic. The empty string ε is accepted: S ⇒ ε.');
    const loop = run('S -> A | a\nA -> S | b', 'b');
    expect(loop.derivation).toEqual(['S', 'A', 'b']);
    expect(loop.counts).toEqual([0, 2, 0, 0, 0, 0, 0]);
    expect(run('S -> aS', 'a').accepted).toBe(false);
    expect(run('S -> aS', 'a').counts).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it('independent check: the NFA accepts exactly the strings the productions derive (random grammars)', () => {
    let seed = 704;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), Math.floor((seed / 2147483648) * n));
    const names = ['S', 'A', 'B', 'C'];
    for (let g = 0; g < 150; g++) {
      const n = 1 + rnd(4);
      const lines: string[] = [];
      for (let i = 0; i < n; i++) {
        const bodies = new Set<string>();
        const k = 1 + rnd(4);
        for (let j = 0; j < k; j++) {
          const kind = rnd(10);
          const t = 'ab'[rnd(2)]!;
          const nt = names[rnd(n)]!;
          bodies.add(kind < 5 ? t + nt : kind < 7 ? t : kind < 9 ? 'ε' : nt);
        }
        lines.push(`${names[i]} -> ${[...bodies].join(' | ')}`);
      }
      const parsed = parseReggram(lines.join('\n'), '');
      expect(parsed.error).toBeUndefined();
      const productions = parsed.values!.productions;
      const want = derivable(productions, 5);
      const counts = Array.from({ length: 6 }, () => 0);
      for (const s of allStrings(['a', 'b'], 5)) {
        const r = solveReggram({ productions, text: s });
        expect(r.accepted, `${lines.join('; ')} on “${s}”`).toBe(want.has(s));
        if (r.accepted) {
          counts[s.length]!++;
          // The derivation is a real one: it starts at S, ends at the string and each form extends the last.
          const d = r.derivation!;
          expect(d[0]).toBe('S');
          expect(d[d.length - 1]).toBe(s || 'ε');
          for (const form of d.slice(0, -1)) expect(s.startsWith(form.slice(0, -1))).toBe(true);
        } else expect(r.derivation).toBeUndefined();
      }
      expect(solveReggram({ productions, text: '' }).counts.slice(0, 6)).toEqual(counts);
    }
  });

  it('parsing: arrows, separators, spaces, ε spellings and repeated productions', () => {
    const p = parseReggram('S → a A|b ; S -> b | eps; A -> lambda | S', ' ab ');
    expect(p.values!.text).toBe('ab');
    expect(p.values!.productions.map((x) => `${x.head}→${reggramBody(x)}`)).toEqual(['S→aA', 'S→b', 'S→ε', 'A→ε', 'A→S']);
  });

  it('every error message', () => {
    expect(parseReggram('  \n ', 'a').error).toBe('Type at least one production, such as S -> aA | b.');
    expect(parseReggram('S aA', 'a').error).toBe('Line 1: write a non-terminal, an arrow and its bodies, such as S -> aA | b.');
    expect(parseReggram('S -> a\nA -> b -> c', 'a').error).toBe('Line 2: write a non-terminal, an arrow and its bodies, such as S -> aA | b.');
    expect(parseReggram('s -> a', 'a').error).toBe('Line 1: the left side must be one capital letter, such as S.');
    expect(parseReggram('S -> a\nAB -> b', 'a').error).toBe('Line 2: the left side must be one capital letter, such as S.');
    expect(parseReggram('S -> a | ', 'a').error).toBe('Line 1: one body is empty. Write ε for the empty string.');
    for (const bad of ['abA', 'Aa', 'AB', 'a+b', 'aa']) expect(parseReggram(`S -> ${bad}`, 'a').error).toBe(`“${bad}” is not right-linear. Use at most one small letter or digit, then at most one capital letter, such as aB, a, B or ε.`);
    expect(parseReggram('S -> aA\nA -> aB\nB -> aC\nC -> aD\nD -> aE\nE -> aF\nF -> a', 'a').error).toBe(`Use at most ${REGGRAM_LIMITS.maxNonTerminals} non-terminals.`);
    const many = ['S', 'A', 'B', 'C', 'D'].map((h) => `${h} -> a | b | c | d | e`).join('\n');
    expect(parseReggram(many, 'a').error).toBe(`Use at most ${REGGRAM_LIMITS.maxProductions} productions.`);
    expect(parseReggram('S -> aA | b', 'a').error).toBe('A is used on the right but has no productions of its own.');
    const text = 'Type the string to test with small letters and digits only (up to 12), or leave it empty for the empty string.';
    expect(parseReggram('S -> a', 'aB').error).toBe(text);
    expect(parseReggram('S -> a', 'a b').error).toBe(text);
    expect(parseReggram('S -> a', 'aaaaaaaaaaaaa').error).toBe(text);
  });
});
