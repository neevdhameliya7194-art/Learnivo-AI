import { describe, expect, it } from 'vitest';
import { parseSethi, runSethi, sethiLabel, solveSethi, type SuNode } from '../src/sethiullman';

const run = (e: string, r: string) => {
  const p = parseSethi(e, r);
  if (!p.values) throw new Error(p.error);
  return solveSethi(p.values);
};
const code = (x: ReturnType<typeof solveSethi>) => x.code.map((c) => c.text);
const evalTree = (n: SuNode, v: Record<string, number>): number => {
  if (n.kind === 'leaf') return n.name.startsWith('#') ? Number(n.name.slice(1)) : v[n.name]!;
  const a = evalTree(n.left, v);
  const b = evalTree(n.right, v);
  return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : a / b;
};

describe('Sethi–Ullman labelling and code generation', () => {
  it('labels and code for (a − b) − (e − (c + d)) with two registers', () => {
    const r = run('(a - b) - (e - (c + d))', '2');
    expect(r.nodes.map((n) => `${n.text}${n.label}`)).toEqual(['-2', '-1', 'a1', 'b0', '-2', 'e1', '+1', 'c1', 'd0']);
    expect(code(r)).toEqual(['MOV e, R1', 'MOV c, R0', 'ADD d, R0', 'SUB R0, R1', 'MOV a, R0', 'SUB b, R0', 'SUB R1, R0']);
    expect(r.answer).toBe("The root's label is 2, so 2 registers evaluate it with no stores: 7 instructions with 2 available.");
  });

  it('spills to temporaries when there are too few registers', () => {
    const r = run('(a - b) - (e - (c + d))', '1');
    expect(code(r)).toEqual(['MOV c, R0', 'ADD d, R0', 'MOV R0, T0', 'MOV e, R0', 'SUB T0, R0', 'MOV R0, T0', 'MOV a, R0', 'SUB b, R0', 'SUB T0, R0']);
    expect(r.answer).toBe("The root's label is 2, more than the 1 available, so the code spills: 9 instructions including 2 stores to a temporary.");
  });

  it('a balanced tree of four sums needs 3 registers', () => {
    const r3 = run('(a + b) * (c + d) - (e + f) * (g + h)', '3');
    expect([r3.need, r3.stores, r3.used, r3.code.length]).toEqual([3, 0, 3, 11]);
    const r2 = run('(a + b) * (c + d) - (e + f) * (g + h)', '2');
    expect([r2.stores, r2.used, r2.code.length]).toEqual([1, 2, 12]);
  });

  it('a single name, numbers and precedence', () => {
    expect(run('a', '2').answer).toBe("The root's label is 1, so 1 register evaluates it with no stores: 1 instruction with 2 available.");
    const r = run('a + b * 2', '2');
    expect(r.input.expr).toBe('a + (b * #2)');
    expect(code(r)).toEqual(['MOV a, R0', 'MOV b, R1', 'MUL #2, R1', 'ADD R1, R0']);
  });

  it('the code computes the expression, never uses more registers than allowed, and stores only when labels exceed r (random trees)', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const names = 'abcdefgh'.split('');
    const build = (d: number): string => (d === 0 || rnd() < 0.25 ? names[Math.floor(rnd() * 8)]! : `(${build(d - 1)} ${'+-*'[Math.floor(rnd() * 3)]} ${build(d - 1)})`);
    for (let t = 0; t < 120; t++) {
      const e = build(4);
      const regs = 1 + Math.floor(rnd() * 4);
      const r = run(e, String(regs));
      const v = Object.fromEntries(names.map((n, i) => [n, (i * 7 + t) % 11 - 4]));
      expect(runSethi(r.code, v)).toBe(evalTree(r.input.tree, v));
      expect(r.used).toBeLessThanOrEqual(regs);
      expect(r.need).toBe(sethiLabel(r.input.tree));
      if (r.need <= regs) {
        expect(r.stores).toBe(0);
        expect(r.used).toBe(r.need);
      } else expect(r.stores).toBeGreaterThan(0);
      // One load per leftmost-path leaf, one instruction per operator, plus a store for each spill.
      const ops = (e.match(/[-+*]/g) ?? []).length;
      const loads = r.code.filter((c) => /^MOV [a-z#]/.test(c.text)).length;
      expect(r.code.length).toBe(ops + loads + r.stores);
    }
  });

  it('clear mistakes', () => {
    expect(parseSethi('a + b', '9').error).toBe('Use 1 to 8 registers.');
    expect(parseSethi('  ', '2').error).toBe('Type an expression such as (a - b) - (e - (c + d)).');
    expect(parseSethi('a % b', '2').error).toBe('"%" is not allowed. Use names, whole numbers, + − * / and brackets.');
    expect(parseSethi(Array.from({ length: 17 }, (_, i) => `x${i}`).join(' + '), '2').error).toBe('Use at most 15 operators.');
    expect(parseSethi('a +', '2').error).toBe('The expression ends too early: an operand is missing.');
    expect(parseSethi('(a + b', '2').error).toBe('A bracket is not closed.');
    expect(parseSethi('-a + b', '2').error).toBe('Unary + and − are not supported: write 0 - x instead of −x.');
    expect(parseSethi('a + * b', '2').error).toBe('"*" cannot start an operand.');
    expect(parseSethi('a + b)', '2').error).toBe('There is a ) with no ( before it.');
    expect(parseSethi('a b', '2').error).toBe('"b" is out of place: an operator is missing before it.');
  });
});
