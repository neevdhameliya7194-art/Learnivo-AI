import { describe, expect, it } from 'vitest';
import { parsePeephole, peepText, runPeephole, solvePeephole, type PeepLine } from '../src/peephole';

const run = (t: string) => {
  const p = parsePeephole(t);
  if (!p.values) throw new Error(p.error);
  return solvePeephole(p.values);
};

describe('Peephole optimisation', () => {
  it('the textbook kinds of change, pass by pass', () => {
    const r = run(['MOV a, R0', 'MOV R0, a', 'ADD #0, R0', 'MUL #8, R0', 'JMP L1', 'MOV b, R1', 'L1: JMP L2', 'L2: MOV R0, R0', 'HALT'].join('\n'));
    expect(r.changes.map((c) => [c.pass, c.rule, c.before, c.after])).toEqual([
      [1, 1, 'MOV R0, a', ''],
      [1, 3, 'ADD #0, R0', ''],
      [1, 4, 'MUL #8, R0', 'SHL #3, R0'],
      [1, 5, 'JMP L1', 'JMP L2'],
      [1, 7, 'MOV b, R1', ''],
      [1, 6, 'JMP L2', ''],
      [1, 2, 'MOV R0, R0', ''],
      [2, 6, 'JMP L2', ''],
      [2, 8, 'L1:', ''],
      [3, 8, 'L2:', ''],
    ]);
    expect(r.passes.map((p) => p.code.join(' | '))).toEqual(['MOV a, R0 | SHL #3, R0 | JMP L2 | L1: | L2: | HALT', 'MOV a, R0 | SHL #3, R0 | L2: | HALT', 'MOV a, R0 | SHL #3, R0 | HALT']);
    expect(r.output.map(peepText)).toEqual(['MOV a, R0', 'SHL #3, R0', 'HALT']);
    expect(r.before).toBe(9);
    expect(r.after).toBe(3);
    expect(r.answer).toBe('10 changes in 3 passes (redundant load/store × 1, self copy × 1, algebraic identity × 1, strength reduction × 1, jump chaining × 1, jump to the next line × 2, unreachable code × 1, unused label × 2) take the code from 9 to 3 instructions.');
  });

  it('the answer sentence and code that is already optimal', () => {
    const r = run('MOV a, R0\nADD b, R0\nMOV R0, c');
    expect(r.answer).toBe('No rule applies: the 3 instructions are already as short as these peephole rules can make them.');
    const s = run('MOV x, R1; MUL #1, R1; MOV R1, y');
    expect(s.answer).toBe('1 change in 1 pass (algebraic identity × 1) takes the code from 3 to 2 instructions.');
  });

  it('a label between two moves stops the redundant-store rule, and conditional jumps are chained', () => {
    const r = run('MOV a, R0\nL1: MOV R0, a\nJZ R0, L1\nJNZ R0, L3\nHALT\nL3: JMP L4\nL4: HALT');
    expect(r.changes.some((c) => c.rule === 1)).toBe(false);
    expect(r.changes.find((c) => c.rule === 5)).toMatchObject({ before: 'JNZ R0, L3', after: 'JNZ R0, L4' });
  });

  it('random forward-jumping programs compute the same results before and after', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]!;
    const ops = ['a', 'b', 'R0', 'R1'];
    for (let t = 0; t < 400; t++) {
      const n = 4 + Math.floor(rnd() * 10);
      const labels = Array.from({ length: n + 1 }, (_, i) => `L${i}`);
      const code: PeepLine[] = [];
      const used = new Set<number>();
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.4) {
          code.push({ op: 'LABEL', args: [labels[i]!] });
          used.add(i);
        }
        const k = rnd();
        const later = () => {
          const j = i + 1 + Math.floor(rnd() * (n - i));
          return j;
        };
        if (k < 0.15) {
          const j = later();
          code.push({ op: 'JMP', args: [labels[j]!] });
          used.add(-j - 1);
        } else if (k < 0.25) {
          const j = later();
          code.push({ op: pick(['JZ', 'JNZ'] as const), args: [pick(ops), labels[j]!] });
          used.add(-j - 1);
        } else if (k < 0.3) code.push({ op: 'HALT', args: [] });
        else {
          const op = pick(['MOV', 'MOV', 'ADD', 'SUB', 'MUL'] as const);
          const src = rnd() < 0.4 ? pick(['#0', '#1', '#2', '#4', '#3']) : pick(ops);
          code.push({ op, args: [src, pick(ops)] });
        }
      }
      // Define every label that some jump uses.
      for (let j = 0; j <= n; j++) if (used.has(-j - 1) && !used.has(j)) code.push({ op: 'LABEL', args: [labels[j]!] });
      const text = code.map(peepText).join('\n');
      const r = run(text);
      for (let s = 0; s < 4; s++) {
        const init = { a: Math.floor(rnd() * 5) - 2, b: Math.floor(rnd() * 5) - 2, R0: Math.floor(rnd() * 3), R1: Math.floor(rnd() * 3) };
        const want = runPeephole(r.input, init);
        expect(want).toBeDefined();
        expect(runPeephole(r.output, init)).toEqual(want);
      }
      expect(r.after).toBeLessThanOrEqual(r.before);
    }
  });

  it('clear mistakes', () => {
    expect(parsePeephole('  ').error).toBe('Type some code, one instruction per line, such as MOV a, R0.');
    expect(parsePeephole('LOAD a').error).toBe('Line 1: "LOAD a" is not an instruction. Use MOV, ADD, SUB, MUL, JMP, JZ, JNZ, HALT or a label such as L1:.');
    expect(parsePeephole('HALT 1').error).toBe('Line 1: HALT takes no operands.');
    expect(parsePeephole('JMP').error).toBe('Line 1: JMP needs one label, such as JMP L1.');
    expect(parsePeephole('JZ #1, L1').error).toBe('Line 1: JZ needs a register or variable and a label, such as JZ R0, L1.');
    expect(parsePeephole('MOV a').error).toBe('Line 1: MOV needs a source and a destination, such as MOV a, R0.');
    expect(parsePeephole('MOV R9, a').error).toBe('Line 1: "R9" is not a register (R0 to R7), a variable or a number such as #4.');
    expect(parsePeephole('MOV a, #3').error).toBe('Line 1: the destination "#3" must be a register or a variable.');
    expect(parsePeephole('L1: HALT\nL1: HALT').error).toBe('The label L1 is defined twice.');
    expect(parsePeephole('JMP L9').error).toBe('There is a jump to L9, but no line is labelled L9:.');
    expect(parsePeephole(Array.from({ length: 41 }, () => 'HALT').join('\n')).error).toBe('Use at most 40 instructions.');
    expect(parsePeephole('mov a, R0 // load').values).toEqual([{ op: 'MOV', args: ['a', 'R0'] }]);
  });
});
