import { describe, expect, it } from 'vitest';
import { isGreibach, parseGreibach, solveGreibach } from '../src/greibach';
import type { ToCnfRule } from '../src/tocnf';

const run = (g: string, w = 'a') => {
  const p = parseGreibach(g, w);
  if (!p.values) throw new Error(p.error);
  return solveGreibach(p.values);
};

/** Membership straight from the given rules by splitting spans; no normal form involved. */
function member(rules: readonly ToCnfRule[], start: string, word: string): boolean {
  const memo = new Map<string, boolean>();
  const seq = (body: readonly string[], i: number, j: number): boolean => {
    if (!body.length) return i === j;
    if (j - i < body.length) return false;
    const [h, ...t] = body as [string, ...string[]];
    if (!/^[A-Z]/.test(h)) return word[i] === h && seq(t, i + 1, j);
    for (let k = i + 1; k <= j - t.length; k++) if (sym(h, i, k) && seq(t, k, j)) return true;
    return false;
  };
  const sym = (v: string, i: number, j: number): boolean => {
    const key = `${v}${i},${j}`;
    const have = memo.get(key);
    if (have !== undefined) return have;
    const out = rules.some((r) => r.head === v && seq(r.body, i, j));
    memo.set(key, out);
    return out;
  };
  return sym(start, 0, word.length);
}

const words = (letters: string, max: number): string[] => {
  let last = [''];
  const all: string[] = [];
  for (let n = 1; n <= max; n++) {
    last = last.flatMap((w) => [...letters].map((ch) => w + ch));
    all.push(...last);
  }
  return all;
};

describe('Greibach normal form', () => {
  it('the textbook grammar S → AA | a, A → SS | b', () => {
    const r = run('S -> AA | a\nA -> SS | b', 'abb');
    expect(isGreibach(r.rules)).toBe(true);
    expect(r.newVariables).toEqual(['A′']);
    expect(r.stages.map((s) => s.title)).toEqual(['The grammar as given', 'A: earlier variables out of first place', 'A: remove left recursion', 'Back up the list', 'The new variables']);
    // A → AAS | aS | b, then A → aS | b | aSA′ | bA′ and A′ → AS | ASA′.
    expect(r.stages[1]!.lines).toEqual(['S → AA | a', 'A → AAS | aS | b']);
    expect(r.stages[2]!.lines).toEqual(['S → A A | a', 'A → a S | b | a S A′ | b A′', 'A′ → A S | A S A′']);
    expect(r.lines[0]).toBe('S → a S A | b A | a S A′ A | b A′ A | a');
    expect(r.rules).toHaveLength(17);
  });

  it('removes direct left recursion without ε', () => {
    const r = run('S -> Sa | b', 'baa');
    expect(r.lines).toEqual(['S → b | b S′', 'S′ → a | a S′']);
    expect(r.derivation!.map((d) => d.rule)).toEqual(['S → b S′', 'S′ → a S′', 'S′ → a']);
    expect(r.answer).toBe('Greibach normal form: 4 rules over 2 variables, 1 of them new (S′). The word baa is derived in 3 steps, one for each letter.');
  });

  it('moves later terminals into variables, and leaves a finished grammar alone', () => {
    const r = run('S -> aSb | ab', 'aabb');
    expect(r.lines).toEqual(['S → a S Tb | a Tb', 'Tb → b']);
    expect(r.derivation).toHaveLength(4);
    const same = run('S -> aSB | aB\nB -> b', 'abb');
    expect(same.stages.at(-1)!.title).toBe('Nothing to change');
    expect(same.derivation).toBeNull();
    expect(same.answer).toContain('none of them new. The grammar does not generate abb.');
  });

  it('keeps the language of random grammars, one step per letter', () => {
    let seed = 11;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    const all = words('ab', 5);
    let tested = 0;
    for (let t = 0; t < 400 && tested < 80; t++) {
      const vars = ['S', 'A', 'B'].slice(0, 2 + rnd(2));
      const text = vars
        .map((v) => {
          const bodies = Array.from({ length: 1 + rnd(3) }, () => Array.from({ length: 1 + rnd(3) }, () => ['a', 'b', ...vars, ...vars][rnd(2 + 2 * vars.length)]).join(''));
          return `${v} -> ${bodies.join(' | ')}`;
        })
        .join('\n');
      const p = parseGreibach(text, 'a');
      if (!p.values) continue;
      tested++;
      for (const w of all) {
        const r = solveGreibach({ ...p.values, word: w });
        if (w === 'a') expect(isGreibach(r.rules), text).toBe(true);
        expect(r.derivation !== null, `${text} / ${w}`).toBe(member(p.values.rules, 'S', w));
        if (r.derivation) {
          expect(r.derivation).toHaveLength(w.length);
          expect(r.derivation.at(-1)).toMatchObject({ done: w, rest: [] });
        }
      }
    }
    expect(tested).toBeGreaterThanOrEqual(40);
  });

  it('explains mistakes', () => {
    const e = (g: string, w = 'a') => parseGreibach(g, w).error;
    expect(e('')).toContain('Type the grammar');
    expect(e('S -> aS | ε')).toBe('S → ε is an ε-rule. Remove ε-rules first; the Chomsky normal form lab shows how.');
    expect(e('S -> A\nA -> a')).toBe('S → A is a unit rule. Remove unit rules first; the Chomsky normal form lab shows how.');
    expect(e('S -> aA | a\nA -> aA')).toBe('A can never become a string of terminals. Give it a rule that ends, or leave it out.');
    expect(e('S -> a', 'A!')).toBe('Type a word of 1 to 8 small letters or digits to derive.');
    expect(e('S -> a', 'aaaaaaaaa')).toContain('1 to 8');
    expect(e('A -> a\nB -> b\nC -> c\nD -> d\nE -> e\nF -> f')).toBe('Use at most 5 variables.');
    expect(e('S -> a | b | c | d | e | f | g | h | i | j | k | l | m')).toBe('Use at most 12 alternatives in all.');
    expect(e('S -> AB | BA | a\nA -> SB | BS | a\nB -> SA | AS | b')).toBe('This grammar grows past 80 rules. Try a smaller one, or write the variables in another order.');
  });
});
