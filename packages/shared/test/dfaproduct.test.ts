import { describe, expect, it } from 'vitest';
import { parseProduct, solveProduct, type ProductOp } from '../src/dfaproduct';

const run = (...a: Parameters<typeof parseProduct>) => {
  const p = parseProduct(...a);
  if (!p.values) throw new Error(p.error);
  return solveProduct(p.values);
};

const EVEN_A = 'start: E\naccept: E\nE a -> O\nE b -> E\nO a -> E\nO b -> O';
const ENDS_B = 'start: X\naccept: Y\nX a -> X\nX b -> Y\nY a -> X\nY b -> Y';
const AB3 = 'start: p0\naccept: p2\np0 a -> p1\np0 b -> p0\np1 a -> p1\np1 b -> p2\np2 a -> p2\np2 b -> p2';
const AB4 = 'start: s0\naccept: s2 s3\ns0 a -> s1\ns0 b -> s0\ns1 a -> s1\ns1 b -> s2\ns2 a -> s3\ns2 b -> s2\ns3 a -> s3\ns3 b -> s2';

describe('Product of two DFAs', () => {
  it('even number of a’s and ends in b: all four operations', () => {
    const and = run(EVEN_A, ENDS_B, 'and', 'abab');
    expect(and.states.map((s) => s.name)).toEqual(['(E, X)', '(O, X)', '(E, Y)', '(O, Y)']);
    expect(and.states.filter((s) => s.accept).map((s) => s.name)).toEqual(['(E, Y)']);
    expect(and.shortest).toEqual(['b']);
    expect(and.answer).toBe('A ∩ B: 4 reachable pairs of 4, 1 accepting; shortest accepted string b.');
    expect(and.run).toEqual({ states: ['(E, X)', '(O, X)', '(O, Y)', '(E, X)', '(E, Y)'], a: true, b: true, product: true });
    expect(and.lines[4]).toBe('Test abab: (E, X) → (O, X) → (O, Y) → (E, X) → (E, Y); A accepts, B accepts, so A ∩ B accepts');
    expect(run(EVEN_A, ENDS_B, 'or', '').shortest).toEqual([]);
    const minus = run(EVEN_A, ENDS_B, 'minus', '');
    expect(minus.states.filter((s) => s.accept).map((s) => s.name)).toEqual(['(E, X)']);
    expect(minus.answer).toBe('A − B: 4 reachable pairs of 4, 1 accepting; shortest accepted string ε.');
    expect(run(EVEN_A, ENDS_B, 'xor', '').states.filter((s) => s.accept).length).toBe(2);
  });

  it('a 3-state and a 4-state DFA for "contains ab" are equivalent', () => {
    const r = run(AB3, AB4, 'xor', '');
    expect(r.shortest).toBeNull();
    expect(r.answer).toBe('A ⊕ B accepts nothing, so A and B accept the same language (4 reachable pairs checked).');
    expect(r.lines[3]).toBe('No reachable pair accepts, so no string is in exactly one language: L(A) = L(B)');
    // Contains ab and has an even number of a's: aab.
    expect(run(AB3, EVEN_A, 'and', '').shortest).toEqual(['a', 'a', 'b']);
  });

  it('missing moves go to the dead state, and unreachable pairs are not built', () => {
    const onlyA = 'start: u\naccept: v\nu a -> v\nv a -> v';
    const r = run(onlyA, ENDS_B, 'and', 'ab');
    expect(r.statesA).toEqual(['u', 'v', '∅']);
    expect(r.alphabet).toEqual(['a', 'b']);
    expect(r.lines[0]).toBe('Alphabet {a, b}. A has 3 states and B has 2 (counting the dead state ∅ added for missing moves), so there are 3 × 2 = 6 possible pairs');
    expect(r.shortest).toBeNull();
    expect(r.answer).toBe('A ∩ B accepts nothing: no reachable pair of the 4 is accepting.');
    expect(r.run!.states).toEqual(['(u, X)', '(v, X)', '(∅, Y)']);
    expect(r.states.length).toBeLessThan(6);
  });

  it('random DFAs: the product agrees with running A and B, and emptiness matches brute force', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const dfa = (n: number) => {
      const lines = [`start: s0`, `accept: ${Array.from({ length: n }, (_, i) => (rnd() < 0.4 ? `s${i}` : '')).filter(Boolean).join(' ') || 'none'}`];
      const delta: Record<string, Record<string, string>> = {};
      for (let i = 0; i < n; i++)
        for (const x of ['a', 'b'])
          if (rnd() < 0.9) {
            const t = `s${Math.floor(rnd() * n)}`;
            lines.push(`s${i} ${x} -> ${t}`);
            (delta[`s${i}`] ??= {})[x] = t;
          }
      const acc = new Set(lines[1]!.slice(8).split(' '));
      const accepts = (w: string) => {
        let s: string | undefined = 's0';
        for (const x of w) s = s === undefined ? undefined : delta[s]?.[x];
        return s !== undefined && acc.has(s);
      };
      return { text: lines.join('\n'), accepts, ok: Object.keys(delta).length > 0 };
    };
    const words: string[] = [''];
    for (let len = 1; len <= 8; len++) for (let k = 0; k < 2 ** len; k++) words.push(k.toString(2).padStart(len, '0').replace(/0/g, 'a').replace(/1/g, 'b'));
    const ops: ProductOp[] = ['and', 'or', 'minus', 'xor'];
    let tried = 0;
    while (tried < 120) {
      const A = dfa(1 + Math.floor(rnd() * 4));
      const B = dfa(1 + Math.floor(rnd() * 4));
      const p = parseProduct(A.text, B.text, ops[tried % 4]!, '');
      if (!p.values || p.values.a.alphabet.length + p.values.b.alphabet.length < 2) continue;
      tried++;
      const r = solveProduct(p.values);
      const op = ops[(tried - 1) % 4]!;
      const want = (w: string) => {
        const a = A.accepts(w);
        const b = B.accepts(w);
        return op === 'and' ? a && b : op === 'or' ? a || b : op === 'minus' ? a && !b : a !== b;
      };
      const alpha = r.alphabet.join('');
      const usable = words.filter((w) => [...w].every((x) => alpha.includes(x)));
      for (const w of usable.slice(0, 120)) expect(solveProduct({ ...p.values, test: [...w] }).run!.product).toBe(want(w));
      // A shortest witness has length below the number of product states, so length 8 covers ≤ 25 pairs.
      const first = usable.find(want);
      if (r.shortest === null) expect(first).toBeUndefined();
      else {
        expect(want(r.shortest.join(''))).toBe(true);
        expect(r.shortest.length).toBe(first!.length);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseProduct('', ENDS_B, 'and', '').error).toBe('Automaton A: Type the transitions, one per line, for example "q0 a -> q1".');
    expect(parseProduct(EVEN_A, 'start: X\nX a -> X', 'and', '').error).toBe('Automaton B: Add a line with the accepting states, for example "accept: q2".');
    expect(parseProduct('start: p\naccept: q\np a -> p q', ENDS_B, 'and', '').error).toBe('Automaton A is an NFA: the product construction here needs DFAs. Convert it first in the Finite automata lab.');
    expect(parseProduct(EVEN_A, 'start: X\naccept: Y\nX eps -> Y\nX a -> X', 'and', '').error).toBe('Automaton B is an ε-NFA: the product construction here needs DFAs. Convert it first in the Finite automata lab.');
    expect(parseProduct('start: p\naccept: p\np a -> p\np b -> p\np c -> p\np d -> p', 'start: q\naccept: q\nq e -> q\nq f -> q\nq g -> q', 'and', '').error).toBe('Together A and B use more than 6 input symbols.');
    expect(parseProduct(EVEN_A, ENDS_B, 'and', 'abc').error).toBe('The test string uses "c", which is not in the alphabet {a, b}.');
    expect(parseProduct(EVEN_A, ENDS_B, 'and', 'a'.repeat(31)).error).toBe('Keep the test string to 30 symbols.');
  });
});
