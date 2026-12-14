import { describe, expect, it } from 'vitest';
import { parseStateMin, solveStateMin, type StateMinInput } from '../src/statemin';

const run = (t: string) => {
  const p = parseStateMin(t);
  if (!p.values) throw new Error(p.error);
  return solveStateMin(p.values);
};

const MANO = 'a a/0 b/0\nb c/0 d/0\nc a/0 d/0\nd e/0 f/1\ne a/0 f/1\nf g/0 f/1\ng a/0 f/1';

/** Equivalence by brute force: same outputs for every input string up to n symbols long. */
function bruteClasses(m: StateMinInput) {
  const n = m.rows.length;
  const k = m.rows[0]!.next.length;
  const trace = (s: number, word: number[]) => word.map((x) => {
    const o = m.rows[s]!.out[x]!;
    s = m.rows[s]!.next[x]!;
    return o;
  }).join('');
  const words: number[][] = [[]];
  for (let len = 1; len <= n; len++) for (const w of words.filter((x) => x.length === len - 1)) for (let x = 0; x < k; x++) words.push([...w, x]);
  const sig = (s: number) => words.map((w) => trace(s, w)).join('|');
  return new Set(Array.from({ length: n }, (_, s) => sig(s))).size;
}

describe('State reduction (partition method)', () => {
  it("Mano's seven-state table reduces to five", () => {
    const r = run(MANO);
    expect(r.blocks.length).toBe(5);
    expect(r.rounds.length).toBe(4);
    expect(r.pairs).toEqual(['d ≡ f', 'e ≡ g']);
    expect(r.answer).toBe('7 states reduce to 5: {a} {b} {c} {d, f} {e, g} (4 rounds).');
    expect(r.lines).toEqual([
      'P1: states with the same outputs for every input: {a, b, c} {d, e, f, g}',
      'P2: {a, b, c} and {d, e, f, g} split because their next states fall in different blocks of P1: {a} {b, c} {d, f} {e, g}',
      'P3: {b, c} splits because their next states fall in different blocks of P2: {a} {b} {c} {d, f} {e, g}',
      'P4: no block splits, so P4 = P3 and the states in each block are equivalent: {a} {b} {c} {d, f} {e, g}',
      'Keep the first state of each block: f → d; g → e',
    ]);
    expect(r.reduced.map((x) => `${x.name}: ${x.next.join(' ')} / ${x.out.join(' ')}`)).toEqual(['a: a b / 0 0', 'b: c d / 0 0', 'c: a d / 0 0', 'd: e d / 0 1', 'e: a d / 0 1']);
  });

  it('a machine already minimal, Moore-style outputs and colons', () => {
    const r = run('A: B/0, C/0\nB: A/1, C/1\nC: C/0, A/0');
    expect(r.blocks.length).toBe(3);
    expect(r.answer).toBe('No two states are equivalent: all 3 states are needed (3 rounds).');
  });

  it('everything equivalent collapses to one state in two rounds', () => {
    const r = run('p q/1 p/1\nq r/1 q/1\nr p/1 r/1');
    expect(r.answer).toBe('3 states reduce to 1: {p, q, r} (2 rounds).');
    expect(r.reduced).toEqual([{ name: 'p', members: ['p', 'q', 'r'], next: ['p', 'p'], out: ['1', '1'] }]);
  });

  it('random tables agree with brute-force checking of every input string', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 120; t++) {
      const n = 2 + Math.floor(rnd() * 6);
      const k = 1 + Math.floor(rnd() * 2);
      const text = Array.from({ length: n }, (_, i) => `s${i} ${Array.from({ length: k }, () => `s${Math.floor(rnd() * n)}/${rnd() < 0.7 ? 0 : 1}`).join(' ')}`).join('\n');
      const r = run(text);
      expect(r.blocks.length).toBe(bruteClasses(r.input));
      // The reduced table behaves like the original from every state.
      for (const [i, row] of r.input.rows.entries()) {
        const b = r.reduced[r.blockOf[i]!]!;
        expect(b.out).toEqual(row.out);
        expect(b.next).toEqual(row.next.map((j) => r.reduced[r.blockOf[j]!]!.name));
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseStateMin('a a/0 b/0').error).toBe('Type at least 2 states, one per line: state, then next/output for each input, such as "a a/0 b/0".');
    expect(parseStateMin(Array.from({ length: 13 }, (_, i) => `s${i} s0/0`).join('\n')).error).toBe('Use at most 12 states.');
    expect(parseStateMin('a-b a/0\nc a/0').error).toBe('"a-b" is not a state name. Use up to 6 letters or digits, such as a or S1.');
    expect(parseStateMin('a a/0\na a/1').error).toBe('State a is listed twice.');
    expect(parseStateMin('a\nb').error).toBe('Give 1 to 4 next/output entries after each state, one per input column.');
    expect(parseStateMin('a a/0 a/0 a/0 a/0 a/0\nb a/0 a/0 a/0 a/0 a/0').error).toBe('Give 1 to 4 next/output entries after each state, one per input column.');
    expect(parseStateMin('a a/0 b/0\nb a/0').error).toBe('State b has 1 entry, but the first state has 2. Give one next/output entry per input column.');
    expect(parseStateMin('a a0 b/0\nb a/0 b/0').error).toBe('"a0" (state a) should be next/output, such as b/0.');
    expect(parseStateMin('a a/0 z/0\nb a/0 b/0').error).toBe('State a goes to z, which is not in the table.');
  });
});
