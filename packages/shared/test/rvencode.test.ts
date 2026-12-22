import { describe, expect, it } from 'vitest';
import { RV_NAMES, solveRv } from '../src/rvencode';

const run = (t: string) => {
  const p = solveRv(t);
  if (!p.values) throw new Error(p.error);
  return p.values;
};

describe('RISC-V instruction encoding', () => {
  it('known words from the assembler', () => {
    const known: [string, string][] = [
      ['add x9, x20, x21', '0x015A04B3'],
      ['sub x9, x20, x21', '0x415A04B3'],
      ['addi x0, x0, 0', '0x00000013'],
      ['addi sp, sp, -16', '0xFF010113'],
      ['sw ra, 12(sp)', '0x00112623'],
      ['lw ra, 12(sp)', '0x00C12083'],
      ['jalr x0, 0(ra)', '0x00008067'],
      ['lui a0, 0x12345', '0x12345537'],
      ['srai x5, x6, 3', '0x40335293'],
      ['beq x0, x0, -4', '0xFE000EE3'],
      ['jal x0, 0', '0x0000006F'],
      ['jal ra, 2048', '0x001000EF'],
      ['bne x10, x11, 2000', '0x7CB51863'],
    ];
    for (const [asm, hex] of known) expect(run(asm).hex, asm).toBe(hex);
  });

  it('every instruction decodes back to itself, and its fields cover all 32 bits once', () => {
    let seed = 13;
    const rnd = (lo: number, hi: number) => lo + Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (hi - lo + 1));
    for (const name of RV_NAMES) {
      for (let t = 0; t < 60; t++) {
        const x = () => `x${rnd(0, 31)}`;
        const args = /^(add|sub|sll|slt|sltu|xor|srl|sra|or|and)$/.test(name)
          ? `${x()}, ${x()}, ${x()}`
          : /^(slli|srli|srai)$/.test(name)
            ? `${x()}, ${x()}, ${rnd(0, 31)}`
            : /^(l[bhw]u?|s[bhw]|jalr)$/.test(name)
              ? `${x()}, ${rnd(-2048, 2047)}(${x()})`
              : /^b/.test(name)
                ? `${x()}, ${x()}, ${2 * rnd(-2048, 2047)}`
                : name === 'jal'
                  ? `${x()}, ${2 * rnd(-524288, 524287)}`
                  : name === 'lui' || name === 'auipc'
                    ? `${x()}, ${rnd(0, 0xfffff)}`
                    : `${x()}, ${x()}, ${rnd(-2048, 2047)}`;
        const r = run(`${name} ${args}`);
        expect(r.asm.replace('−', '-')).toBe(`${name} ${args}`);
        expect(r.bin).toHaveLength(32);
        expect(r.bin.endsWith('11')).toBe(true);
        let next = 31;
        for (const f of r.fields) {
          expect([f.hi, f.hi - f.lo + 1]).toEqual([next, f.bits.length]);
          next = f.lo - 1;
        }
        expect(next).toBe(-1);
        const back = run(r.hex);
        expect([back.asm, back.word, back.decoded]).toEqual([r.asm, r.word, true]);
      }
    }
  });

  it('immediates sit in the documented places, by plain bit arithmetic', () => {
    for (let imm = -4096; imm <= 4094; imm += 2) {
      const w = BigInt(run(`beq x1, x2, ${imm}`).word);
      const bit = (n: bigint) => (w >> n) & 1n;
      const v = -(bit(31n) << 12n) + (bit(7n) << 11n) + (((w >> 25n) & 63n) << 5n) + (((w >> 8n) & 15n) << 1n);
      expect(Number(v)).toBe(imm);
    }
    for (let imm = -1048576; imm < 1048576; imm += 1022) {
      const w = BigInt(run(`jal x1, ${imm}`).word);
      const v = -((w >> 31n) << 20n) + (((w >> 12n) & 255n) << 12n) + (((w >> 20n) & 1n) << 11n) + (((w >> 21n) & 1023n) << 1n);
      expect(Number(v)).toBe(imm);
    }
  });

  it('words and notes', () => {
    const r = run('add x9, x20, x21');
    expect(r.answer).toBe('add x9, x20, x21 is 0x015A04B3.');
    expect(r.fields.map((f) => f.name)).toEqual(['funct7', 'rs2', 'rs1', 'funct3', 'rd', 'opcode']);
    expect(run('0xFE000EE3').answer).toBe('0xFE000EE3 is beq x0, x0, −4.');
    expect(run('lui a0, 0x12345').immNote).toContain('= 0x12345000.');
    expect(run('lw x5, (x6)').imm).toBe(0);
  });

  it('explains every mistake', () => {
    const err = (t: string) => solveRv(t).error;
    expect(err(' ')).toContain('Type an instruction');
    expect(err('mul x1, x2, x3')).toContain('"mul" is not an instruction on this page.');
    expect(err('constructor x1')).toContain('is not an instruction');
    expect(err('add x1, x2')).toBe('add is written add rd, rs1, rs2.');
    expect(err('lw x1, x2, 4')).toBe('lw is written lw rd, offset(rs1).');
    expect(err('add x1, x2, x32')).toBe('"x32" is not a register. Use x0 to x31, or names such as sp, a0 and t1.');
    expect(err('addi x1, x2, x3')).toBe('"x3" should be a number, such as 12 or −4.');
    expect(err('addi x1, x2, 2048')).toBe('The number for addi must be from −2048 to 2047.');
    expect(err('slli x1, x2, 32')).toBe('The number for slli must be from 0 to 31.');
    expect(err('beq x1, x2, 5')).toBe('A branch or jump offset must be even.');
    expect(err('0xFFFFFFFF')).toBe('0xFFFFFFFF is not one of the RV32I instructions on this page.');
  });
});
