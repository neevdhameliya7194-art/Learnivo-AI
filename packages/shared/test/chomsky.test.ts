import { describe, expect, it } from 'vitest';
import { parseChomsky, solveChomsky } from '../src/chomsky';

const run = (rules: string, word = '') => {
  const p = parseChomsky({ rules, word });
  if (!p.values) throw new Error(p.error);
  return solveChomsky(p.values);
};
const error = (rules: string, word = '') => parseChomsky({ rules, word }).error;
const ABC = 'S -> aSBC | aBC\nCB -> BC\naB -> ab\nbB -> bb\nbC -> bc\ncC -> cc';

describe('Chomsky hierarchy', () => {
  it('one textbook grammar of each type', () => {
    expect(run('S -> aS | bA\nA -> b | ε').answer).toBe('Type 3: regular grammar.');
    expect(run('S -> Sa | b').type).toBe(3);
    expect(run('S -> aSb | ε').answer).toBe('Type 2: context-free grammar.');
    expect(run(ABC).answer).toBe('Type 1: context-sensitive grammar.');
    expect(run('S -> aAb\naA -> a\nA -> b').answer).toBe('Type 0: unrestricted grammar.');
  });

  it('left-linear and right-linear rules may not be mixed', () => {
    const r = run('S -> aA\nA -> Sb | b', 'aabb');
    expect(r.type).toBe(2);
    expect(r.blockers).toEqual(['S → aA', 'A → Sb']);
    expect(r.derives).toBe(true);
    expect(run('S -> A | ab\nA -> b').reason).toContain('both left-linear and right-linear');
  });

  it('an ε rule in a type 1 grammar: only the start variable, and only when it is not on a right side', () => {
    expect(run('S -> ε | aBC\naB -> ab\nbC -> bc').type).toBe(1);
    expect(run('S -> ε | aSB\naB -> ab').type).toBe(0);
    const r = run('S -> aBC\naB -> ab\nC -> ε');
    expect([r.type, r.blockers]).toEqual([0, ['C → ε']]);
  });

  it('the shortest derivation of aabbcc, step by step', () => {
    const r = run(ABC, 'aabbcc');
    expect(r.derivation!.map((d) => d.form)).toEqual(['S', 'aSBC', 'aaBCBC', expect.any(String), expect.any(String), expect.any(String), expect.any(String), 'aabbcc']);
    expect(r.wordLine).toBe('aabbcc is made in 7 steps; no derivation is shorter.');
    expect(run(ABC, 'aabbc').wordLine).toBe('aabbc cannot be made: every possible form was tried.');
  });

  it('every step applies its rule, and membership matches a direct test of the language', () => {
    const words = (letters: string, max: number) => {
      let all = [''];
      let layer = [''];
      for (let i = 0; i < max; i++) all = all.concat((layer = layer.flatMap((w) => [...letters].map((c) => w + c))));
      return all;
    };
    const cases: [string, string, number, (w: string) => boolean][] = [
      ['S -> aSb | ε', 'ab', 7, (w) => /^a*b*$/.test(w) && w.split('a').length === w.split('b').length],
      ['S -> aS | bA | b\nA -> bA | b', 'ab', 7, (w) => /^a*b+$/.test(w)],
      ['S -> aSa | bSb | a | b | ε', 'ab', 7, (w) => w === [...w].reverse().join('')],
      ['S -> SS | (S) | ε', '()', 6, (w) => { let d = 0; for (const c of w) if ((d += c === '(' ? 1 : -1) < 0) return false; return d === 0; }],
      [ABC, 'abc', 6, (w) => /^a+b+c+$/.test(w) && w === 'a'.repeat(w.length / 3) + 'b'.repeat(w.length / 3) + 'c'.repeat(w.length / 3)],
    ];
    for (const [rules, letters, max, inside] of cases) {
      for (const w of words(letters, max)) {
        const r = run(rules, w || 'ε');
        if (r.derives === null) expect(inside(w)).toBe(false);
        else expect(`${w}:${r.derives}`).toBe(`${w}:${inside(w)}`);
        r.derivation?.forEach((d, i) => {
          if (!i) return expect(d.form).toBe('S');
          const [left, right] = d.rule!.split(' → ') as [string, string];
          const before = r.derivation![i - 1]!.form;
          expect(before.slice(d.at, d.at + left.length)).toBe(left);
          expect(before.slice(0, d.at) + right.replace('ε', '') + before.slice(d.at + left.length)).toBe(d.form);
        });
      }
    }
  });

  it('explains every mistake', () => {
    expect(error('')).toBe('Type at least one rule, like S -> aSb | ε.');
    expect(error('S = a')).toBe('“S = a” should have one arrow, like S -> aSb.');
    expect(error('a -> b')).toBe('The left side of “a -> b” needs at least one capital letter (a variable).');
    expect(error('S -> a |')).toBe('“S -> a |” has an empty alternative. Type ε or eps for the empty word.');
    expect(error('S -> aε')).toBe('“S -> aε” may use only letters, digits and ( ) + * # $. Write ε alone.');
    expect(error('S -> aaaaaaaaa')).toBe('Each side of a rule may have at most 8 symbols.');
    expect(error(`S -> ${'abcdefghijklmnopq'.split('').join('|')}`)).toBe('Use at most 16 rules, counting every alternative.');
    expect(error('aS -> b')).toBe('The first rule must start with the start variable alone, like S -> aSBC.');
    expect(error('S -> a', 'aS')).toBe('The word to derive may have only terminals, so no capital letters or spaces.');
    expect(error('S -> a', 'aaaaaaaaaa')).toBe('The word may have at most 9 symbols.');
  });
});
