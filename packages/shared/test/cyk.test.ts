import { describe, expect, it } from 'vitest';
import { cyk, parseCnf, parseCykInput, type CnfGrammar } from '../src/cyk';

const CLASSIC = 'S -> AB | BC\nA -> BA | a\nB -> CC | b\nC -> AB | a';
const g = (text: string) => parseCnf(text).grammar!;
const cells = (r: ReturnType<typeof cyk>, len: number) => r.rows[len - 1]!.map((c) => c.variables.join(''));

describe('CYK algorithm', () => {
  it('the classic table for baaba', () => {
    const r = cyk(g(CLASSIC), 'baaba');
    expect(cells(r, 1)).toEqual(['B', 'AC', 'AC', 'B', 'AC']);
    expect(cells(r, 2)).toEqual(['SA', 'B', 'SC', 'SA']);
    expect(cells(r, 3)).toEqual(['', 'B', 'B']);
    expect(cells(r, 4)).toEqual(['', 'SAC']);
    expect(cells(r, 5)).toEqual(['SAC']);
    expect(r.accepted).toBe(true);
    expect(r.verdict).toBe('baaba is in the language: the start symbol S is in the top cell.');
    expect(r.rows[1]![0]!.reasons).toEqual(['S -> BC (b | a)', 'A -> BA (b | a)']);
    expect(r.rows[0]![1]!.reasons).toEqual(['A -> a', 'C -> a']);
    expect(r.rows[1]![0]!.substring).toBe('ba');
  });
  it('gives a leftmost derivation that ends in the string', () => {
    const r = cyk(g(CLASSIC), 'baaba');
    expect(r.derivation![0]).toBe('S');
    expect(r.derivation![r.derivation!.length - 1]).toBe('baaba');
    // A string of length n needs n − 1 pair rules and n terminal rules: 2n − 1 steps.
    expect(r.derivation).toHaveLength(10);
  });
  it('rejects a string and says what the top cell holds', () => {
    const r = cyk(g(CLASSIC), 'baa');
    expect(r.accepted).toBe(false);
    expect(r.derivation).toBeNull();
    expect(r.verdict).toBe('baa is not in the language: the top cell is empty, so it does not hold the start symbol S.');
    const b = cyk(g(CLASSIC), 'b');
    expect(b.verdict).toBe('b is not in the language: the top cell holds B but not the start symbol S.');
    const balanced = g('S -> AB | AC\nC -> SB\nA -> a\nB -> b');
    expect(cyk(balanced, 'aabb').accepted).toBe(true);
    expect(cyk(balanced, 'aaabbb').accepted).toBe(true);
    expect(cyk(balanced, 'aab').accepted).toBe(false);
    expect(cyk(balanced, 'abab').accepted).toBe(false);
    expect(cyk(balanced, 'aabb').derivation).toEqual(['S', 'AC', 'aC', 'aSB', 'aABB', 'aaBB', 'aabB', 'aabb']);
  });
  it('reads rules in several spellings and explains mistakes', () => {
    expect(parseCnf('S → AB; A ::= a; B -> b').grammar).toEqual<CnfGrammar>({
      start: 'S',
      variables: ['S', 'A', 'B'],
      pairs: [{ head: 'S', left: 'A', right: 'B' }],
      units: [{ head: 'A', terminal: 'a' }, { head: 'B', terminal: 'b' }],
    });
    expect(parseCnf('').error).toBe('Type the grammar, one rule per line, like S -> AB | a.');
    expect(parseCnf('S = AB').error).toBe('"S = AB" is not a rule. Write each rule as A -> BC | a, with one capital letter on the left.');
    expect(parseCnf('S -> ABC\nA -> a').error).toBe('S -> ABC is not in Chomsky normal form. Every rule must be two variables (A -> BC) or one terminal (A -> a).');
    expect(parseCnf('S -> aB\nB -> b').error).toBe('S -> aB is not in Chomsky normal form. Every rule must be two variables (A -> BC) or one terminal (A -> a).');
    expect(parseCnf('S -> AB | ε\nA -> a\nB -> b').error).toBe('S -> ε is not allowed here. In Chomsky normal form every rule is A -> BC or A -> a.');
    expect(parseCnf('S -> AB |\nA -> a\nB -> b').error).toBe('A rule for S has an empty alternative.');
    expect(parseCnf('S -> AB\nA -> a').error).toBe('B is used on the right of a rule but has no rule of its own.');
    const gr = g(CLASSIC);
    expect(parseCykInput(' b a a ', gr).input).toBe('baa');
    expect(parseCykInput('', gr).error).toContain('Type the string to test');
    expect(parseCykInput('bac', gr).error).toBe('c is not a terminal of this grammar, so the string cannot be generated.');
    expect(parseCykInput('ababababa', gr).error).toBe('Use a string of at most 8 symbols.');
  });
  it('random grammars and strings agree with a top-down search, and every derivation is valid', () => {
    let seed = 9;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    const V = ['S', 'A', 'B', 'C'];
    for (let t = 0; t < 150; t++) {
      const lines = V.map((v) => {
        const alts = Array.from({ length: 1 + rnd(2) }, () => V[rnd(4)]! + V[rnd(4)]!);
        alts.push(rnd(2) ? 'a' : 'b');
        return `${v} -> ${alts.join(' | ')}`;
      });
      const gr = g(lines.join('\n'));
      const memo = new Map<string, boolean>();
      const derives = (v: string, s: string): boolean => {
        const key = `${v}:${s}`;
        if (memo.has(key)) return memo.get(key)!;
        let ok = false;
        if (s.length === 1) ok = gr.units.some((u) => u.head === v && u.terminal === s);
        else for (const p of gr.pairs) {
          if (p.head !== v) continue;
          for (let k = 1; k < s.length && !ok; k++) ok = derives(p.left, s.slice(0, k)) && derives(p.right, s.slice(k));
          if (ok) break;
        }
        memo.set(key, ok);
        return ok;
      };
      for (let k = 0; k < 6; k++) {
        const s = Array.from({ length: 1 + rnd(6) }, () => (rnd(2) ? 'a' : 'b')).join('');
        const r = cyk(gr, s);
        expect(r.accepted).toBe(derives('S', s));
        for (const row of r.rows) for (const cell of row) for (const v of V) expect(cell.variables.includes(v)).toBe(derives(v, cell.substring));
        if (r.derivation) {
          expect(r.derivation[r.derivation.length - 1]).toBe(s);
          expect(r.derivation).toHaveLength(2 * s.length);
          for (let i = 1; i < r.derivation.length; i++) {
            const [before, after] = [r.derivation[i - 1]!, r.derivation[i]!];
            const at = [...before].findIndex((ch) => /[A-Z]/.test(ch));
            const grow = after.length - before.length;
            const put = after.slice(at, at + 1 + grow);
            expect(before.slice(0, at)).toBe(after.slice(0, at));
            expect(before.slice(at + 1)).toBe(after.slice(at + 1 + grow));
            const head = before[at]!;
            expect(grow === 0 ? gr.units.some((u) => u.head === head && u.terminal === put) : gr.pairs.some((p) => p.head === head && p.left + p.right === put)).toBe(true);
          }
        }
      }
    }
  });
});
