import { describe, expect, it } from 'vitest';
import { infixToPostfix, infixTokens } from '../src/exprlab';
import { parseRecDesc, solveRecDesc } from '../src/recdesc';

const run = (text: string) => {
  const p = parseRecDesc(text);
  if (!p.values) throw new Error(p.error);
  return solveRecDesc(p.values);
};

describe('Recursive-descent parsing', () => {
  it('a + b * c: precedence comes from the grammar', () => {
    const r = run('a + b * c');
    expect(r.ok).toBe(true);
    expect(r.postfix).toEqual(['a', 'b', 'c', '*', '+']);
    expect(r.answer).toBe('Accepted: 5 tokens, 11 procedure calls, call stack at most 5 deep. Postfix: a b c * +');
    expect(r.rows[0]!.note).toBe('E: next is “a”; use E → T E′.');
    expect(r.rows.map((x) => x.note)).toContain('E′: next is “+”; use E′ → + T E′.');
    expect(r.rows.at(-1)!.note).toBe('E has returned at the end of the input: accepted.');
  });

  it('brackets, left-to-right minus and division', () => {
    expect(run('(a + b) * c').postfix.join(' ')).toBe('a b + c *');
    expect(run('a - b - c').postfix.join(' ')).toBe('a b − c −');
    expect(run('8 / 4 / 2').postfix.join(' ')).toBe('8 4 / 2 /');
    expect(run('x').answer).toBe('Accepted: 1 token, 5 procedure calls, call stack at most 3 deep. Postfix: x');
  });

  it('syntax errors name the token and what was expected', () => {
    const a = run('a + * b');
    expect(a.ok).toBe(false);
    expect(a.answer).toBe('Rejected at token 3: F expects “(”, a name or a number but finds “*”.');
    expect(run('(a + b').answer).toBe('Rejected at the end: F expects “)” to close the bracket but finds the end.');
    expect(run('a b').answer).toBe('Rejected at token 2: the expression is complete before “b”, which is left over.');
    expect(run('a +').answer).toBe('Rejected at the end: F expects “(”, a name or a number but finds the end.');
    expect(run(')').errorAt).toBe(1);
  });

  it('agrees with the shunting-yard algorithm on random expressions, and the stack depth is consistent', () => {
    let seed = 3;
    const rnd = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
    const gen = (d: number): string => {
      const k = d > 3 ? 0 : rnd(4);
      if (k === 0) return 'abcxyz'[rnd(6)]!;
      if (k === 1) return `(${gen(d + 1)})`;
      return `${gen(d + 1)} ${'+-*/'[rnd(4)]} ${gen(d + 1)}`;
    };
    for (let t = 0; t < 300; t++) {
      const text = gen(0);
      const r = run(text);
      expect(r.ok).toBe(true);
      const want = infixToPostfix(infixTokens(text).tokens!).postfix.map((x) => (x === '-' ? '−' : x));
      expect(r.postfix).toEqual(want);
      for (const row of r.rows) expect(row.depth).toBe(row.stack.length);
      expect(Math.max(...r.rows.map((x) => x.depth))).toBe(r.maxDepth);
    }
  });

  it('random token strings never crash: accepted exactly when well formed', () => {
    let seed = 9;
    const rnd = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
    const wellFormed = (ts: string[]) => {
      // Brackets balanced, and the string alternates operand / operator outside brackets.
      let depth = 0;
      let wantOperand = true;
      for (const t of ts) {
        if (t === '(') {
          if (!wantOperand) return false;
          depth++;
        } else if (t === ')') {
          if (wantOperand || depth === 0) return false;
          depth--;
        } else if (t === 'a') {
          if (!wantOperand) return false;
          wantOperand = false;
        } else {
          if (wantOperand) return false;
          wantOperand = true;
        }
      }
      return depth === 0 && !wantOperand;
    };
    for (let t = 0; t < 2000; t++) {
      const ts = Array.from({ length: 1 + rnd(7) }, () => ['a', '+', '*', '(', ')'][rnd(5)]!);
      expect(run(ts.join(' ')).ok).toBe(wellFormed(ts));
    }
  });

  it('clear mistakes', () => {
    expect(parseRecDesc('  ').error).toBe('Type an expression, such as a + b * c.');
    expect(parseRecDesc('a % b').error).toBe('"%" cannot appear in an expression. Use names, numbers, + − * / and brackets.');
    expect(parseRecDesc('1.2.3').error).toBe('"1.2.3" is not a number.');
    expect(parseRecDesc(Array(16).fill('a').join(' + ')).error).toBe('Use at most 30 tokens.');
  });
});
