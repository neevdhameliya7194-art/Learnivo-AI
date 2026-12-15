import { describe, expect, it } from 'vitest';
import { ADDR_KINDS, parseAddrCode, runAddrProgram, solveAddrCode, type AddrNode } from '../src/addrcode';

const run = (text: string) => {
  const p = parseAddrCode(text);
  if (!p.values) throw new Error(p.error);
  return solveAddrCode(p.values);
};
const code = (r: ReturnType<typeof run>, k: (typeof ADDR_KINDS)[number]) => r.programs[k].code.map((c) => c.text);

describe('Zero- to three-address programs', () => {
  it('X = (A + B) * (C + D), as in Mano’s textbook', () => {
    const r = run('X = (A + B) * (C + D)');
    expect(r.answer).toBe('Instructions: three-address 3, two-address 6, one-address 7, zero-address 8, load/store 8.');
    expect(code(r, 'three')).toEqual(['ADD R1, A, B', 'ADD R2, C, D', 'MUL X, R1, R2']);
    expect(code(r, 'two')).toEqual(['MOV R1, A', 'ADD R1, B', 'MOV R2, C', 'ADD R2, D', 'MUL R1, R2', 'MOV X, R1']);
    expect(code(r, 'one')).toEqual(['LOAD A', 'ADD B', 'STORE T1', 'LOAD C', 'ADD D', 'MUL T1', 'STORE X']);
    expect(code(r, 'zero')).toEqual(['PUSH A', 'PUSH B', 'ADD', 'PUSH C', 'PUSH D', 'ADD', 'MUL', 'POP X']);
    expect(code(r, 'risc')).toEqual(['LOAD R1, A', 'LOAD R2, B', 'ADD R1, R1, R2', 'LOAD R2, C', 'LOAD R3, D', 'ADD R2, R2, R3', 'MUL R1, R1, R2', 'STORE X, R1']);
    expect(ADDR_KINDS.map((k) => r.programs[k].memRefs)).toEqual([5, 5, 7, 5, 5]);
    expect(r.programs.zero.code[6]!.effect).toBe('pop (C + D) and (A + B), push (A + B) * (C + D)');
    expect(r.programs.zero.code[5]!.stack).toEqual(['A + B', 'C + D']);
    expect(r.postfix).toBe('A B + C D + *');
  });

  it('keeps the order of − and ÷ right on the accumulator and the stack', () => {
    const r = run('Y = A - (B - C) * D');
    expect(code(r, 'one')).toEqual(['LOAD B', 'SUB C', 'MUL D', 'STORE T1', 'LOAD A', 'SUB T1', 'STORE Y']);
    expect(code(r, 'three')).toEqual(['SUB R1, B, C', 'MUL R1, R1, D', 'SUB Y, A, R1']);
    expect(r.input.text).toBe('Y = A - (B - C) * D');
    // A commutative operation with a single variable on the left needs no temporary.
    expect(code(run('X = A * (B + C)'), 'one')).toEqual(['LOAD B', 'ADD C', 'MUL A', 'STORE X']);
    expect(run('X = A - B - C').input.text).toBe('X = A - B - C');
    expect(run('X = A - (B - C)').input.text).toBe('X = A - (B - C)');
  });

  it('a plain copy, and the most registers or stack cells in use', () => {
    const r = run('X = A');
    expect(code(r, 'three')).toEqual(['MOV X, A']);
    expect(ADDR_KINDS.map((k) => r.programs[k].instructions)).toEqual([1, 2, 2, 2, 2]);
    const z = run('Z = (A + B * C) / (D - E * F)');
    expect(z.programs.zero.registers).toBe(4);
    expect(z.programs.one.temps).toBe(1);
  });

  it('every program computes the same value as the expression, on random expressions and values', () => {
    let seed = 23;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const vars = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const build = (n: number): AddrNode => {
      if (n === 1) return { k: 'var', name: vars[Math.floor(rnd() * vars.length)]! };
      const left = 1 + Math.floor(rnd() * (n - 1));
      return { k: 'op', op: (['+', '-', '*', '/'] as const)[Math.floor(rnd() * 4)]!, l: build(left), r: build(n - left) };
    };
    const value = (n: AddrNode, m: Record<string, number>): number => {
      if (n.k === 'var') return m[n.name]!;
      const [a, b] = [value(n.l, m), value(n.r, m)];
      return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : a / b;
    };
    const show = (n: AddrNode): string => (n.k === 'var' ? n.name : `(${show(n.l)} ${n.op} ${show(n.r)})`);
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 8);
      const tree = build(n);
      const r = run(`X = ${show(tree)}`);
      const memory = Object.fromEntries(vars.map((v) => [v, 1 + Math.floor(rnd() * 9)]));
      const want = value(tree, memory);
      for (const k of ADDR_KINDS) {
        const out = runAddrProgram(r.programs[k], memory);
        expect(out.X).toBeCloseTo(want, 9);
        // The operands are never overwritten.
        for (const v of vars) expect(out[v]).toBe(memory[v]);
      }
      // Stack and load/store machines read each operand once and write the answer once.
      expect(r.programs.zero.memRefs).toBe(n + 1);
      expect(r.programs.risc.memRefs).toBe(n + 1);
      expect(r.programs.zero.instructions).toBe(2 * n);
      expect(r.programs.three.instructions).toBe(Math.max(1, n - 1));
      // Re-reading the tidied text gives the same tree.
      expect(run(r.input.text).postfix).toBe(r.postfix);
    }
  });

  it('clear mistakes', () => {
    expect(parseAddrCode('').error).toBe('Type an assignment such as X = (A + B) * (C + D).');
    expect(parseAddrCode('A + B').error).toBe('Write exactly one = sign, with the variable to store on its left: X = (A + B) * (C + D).');
    expect(parseAddrCode('X + 1 = A').error).toBe('"X + 1" cannot be stored to. Put one variable name (a letter, then up to 3 letters or digits) left of =.');
    expect(parseAddrCode('R1 = A').error).toBe('"R1" looks like a register or a temporary cell. Choose other names: R1, R2… are registers and T1, T2… temporary cells here.');
    expect(parseAddrCode('X = T2 + A').error).toBe('"T2" looks like a register or a temporary cell. Choose other names: R1, R2… are registers and T1, T2… temporary cells here.');
    expect(parseAddrCode('X = ').error).toBe('Type an expression after the = sign.');
    expect(parseAddrCode('X = A +').error).toBe('The expression ends too soon: an operand is missing at the end.');
    expect(parseAddrCode('X = (A + B').error).toBe('A bracket is opened but never closed.');
    expect(parseAddrCode('X = A + B)').error).toBe('There is a closing bracket without an opening one.');
    expect(parseAddrCode('X = A B').error).toBe('"B" is not expected here: an operator should come between two operands.');
    expect(parseAddrCode('X = A + 2').error).toBe('"2" is a number. Give constants a name (such as K) so every operand is in memory.');
    expect(parseAddrCode('X = -A').error).toBe('A sign in front of an operand (unary minus) is not supported. Write it as a subtraction, such as (Z - A).');
    expect(parseAddrCode('X = A + LONGER').error).toBe('"LONGER" is too long. Variable names have up to 4 letters or digits.');
    expect(parseAddrCode('X = A % B').error).toBe('"%" is not expected here: an operator should come between two operands.');
    expect(parseAddrCode('X = A+B+C+D+E+F+G+H+I').error).toBe('Use at most 8 operands.');
    expect(parseAddrCode('X = A × B − C ÷ D').values!.text).toBe('X = A * B - C / D');
  });
});
