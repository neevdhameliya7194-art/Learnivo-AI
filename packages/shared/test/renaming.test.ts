import { describe, expect, it } from 'vitest';
import { parseRenaming, solveRenaming } from '../src/renaming';

const run = (code: string) => {
  const p = parseRenaming(code);
  if (!p.values) throw new Error(p.error);
  return solveRenaming(p.values);
};
const deps = (r: ReturnType<typeof solveRenaming>) => r.deps.map((d) => `${d.kind} ${d.from}→${d.to} ${d.reg}`);

describe('Data dependences and register renaming', () => {
  it('the textbook floating-point example', () => {
    const r = run('DIV F0, F2, F4\nADD F6, F0, F8\nSW F6, 0(R1)\nSUB F8, F10, F14\nMUL F6, F10, F8');
    expect(deps(r)).toEqual(['RAW 1→2 F0', 'RAW 2→3 F6', 'WAR 2→4 F8', 'WAW 2→5 F6', 'WAR 3→5 F6', 'RAW 4→5 F8']);
    expect(r.renamed).toEqual(['DIV T1, F2, F4', 'ADD T2, T1, F8', 'SW T2, 0(R1)', 'SUB T3, F10, F14', 'MUL T4, F10, T3']);
    expect(r.finalMap).toEqual([
      { reg: 'F0', to: 'T1' },
      { reg: 'F6', to: 'T4' },
      { reg: 'F8', to: 'T3' },
    ]);
    expect(r.answer).toBe('3 RAW, 2 WAR and 1 WAW. Renaming removes the 3 name dependences, cutting the longest chain from 4 instructions to 3.');
  });

  it('reusing a load register: renaming lets the two halves overlap', () => {
    const r = run('LW R1, 0(R2); ADD R3, R1, R4; LW R1, 4(R2); ADD R5, R1, R4; SW R3, 0(R6); SW R5, 4(R6)');
    expect(r.counts).toEqual({ RAW: 4, WAR: 1, WAW: 1 });
    expect([r.chainBefore, r.chainAfter]).toEqual([5, 3]);
  });

  it('only true dependences: nothing to rename', () => {
    const r = run('add r1, r2, r3; sub r4, r1, r5; and r6, r1, r7');
    expect(r.answer).toBe('2 RAW and no WAR or WAW, so renaming changes no order: the longest chain stays 2 instructions.');
  });

  it('an instruction that reads and writes the same register', () => {
    const r = run('ADD R1, R1, R2; ADD R1, R1, R3; SUB R2, R4, R5');
    expect(deps(r)).toEqual(['RAW 1→2 R1', 'WAW 1→2 R1', 'WAR 1→3 R2']);
    expect(r.renamed).toEqual(['ADD T1, R1, R2', 'ADD T2, T1, R3', 'SUB T3, R4, R5']);
  });

  it('false dependences removed without shortening the chain', () => {
    const r = run('ADD R1, R2, R3; SUB R2, R1, R4; MUL R1, R2, R5');
    expect(r.answer).toBe('2 RAW, 2 WAR and 1 WAW. Renaming removes the 3 name dependences, though the longest chain stays 3 instructions.');
  });

  it('renamed code computes the same values and has only the same RAW dependences (random programs)', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const ops = ['ADD', 'SUB', 'MUL'] as const;
    const exec = (lines: string[], regs: Map<string, number>) => {
      for (const l of lines) {
        const [op, rest] = [l.split(' ')[0]!, l.slice(l.indexOf(' ') + 1)];
        const [d, a, b] = rest.split(', ');
        const x = regs.get(a!) ?? 0;
        const y = regs.get(b!) ?? 0;
        regs.set(d!, op === 'ADD' ? x + y : op === 'SUB' ? x - y : (x * y) % 1000);
      }
      return regs;
    };
    for (let t = 0; t < 60; t++) {
      const code = Array.from({ length: 6 }, () => `${ops[Math.floor(rnd() * 3)]} R${1 + Math.floor(rnd() * 4)}, R${1 + Math.floor(rnd() * 4)}, R${1 + Math.floor(rnd() * 4)}`);
      const r = run(code.join('; '));
      const start = () => new Map([1, 2, 3, 4].map((k) => [`R${k}`, k * 3 + 1] as [string, number]));
      const a = exec(code, start());
      const b = exec(r.renamed, start());
      for (const { reg, to } of r.finalMap) expect(b.get(to)).toBe(a.get(reg));
      const again = run(r.renamed.map((l) => l.replace(/T(\d+)/g, (_, k) => `R${50 + Number(k)}`)).join('; '));
      expect(again.counts).toEqual({ RAW: r.counts.RAW, WAR: 0, WAW: 0 });
      expect(again.chainBefore).toBe(r.chainAfter);
      expect(r.chainAfter).toBeLessThanOrEqual(r.chainBefore);
    }
  });

  it('clear mistakes', () => {
    expect(parseRenaming(' ;\n').error).toBe('Type at least one instruction, such as ADD R1, R2, R3.');
    expect(parseRenaming(Array.from({ length: 13 }, () => 'ADD R1, R2, R3').join(';')).error).toBe('Use at most 12 instructions.');
    expect(parseRenaming('1ADD R1').error).toBe('Line 1: "1ADD R1" is not an instruction. Write it like ADD R1, R2, R3.');
    expect(parseRenaming('ADD R1, R2, R3; NOP').error).toBe('Line 2: NOP uses no register. Name registers R0 to R99 or F0 to F99.');
    expect(parseRenaming('ADD 0(R1), R2, R3').error).toBe('Line 1: ADD needs a destination register first, such as ADD R1, R2, R3.');
  });
});
