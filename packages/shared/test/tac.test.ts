import { describe, expect, it } from 'vitest';
import { parseTac, runTac, solveTac } from '../src/tac';

const run = (text: string, reuse = false) => {
  const p = parseTac(text, reuse);
  if (!p.values) throw new Error(p.error);
  return solveTac(p.values);
};

describe('Three-address code', () => {
  it('the textbook a = b * -c + b * -c as quadruples and triples', () => {
    const r = run('a = b * -c + b * -c');
    expect(r.instrs.map((i) => i.text)).toEqual(['t1 = minus c', 't2 = b * t1', 't3 = minus c', 't4 = b * t3', 't5 = t2 + t4', 'a = t5']);
    expect(r.instrs.map((i) => [i.op, i.arg1, i.arg2, i.result])).toEqual([
      ['minus', 'c', '', 't1'],
      ['*', 'b', 't1', 't2'],
      ['minus', 'c', '', 't3'],
      ['*', 'b', 't3', 't4'],
      ['+', 't2', 't4', 't5'],
      ['=', 't5', '', 'a'],
    ]);
    expect(r.instrs.map((i) => [i.triple.op, i.triple.arg1, i.triple.arg2])).toEqual([
      ['minus', 'c', ''],
      ['*', 'b', '(0)'],
      ['minus', 'c', ''],
      ['*', 'b', '(2)'],
      ['+', '(1)', '(3)'],
      ['=', 'a', '(4)'],
    ]);
    expect(r.answer).toBe('6 instructions using 5 temporaries.');
  });

  it('reusing common subexpressions computes b * -c once', () => {
    const r = run('a = b * -c + b * -c', true);
    expect(r.instrs.map((i) => i.text)).toEqual(['t1 = minus c', 't2 = b * t1', 't3 = t2 + t2', 'a = t3']);
    expect(r.instrs[2]!.triple).toEqual({ op: '+', arg1: '(1)', arg2: '(1)' });
    expect(r.reusedCount).toBe(1);
    expect(r.tree.filter((n) => n.reused).map((n) => n.label)).toEqual(['×']);
    expect(r.tree.filter((n) => n.inReused).map((n) => n.label)).toEqual(['b', '−', 'c']);
    expect(r.answer).toBe('4 instructions using 3 temporaries. 1 repeated subexpression was reused.');
    expect(run('x = a + b', true).answer).toBe('2 instructions using 1 temporary. No subexpression repeats, so reuse saves nothing.');
  });

  it('precedence, left associativity and brackets', () => {
    expect(run('a - b - c').instrs.map((i) => i.text)).toEqual(['t1 = a - b', 't2 = t1 - c']);
    expect(run('a - (b - c)').instrs.map((i) => i.text)).toEqual(['t1 = b - c', 't2 = a - t1']);
    expect(run('x = (a + b) * (c − d) / 2').instrs.map((i) => i.text)).toEqual(['t1 = a + b', 't2 = c - d', 't3 = t1 * t2', 't4 = t3 / 2', 'x = t4']);
    expect(run('y = z').instrs.map((i) => i.text)).toEqual(['y = z']);
    expect(run('y = z').answer).toBe('1 instruction using 0 temporaries.');
  });

  it('the code computes the same value as the expression, with and without reuse, on random inputs', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const names = ['a', 'b', 'c'];
    const gen = (d: number): string => {
      if (d === 0 || rnd() < 0.25) return rnd() < 0.8 ? names[Math.floor(rnd() * 3)]! : String(1 + Math.floor(rnd() * 9));
      const k = rnd();
      if (k < 0.15) return `-${gen(d - 1)}`;
      if (k < 0.3) return `(${gen(d - 1)})`;
      return `${gen(d - 1)} ${'+-*/'[Math.floor(rnd() * 4)]} ${gen(d - 1)}`;
    };
    let checked = 0;
    for (let t = 0; t < 300; t++) {
      const text = gen(3);
      const p = parseTac(`r = ${text}`, false);
      if (!p.values) continue;
      const vals = { a: 2 + Math.floor(rnd() * 7), b: -3 - Math.floor(rnd() * 5), c: 1.5 + Math.floor(rnd() * 4) };
      // Independent reference: the host language evaluates the same expression (test only).
      const expected = new Function('a', 'b', 'c', `return ${text.replace(/--/g, '- -')};`)(vals.a, vals.b, vals.c) as number;
      const plain = solveTac(p.values);
      const shared = solveTac({ ...p.values, reuse: true });
      const close = (x: number) => (Number.isFinite(expected) ? expect(x).toBeCloseTo(expected, 9) : expect(Number.isFinite(x)).toBe(false));
      close(runTac(plain, vals));
      close(runTac(shared, vals));
      expect(shared.instrs.length).toBeLessThanOrEqual(plain.instrs.length);
      expect(plain.temps).toBe(plain.instrs.filter((i) => i.op !== '=').length);
      checked++;
    }
    expect(checked).toBeGreaterThan(250);
  });

  it('clear mistakes', () => {
    expect(parseTac('', false).error).toBe('Type an expression or an assignment such as a = b * -c + b * -c.');
    expect(parseTac('a + $', false).error).toBe('"$" is not allowed: use names, numbers, + − * / and brackets.');
    expect(parseTac('a + b = c', false).error).toBe('The left side of = must be a single name, such as x = a + b.');
    expect(parseTac('x =', false).error).toBe('Something is missing after "=".');
    expect(parseTac('x = a +', false).error).toBe('Something is missing after "+".');
    expect(parseTac('(a + b', false).error).toBe('A bracket is opened but never closed.');
    expect(parseTac('a + b)', false).error).toBe('There is a ")" with no "(" before it.');
    expect(parseTac('a + ()', false).error).toBe('There is a ")" with no "(" before it, or an empty pair of brackets.');
    expect(parseTac('x = a = b', false).error).toBe('"=" can only come once, straight after the name being assigned.');
    expect(parseTac('a b', false).error).toBe('"b" cannot follow what comes before it: put an operator between two names or numbers.');
    expect(parseTac('a * / b', false).error).toBe('"/" needs a name, number or bracket before it.');
    expect(parseTac('a+a+a+a+a+a+a+a+a+a+a+a', false).error).toBe('Use at most 10 operators, so the tree stays readable.');
    expect(parseTac('x', false).error).toBe('A single name or number needs no code: add an operator or an assignment.');
  });
});
