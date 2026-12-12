import { describe, expect, it } from 'vitest';
import { parseHazards, solveHazards } from '../src/hazards';

const run = (text: string, forwarding: boolean) => {
  const p = parseHazards(text, forwarding);
  if (!p.values) throw new Error(p.error);
  return solveHazards(p.values);
};

const CODE = 'LW R1, 0(R2)\nADD R3, R1, R4\nSUB R5, R3, R6\nSW R5, 4(R2)';

describe('Pipeline data hazards', () => {
  it('with forwarding only the load-use pair stalls, once', () => {
    const r = run(CODE, true);
    expect(r.run.rows.map((x) => x.at)).toEqual([
      [1, 2, 3, 4, 5],
      [2, 3, 5, 6, 7],
      [3, 5, 6, 7, 8],
      [5, 6, 7, 8, 9],
    ]);
    expect(r.run.rows[1]!.cells.join(' ')).toBe(' IF ID st EX MEM WB  ');
    expect(r.run.rows.map((x) => x.deps.map((d) => d.via).join())).toEqual(['', 'MEM/WB → EX', 'EX/MEM → EX', 'EX/MEM → EX']);
    expect(r.answer).toBe('With forwarding: 9 cycles for 4 instructions, 1 stall (instruction 2 waits 1 cycle for R1). Without forwarding: 14 cycles, 6 stalls.');
    expect(r.notes[4]).toBe('Cycle 5: IF 4, ID 3, EX 2 (R1 from MEM/WB), WB 1.');
  });

  it('without forwarding every dependent neighbour waits two cycles (split-cycle register file)', () => {
    const r = run(CODE, false);
    expect(r.run.cycles).toBe(14);
    expect(r.run.rows.map((x) => x.stalls)).toEqual([0, 2, 2, 2]);
    expect(r.run.rows.every((x) => x.deps.every((d) => d.via === 'register file'))).toBe(true);
    // The value is read in the producer's WB cycle at the earliest.
    expect(r.run.rows[1]!.at[2] - 1).toBe(r.run.rows[0]!.at[4]);
    expect(r.answer).toBe('Without forwarding: 14 cycles for 4 instructions, 6 stalls (instruction 2 waits 2 cycles for R1; 3 waits 2 cycles for R3; 4 waits 2 cycles for R5). With forwarding: 9 cycles, 1 stall.');
  });

  it('a gap of one instruction needs one stall without forwarding, none with it', () => {
    const code = 'ADD R1, R2, R3\nSUB R4, R5, R6\nAND R7, R1, R8';
    expect(run(code, false).run.stalls).toBe(1);
    const f = run(code, true);
    expect(f.run.stalls).toBe(0);
    expect(f.run.rows[2]!.deps[0]!.via).toBe('MEM/WB → EX');
    // Two instructions apart: the register file already has the value.
    expect(run('ADD R1, R2, R3\nNOP\nNOP\nOR R7, R1, R8', false).run.stalls).toBe(0);
  });

  it('a store right after a load gets its data forwarded into MEM, and R0 never creates a hazard', () => {
    const r = run('LW R1, 0(R2)\nSW R1, 4(R2)', true);
    expect(r.run.stalls).toBe(0);
    expect(r.run.rows[1]!.deps[0]!.via).toBe('MEM/WB → MEM');
    expect(run('LW R1, 0(R2)\nADD R3, R1, R1', true).run.rows[1]!.waitFor).toEqual([1]);
    expect(run('ADD R0, R1, R2\nSUB R3, R0, R4', false).run.stalls).toBe(0);
    // Only the latest writer counts.
    expect(run('LW R1, 0(R2)\nADDI R1, R5, 3\nOR R6, R1, R7', true).run.rows[2]!.deps).toEqual([{ reg: 1, from: 1, via: 'EX/MEM → EX' }]);
  });

  it('matches a brute-force cycle-by-cycle simulation on random programs', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const reg = () => `R${Math.floor(rnd() * 5)}`;
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 8);
      const lines = Array.from({ length: n }, () => {
        const k = Math.floor(rnd() * 4);
        return k === 0 ? `ADD ${reg()}, ${reg()}, ${reg()}` : k === 1 ? `LW ${reg()}, 0(${reg()})` : k === 2 ? `SW ${reg()}, 4(${reg()})` : `ADDI ${reg()}, ${reg()}, 1`;
      });
      for (const fw of [false, true]) {
        const r = run(lines.join('\n'), fw);
        const instrs = parseHazards(lines.join('\n'), fw).values!.instrs;
        // Independent check: walk cycle by cycle, letting each instruction leave ID as soon as all its values can be had.
        const ex: number[] = [];
        let idFree = 0;
        for (let i = 0; i < instrs.length; i++) {
          const id = Math.max(i + 2, idFree);
          let e = id + 1;
          for (;; e++) {
            const ok = [...instrs[i]!.exSrc.map((x) => [x, false] as const), ...(instrs[i]!.memSrc !== null ? [[instrs[i]!.memSrc!, true] as const] : [])].every(([x, inMem]) => {
              if (x === 0) return true;
              let j = i - 1;
              while (j >= 0 && instrs[j]!.dest !== x) j--;
              if (j < 0) return true;
              const wb = ex[j]! + 2;
              if (!fw) return e - 1 >= wb;
              const ready = instrs[j]!.op === 'LW' ? ex[j]! + 1 : ex[j]!; // cycle the value is computed
              return (inMem ? e + 1 : e) > ready;
            });
            if (ok) break;
          }
          ex.push(e);
          idFree = e;
        }
        expect(r.run.rows.map((x) => x.at[2])).toEqual(ex);
        expect(r.run.cycles).toBe(instrs.length ? ex[ex.length - 1]! + 2 : 0);
        expect(r.run.cycles).toBe(n + 4 + r.run.stalls);
        if (fw) expect(r.run.stalls).toBeLessThanOrEqual(r.other.stalls);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseHazards('', true).error).toBe('Type one instruction per line, such as ADD R3, R1, R2.');
    expect(parseHazards(Array(11).fill('NOP').join('\n'), true).error).toBe('Use at most 10 instructions.');
    expect(parseHazards('MUL R1, R2, R3', true).error).toBe('Line 1: "MUL" is not an instruction here. Use ADD, SUB, AND, OR, XOR, SLT, ADDI, SUBI, ANDI, ORI, LW, SW or NOP.');
    expect(parseHazards('NOP\nADD R1, R2', true).error).toBe('Line 2: ADD needs three registers, such as ADD R3, R1, R2.');
    expect(parseHazards('ADD R1, R2, R32', true).error).toBe('Line 1: "R32" is not a register. Use R0 to R31.');
    expect(parseHazards('ADDI R1, R2, x', true).error).toBe('Line 1: ADDI needs two registers and a number, such as ADDI R2, R1, 4.');
    expect(parseHazards('LW R1, R2', true).error).toBe('Line 1: LW needs a register and an address, such as LW R1, 8(R2).');
    expect(parseHazards('SW R1, 4(X2)', true).error).toBe('Line 1: "X2" is not a register. Use R0 to R31.');
    expect(parseHazards('NOP R1', true).error).toBe('Line 1: NOP takes nothing after it.');
    expect(parseHazards('add r3, r1 , r2; lw r4, -8(r3)', true).values!.instrs.map((i) => i.text)).toEqual(['ADD R3, R1, R2', 'LW R4, -8(R3)']);
  });
});
