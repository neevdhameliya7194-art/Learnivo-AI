import { describe, expect, it } from 'vitest';
import { bcHex, bcSigned, parseBasicComputer, solveBasicComputer } from '../src/basiccomp';

const run = (text: string) => {
  const p = parseBasicComputer(text);
  if (!p.values) throw new Error(p.error);
  return solveBasicComputer(p.values);
};

const ADD_TWO = ['ORG 100', 'LDA A', 'ADD B', 'STA C', 'HLT', 'A, DEC 83', 'B, DEC -23', 'C, DEC 0', 'END'].join('\n');
const LOOP = ['ORG 100', 'LOP, LDA SUM', 'ADD X', 'STA SUM', 'ISZ CTR', 'BUN LOP', 'HLT', 'X, DEC 7', 'CTR, DEC -4', 'SUM, DEC 0'].join('\n');
const SHIFT = ['ORG 100', 'LDA X', 'BSA SH4', 'STA X', 'HLT', 'X, HEX 000F', 'SH4, HEX 0', 'CIL', 'CIL', 'CIL', 'CIL', 'AND MSK', 'BUN SH4 I', 'MSK, HEX FFF0'].join('\n');

describe('Basic computer instruction cycle', () => {
  it('assembles the add-two-numbers program to the textbook words', () => {
    const r = run(ADD_TWO);
    expect(r.words.map((w) => `${bcHex(w.addr, 3)} ${bcHex(w.value)}`)).toEqual(['100 2104', '101 1105', '102 3106', '103 7001', '104 0053', '105 FFE9', '106 0000']);
    expect(r.start).toBe(0x100);
  });

  it('runs it cycle by cycle', () => {
    const r = run(ADD_TWO);
    expect(r.halted).toBe(true);
    expect(r.instructions).toBe(4);
    // LDA 6 + ADD 6 + STA 5 + HLT 4 clock cycles.
    expect(r.cycles).toHaveLength(21);
    expect(r.final.AC).toBe(60);
    expect(r.final.E).toBe(1);
    expect(r.memory.get(0x106)).toBe(60);
    expect(r.cycles.slice(0, 6).map((c) => `T${c.t} ${c.rtl}`)).toEqual([
      'T0 AR ← PC',
      'T1 IR ← M[AR], PC ← PC + 1',
      'T2 D0…D7 ← decode IR(12–14), AR ← IR(0–11), I ← IR(15)',
      'T3 nothing (direct address)',
      'T4 DR ← M[AR]',
      'T5 AC ← DR, SC ← 0',
    ]);
    expect(r.cycles[1]!.note).toBe('Fetch: IR gets the word 2104 at 100 and PC moves on to 101.');
    expect(r.cycles[2]!.note).toBe('Decode: opcode 2 with I = 0, so the instruction is LDA 104; AR gets the address part 104.');
    expect(r.cycles[11]!.note).toBe('0053 + FFE9 = 003C (60), carry out E = 1.');
    expect(r.cycles[11]!.changed).toEqual(['AC', 'E']);
    expect(r.cycles[16]!.write).toEqual({ addr: 0x106, value: 60 });
    expect(r.answer).toBe('The program runs 4 instructions in 21 clock cycles and halts with AC = 003C (60) and E = 1. Memory changed: C = 003C (60).');
  });

  it('indirect addressing, complement and increment make a negative', () => {
    const r = run(['LDA PTR I', 'CMA', 'INC', 'HLT', 'PTR, HEX 105', 'VAL, DEC 25'].join('\n'));
    expect(r.cycles[3]!.rtl).toBe('AR ← M[AR]');
    expect(r.cycles[3]!.note).toBe('Indirect: the word at 104 holds the effective address 105.');
    expect(r.final.AC).toBe(0xffe7);
    expect(bcSigned(r.final.AC)).toBe('−25');
    expect(r.cycles).toHaveLength(6 + 4 + 4 + 4);
  });

  it('an ISZ loop multiplies by repeated addition', () => {
    const r = run(LOOP);
    expect(r.halted).toBe(true);
    expect(r.memory.get(0x108)).toBe(28);
    expect(r.instructions).toBe(4 * 5 - 1 + 1);
    const isz = r.cycles.filter((c) => c.t === 6);
    expect(isz).toHaveLength(4);
    expect(isz.at(-1)!.note).toBe('0000 is stored back at 107; it is zero, so the next instruction is skipped: PC = 105.');
  });

  it('BSA calls a subroutine that returns with BUN I', () => {
    const r = run(SHIFT);
    expect(r.final.AC).toBe(0x00f0);
    expect(r.memory.get(0x104)).toBe(0x00f0);
    expect(r.memory.get(0x105)).toBe(0x102);
    const bsa = r.cycles.find((c) => c.rtl === 'M[AR] ← PC, AR ← AR + 1')!;
    expect(bsa.note).toBe('The return address 102 is saved at 105; AR moves to 106.');
    expect(r.answer).toContain('Memory changed: X = 00F0 (240), SH4 = 0102 (258).');
  });

  it('register instructions agree with direct bit arithmetic', () => {
    let seed = 3;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    for (let t = 0; t < 150; t++) {
      const v = rnd(0x10000);
      const e = rnd(2);
      const ops = Array.from({ length: 1 + rnd(4) }, () => ['CIL', 'CIR', 'CMA', 'INC', 'CME'][rnd(5)]!);
      let ac = v;
      let ee = e;
      for (const op of ops) {
        if (op === 'CIL') [ac, ee] = [((ac << 1) & 0xffff) | ee, ac >> 15];
        else if (op === 'CIR') [ac, ee] = [(ac >> 1) | (ee << 15), ac & 1];
        else if (op === 'CMA') ac = 0xffff - ac;
        else if (op === 'INC') ac = (ac + 1) % 0x10000;
        else ee = 1 - ee;
      }
      const prog = ['LDA V', e ? 'CLE\nCME' : 'CLE', ...ops, 'HLT', `V, HEX ${bcHex(v)}`].join('\n');
      const r = run(prog);
      expect([r.final.AC, r.final.E]).toEqual([ac, ee]);
    }
  });

  it('skips, ADD carry and a program that never halts', () => {
    expect(run(['CLA', 'SZA', 'HLT', 'HLT'].join('\n')).instructions).toBe(3);
    const sna = run(['CLA', 'CMA', 'SNA', 'HLT', 'CLA', 'HLT'].join('\n'));
    expect(sna.final.AC).toBe(0);
    expect(sna.instructions).toBe(5);
    expect(run(['CLA', 'CMA', 'SPA', 'CLA', 'HLT'].join('\n')).final.AC).toBe(0);
    expect(run(['CLE', 'SZE', 'CMA', 'HLT'].join('\n')).final.AC).toBe(0);
    const loop = run(['ORG 10', 'LOP, BUN LOP', 'HLT'].join('\n'));
    expect(loop.halted).toBe(false);
    expect(loop.instructions).toBe(60);
    expect(loop.answer).toContain('did not halt within 60 instructions (300 clock cycles)');
  });

  it('rejects bad programs with friendly messages', () => {
    expect(parseBasicComputer('  ').error).toBe('Type a program, one instruction per line, ending with HLT.');
    expect(parseBasicComputer('LDA A B').error).toBe('Line 1: only I (indirect) can follow the address.');
    expect(parseBasicComputer('+ 5').error).toBe('Line 1 ("+ 5") cannot be read. Write an optional label and comma, then an instruction, such as X, DEC 5 or ADD X I.');
    expect(parseBasicComputer('ORG 1000\nHLT').error).toBe('Line 1: ORG needs a hex address from 0 to FFF.');
    expect(parseBasicComputer('A, HLT\nA, DEC 1').error).toBe('The label A is used twice.');
    expect(parseBasicComputer('ADD, DEC 1\nHLT').error).toBe('ADD is an instruction name, so it cannot be a label.');
    expect(parseBasicComputer('HLT\nX, DEC 70000').error).toBe('Line 2: DEC needs a whole number from −32768 to 65535.');
    expect(parseBasicComputer('HLT\nX, HEX G1').error).toBe('Line 2: HEX needs 1 to 4 hex digits.');
    expect(parseBasicComputer('LDA\nHLT').error).toBe('Line 1: LDA needs an address or a label.');
    expect(parseBasicComputer('LDA Q\nHLT').error).toBe('Line 1: Q is not a label in the program or a hex address up to FFF.');
    expect(parseBasicComputer('CLA 5\nHLT').error).toBe('Line 1: CLA takes no address.');
    expect(parseBasicComputer('INP\nHLT').error).toBe('Line 1: input/output instructions such as INP are not part of this lab.');
    expect(parseBasicComputer('MOV A\nHLT').error).toContain('Line 1: MOV is not an instruction.');
    expect(parseBasicComputer('X, DEC 5').error).toBe('The program has no instructions, only data.');
    expect(parseBasicComputer('CLA').error).toBe('End the program with HLT so it stops.');
    expect(parseBasicComputer(Array.from({ length: 41 }, () => 'CLA').join('\n')).error).toBe('Use at most 40 lines.');
    expect(parseBasicComputer('ORG FFF\nCLA\nHLT').error).toBe('The program runs past address FFF.');
  });
});
