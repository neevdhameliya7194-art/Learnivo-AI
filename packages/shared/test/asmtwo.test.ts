import { describe, expect, it } from 'vitest';
import { ASMTWO_EXAMPLES, asmWord, parseAsmTwo, runAsmTwo, solveAsmTwo } from '../src/asmtwo';

const run = (s: string) => {
  const p = parseAsmTwo(s);
  if (!p.values) throw new Error(p.error);
  return solveAsmTwo(p.values);
};

describe('Two-pass assembler', () => {
  it('adds two numbers: symbol table and machine code', () => {
    const r = run(ASMTWO_EXAMPLES[0].source);
    expect(r.symbols).toEqual([{ name: 'A', address: 107 }, { name: 'B', address: 108 }, { name: 'SUM', address: 109 }]);
    expect(r.code.map((x) => `${x.address} ${x.code}`)).toEqual(['100 09 0 107', '101 09 0 108', '102 04 1 107', '103 01 1 108', '104 05 1 109', '105 10 0 109', '106 00 0 000']);
    expect(r.forward).toEqual(['A', 'B', 'SUM']);
    expect(r.answer).toBe('The program fills addresses 100 to 109 (10 words), with 3 symbols.');
    expect(runAsmTwo(r, [12, 30])).toEqual([42]);
  });

  it('the loop example assembles to code that really computes factorials', () => {
    const r = run(ASMTWO_EXAMPLES[1].source);
    expect(r.symbols.find((s) => s.name === 'AGAIN')).toEqual({ name: 'AGAIN', address: 203 });
    expect(r.literals).toEqual([{ value: 1, address: 215, pool: 1 }]);
    expect(r.forward).not.toContain('AGAIN');
    for (const [n, f] of [[1, 1], [3, 6], [5, 120]] as const) expect(runAsmTwo(r, [n])).toEqual([f]);
  });

  it('LTORG closes a literal pool, so the same literal is stored again later', () => {
    const r = run(ASMTWO_EXAMPLES[2].source);
    expect(r.literals).toEqual([{ value: 5, address: 302, pool: 1 }, { value: 7, address: 303, pool: 1 }, { value: 5, address: 311, pool: 2 }]);
    expect(r.symbols).toEqual([{ name: 'NEXT', address: 304 }, { name: 'OUT', address: 307 }, { name: 'TEN', address: 310 }]);
    expect(r.code.find((x) => x.address === 304)!.code).toBe('02 1 311');
    expect(r.code.find((x) => x.address === 310)!.code).toBe('00 0 010');
    expect(r.end).toBe(312);
  });

  it('no address is written twice, and addresses match counting sizes by hand, on random programs', () => {
    let seed = 3;
    const rnd = (k: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
    for (let t = 0; t < 150; t++) {
      const body: string[] = [];
      const vars = ['X', 'Y', 'Z'];
      for (let i = 0; i < 12; i++) {
        const k = rnd(6);
        body.push(`${rnd(4) === 0 ? `L${i}: ` : ''}${k === 0 ? 'STOP' : k === 1 ? `PRINT ${vars[rnd(3)]}` : k === 2 ? `ADD BREG, ='${rnd(4)}'` : `MOVEM CREG, ${vars[rnd(3)]}`}`);
        if (rnd(7) === 0) body.push('LTORG');
      }
      const sizes = [1 + rnd(5), 1 + rnd(5)];
      const r = run(['START 50', ...body, `X: DS ${sizes[0]}`, `Y: DS ${sizes[1]}`, "Z: DC '9'", 'END'].join('\n'));
      const used = r.code.map((x) => x.address);
      expect(new Set(used).size).toBe(used.length);
      const sym = (n: string) => r.symbols.find((s) => s.name === n)!.address;
      expect(sym('Y') - sym('X')).toBe(sizes[0]);
      expect(sym('Z') - sym('Y')).toBe(sizes[1]);
      expect(r.end - r.start).toBe(12 + r.literals.length + sizes[0]! + sizes[1]! + 1);
      // Every literal operand points at a word that holds its value.
      for (const x of r.code) {
        const m = /='(\d+)'$/.exec(x.from);
        if (m && !x.from.startsWith('=')) expect(r.code.find((y) => y.address === Number(x.code.slice(5)))!.code).toBe(asmWord(0, 0, Number(m[1])));
      }
    }
  });

  it('explains each step', () => {
    const r = run(ASMTWO_EXAMPLES[2].source);
    expect(r.steps).toHaveLength(20);
    expect(r.steps[1]!.note).toBe("='5' joins the literal table, with no address yet. One word, so LC becomes 301.");
    expect(r.steps[3]!.note).toBe("The waiting literals get addresses: ='5' at 302, ='7' at 303.");
    expect(r.steps[7]!.note).toBe('OUT goes into the symbol table with address 307. 3 words are reserved, so LC becomes 310.');
    expect(r.steps[11]!.note).toBe("MOVER is opcode 04, AREG is 1, ='5' is at 302. The word at 300 is 04 1 302.");
    expect(run('START 0\nEND').answer).toBe('The program is empty: it takes no memory.');
  });

  it('clear mistakes', () => {
    const err = (s: string) => parseAsmTwo(s).error;
    const body = (s: string) => err(`START 100\n${s}\nX: DS 1\nEND`);
    expect(err('')).toBe('Type a program that begins with START and finishes with END.');
    expect(err('READ X')).toBe('The first line is START and an address, such as START 100.');
    expect(err('START')).toBe('Line 1: START needs an address from 0 to 999.');
    expect(err('START 100\nSTOP')).toBe('The last line must be END.');
    expect(err('START 100\nEND\nSTOP')).toBe('Line 3: nothing may follow END.');
    expect(body('START 5')).toBe('Line 2: START belongs only on the first line.');
    expect(body('READ Q')).toBe('Line 2: Q is used but never defined.');
    expect(body('X: STOP')).toBe('Line 3: the label X is already defined on line 2.');
    expect(body('ADD: STOP')).toBe('Line 2: "ADD" is a reserved word, so it cannot be a label.');
    expect(body('9A: STOP')).toBe('Line 2: "9A" is not a label. Use a letter, then up to 7 letters or digits.');
    expect(body('L:')).toBe('Line 2: the label L needs an instruction after it.');
    expect(body('L: LTORG')).toBe('Line 2: LTORG does not take a label.');
    expect(body('LTORG 5')).toBe('Line 2: LTORG takes nothing after it.');
    expect(body('DS 1')).toBe('Line 2: DS needs a label, such as X: DS 1.');
    expect(body('Y: DS 0')).toBe('Line 2: DS needs a number of words from 1 to 999.');
    expect(body('Y: DC 5')).toBe("Line 2: DC needs a value in quotes from '0' to '999'.");
    expect(body('STOP X')).toBe('Line 2: STOP takes nothing after it.');
    expect(body('READ')).toBe('Line 2: READ needs one name, such as READ X.');
    expect(body('ADD AREG')).toBe('Line 2: ADD needs a register and an operand, such as ADD AREG, X.');
    expect(body('BC X')).toBe('Line 2: BC needs a condition and a label, such as BC ANY, NEXT.');
    expect(body('ADD EREG, X')).toBe('Line 2: "EREG" is not a register. Use AREG, BREG, CREG, DREG.');
    expect(body('BC NE, X')).toBe('Line 2: "NE" is not a condition. Use LT, LE, EQ, GT, GE, ANY.');
    expect(body('ADD AREG, =5')).toBe("Line 2: a literal looks like ='5', with a value from 0 to 999.");
    expect(body("MOVEM AREG, ='5'")).toBe('Line 2: MOVEM cannot use a literal, because it would overwrite a constant.');
    expect(body('ADD AREG, 5')).toBe('Line 2: "5" is not a name or a literal.');
    expect(body('LOOP ADD AREG, X')).toContain('Line 2: "LOOP" is not an instruction. Put a colon after a label.');
    expect(body('Y: DS 999')).toBe('Line 2: the program runs past address 999.');
    expect(err(['START 1', ...Array<string>(30).fill('STOP'), 'END'].join('\n'))).toBe('Use at most 30 lines.');
  });
});
