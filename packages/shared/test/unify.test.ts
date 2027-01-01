import { describe, expect, it } from 'vitest';
import { parseUnify, showTerm, solveUnify, type UnifyTerm } from '../src/unify';

const run = (a: string, b: string) => {
  const p = parseUnify(a, b);
  if (!p.values) throw new Error(p.error);
  return p.values;
};

const vars = ['X', 'Y', 'Z'];
const apply = (t: UnifyTerm, s: Map<string, UnifyTerm>): UnifyTerm => s.get(t.name) ?? { name: t.name, args: t.args.map((a) => apply(a, s)) };

describe('unification', () => {
  it('textbook pairs', () => {
    expect(run('f(X, g(Y))', 'f(h(Y), g(a))').answer).toBe('They unify with X = h(a), Y = a.');
    expect(run('p(X, X)', 'p(a, b)').answer).toBe('They do not unify: a and b are different.');
    expect(run('X', 'f(X)').answer).toBe('They do not unify: X would have to be f(X), which contains X itself.');
    expect(run('f(X, Y)', 'f(Y, g(X))').outcome).toBe('occurs');
    expect(run('f(a)', 'f(a, b)').answer).toBe('They do not unify: f has 1 argument on one side and 2 on the other.');
    expect(run('f(a)', ' f( a ) ').answer).toBe('They are already the same term.');
    expect(run('f(a, X)', 'f(X, a)').steps.map((s) => s.rule)).toEqual(['split', 'turn', 'same', 'done']);
  });

  it('types: map applied to a function, and arrows that group to the right', () => {
    const r = run('(A -> B) -> list(A) -> list(B)', '(int -> bool) -> C');
    expect(r.answer).toBe('They unify with A = int, B = bool, C = list(int) → list(bool).');
    expect(r.common).toBe('(int → bool) → list(int) → list(bool)');
    expect(run('A -> B -> C', 'A -> (B -> C)').answer).toBe('They are already the same term.');
    expect(run('int', 'A -> A').answer).toBe('They do not unify: int and a function type are different.');
    // Self-application x x has no simple type.
    expect(run('A', 'A -> B').outcome).toBe('occurs');
  });

  it('agrees with a search over all small ground terms, and the answer is the most general', () => {
    let seed = 11;
    const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    const term = (d: number): UnifyTerm => {
      const k = int(d > 0 ? 6 : 4);
      if (k < 2) return { name: vars[int(3)]!, args: [] };
      if (k < 4) return { name: 'ab'[int(2)]!, args: [] };
      return k === 4 ? { name: 'g', args: [term(d - 1)] } : { name: 'f', args: [term(d - 1), term(d - 1)] };
    };
    const leaf: UnifyTerm[] = [{ name: 'a', args: [] }, { name: 'b', args: [] }];
    const grow = (from: UnifyTerm[]): UnifyTerm[] => [...leaf, ...from.map((x) => ({ name: 'g', args: [x] })), ...from.flatMap((x) => from.map((y) => ({ name: 'f', args: [x, y] })))];
    const ground = grow(leaf);
    const seen = { unify: 0, clash: 0, occurs: 0 };
    for (let n = 0; n < 400; n++) {
      const [a, b] = [term(2), term(2)];
      const r = solveUnify(a, b)!;
      seen[r.outcome]++;
      // Every ground substitution that makes the terms equal must be a case of the answer.
      let any = false;
      for (const x of ground)
        for (const y of ground)
          for (const z of ground) {
            const s = new Map([['X', x], ['Y', y], ['Z', z]]);
            if (showTerm(apply(a, s)) !== showTerm(apply(b, s))) continue;
            any = true;
            for (const [v, t] of r.bindings) {
              const u = run(t, 'a').input.a;
              if (showTerm(apply(u, s)) !== showTerm(s.get(v)!)) throw new Error(`not general: ${showTerm(a)} / ${showTerm(b)}`);
            }
          }
      if (any) expect(r.outcome).toBe('unify');
      if (r.outcome === 'unify') {
        const s = new Map(r.bindings.map(([v, t]) => [v, run(t, 'a').input.a]));
        expect(showTerm(apply(a, s))).toBe(r.common);
        expect(showTerm(apply(b, s))).toBe(r.common);
        for (const [, t] of r.bindings) for (const [v] of r.bindings) expect(t).not.toContain(v);
      }
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(5);
  });

  it('mistakes', () => {
    const e = (a: string, b = 'a') => parseUnify(a, b).error;
    expect(e(' ')).toBe('Type two terms, such as f(X, b) and f(a, Y).');
    expect(e('f(a')).toBe('First term: A “)” is missing at the end.');
    expect(e('f(a,')).toBe('First term: A term is missing at the end.');
    expect(e('f(a b)')).toBe('First term: Expected “)” but found “b”.');
    expect(e('a', 'f()')).toBe('Second term: “)” cannot start a term.');
    expect(e('a)')).toBe('First term: “)” comes after the end of the term.');
    expect(e('F(a)')).toBe('First term: F is a variable (capital letter), so it cannot have arguments.');
    expect(e('abcdefg')).toBe('First term: The name “abcdefg” is too long; use at most 6 characters.');
    expect(e(`f(${Array(24).fill('a').join(',')})`)).toBe('First term: Use at most 24 names and arrows in one term.');
    expect(e('a'.repeat(401))).toBe('First term: The term is too long.');
    // Nine doublings: X9 would have 1023 names.
    const a = 'f(X1,X2,X3,X4,X5,X6,X7,g(X7,X7),g(X8,X8))';
    const b = 'f(g(X0,X0),g(X1,X1),g(X2,X2),g(X3,X3),g(X4,X4),g(X5,X5),g(X6,X6),X8,X9)';
    expect(e(a, b)).toBe('The answer grows too large to show. Use fewer repeated variables.');
  });
});
