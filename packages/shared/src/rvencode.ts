/**
 * RISC-V (RV32I) instruction encoding: one instruction in assembly to its 32 bits, field by field,
 * and a 32-bit word back to assembly. Nothing is executed. Deterministic, no AI.
 */

export type RvFormat = 'R' | 'I' | 'S' | 'B' | 'U' | 'J';

export interface RvField {
  name: string;
  /** Bit positions in the word, high to low. */
  hi: number;
  lo: number;
  bits: string;
  meaning: string;
}

export interface RvResult {
  input: string;
  /** Tidy assembly text with x-numbered registers. */
  asm: string;
  format: RvFormat;
  /** The 32-bit word, unsigned. */
  word: number;
  bin: string;
  hex: string;
  fields: RvField[];
  imm: number | null;
  /** How the immediate's bits are put back together. */
  immNote: string;
  does: string;
  decoded: boolean;
  answer: string;
}

interface Spec {
  f: RvFormat;
  op: number;
  f3?: number;
  f7?: number;
  /** Written as rd, offset(rs1). */
  mem?: boolean;
  shift?: boolean;
  does: string;
}

const SPECS: Record<string, Spec> = {
  add: { f: 'R', op: 0x33, f3: 0, f7: 0, does: 'rd = rs1 + rs2' },
  sub: { f: 'R', op: 0x33, f3: 0, f7: 0x20, does: 'rd = rs1 − rs2' },
  sll: { f: 'R', op: 0x33, f3: 1, f7: 0, does: 'rd = rs1 shifted left by rs2' },
  slt: { f: 'R', op: 0x33, f3: 2, f7: 0, does: 'rd = 1 if rs1 < rs2 (signed), else 0' },
  sltu: { f: 'R', op: 0x33, f3: 3, f7: 0, does: 'rd = 1 if rs1 < rs2 (unsigned), else 0' },
  xor: { f: 'R', op: 0x33, f3: 4, f7: 0, does: 'rd = rs1 XOR rs2' },
  srl: { f: 'R', op: 0x33, f3: 5, f7: 0, does: 'rd = rs1 shifted right by rs2, filled with 0' },
  sra: { f: 'R', op: 0x33, f3: 5, f7: 0x20, does: 'rd = rs1 shifted right by rs2, filled with the sign' },
  or: { f: 'R', op: 0x33, f3: 6, f7: 0, does: 'rd = rs1 OR rs2' },
  and: { f: 'R', op: 0x33, f3: 7, f7: 0, does: 'rd = rs1 AND rs2' },
  addi: { f: 'I', op: 0x13, f3: 0, does: 'rd = rs1 + imm' },
  slti: { f: 'I', op: 0x13, f3: 2, does: 'rd = 1 if rs1 < imm (signed), else 0' },
  sltiu: { f: 'I', op: 0x13, f3: 3, does: 'rd = 1 if rs1 < imm (unsigned), else 0' },
  xori: { f: 'I', op: 0x13, f3: 4, does: 'rd = rs1 XOR imm' },
  ori: { f: 'I', op: 0x13, f3: 6, does: 'rd = rs1 OR imm' },
  andi: { f: 'I', op: 0x13, f3: 7, does: 'rd = rs1 AND imm' },
  slli: { f: 'I', op: 0x13, f3: 1, f7: 0, shift: true, does: 'rd = rs1 shifted left by imm' },
  srli: { f: 'I', op: 0x13, f3: 5, f7: 0, shift: true, does: 'rd = rs1 shifted right by imm, filled with 0' },
  srai: { f: 'I', op: 0x13, f3: 5, f7: 0x20, shift: true, does: 'rd = rs1 shifted right by imm, filled with the sign' },
  lb: { f: 'I', op: 0x03, f3: 0, mem: true, does: 'rd = the byte at rs1 + imm, sign-extended' },
  lh: { f: 'I', op: 0x03, f3: 1, mem: true, does: 'rd = the half-word at rs1 + imm, sign-extended' },
  lw: { f: 'I', op: 0x03, f3: 2, mem: true, does: 'rd = the word at rs1 + imm' },
  lbu: { f: 'I', op: 0x03, f3: 4, mem: true, does: 'rd = the byte at rs1 + imm, zero-extended' },
  lhu: { f: 'I', op: 0x03, f3: 5, mem: true, does: 'rd = the half-word at rs1 + imm, zero-extended' },
  jalr: { f: 'I', op: 0x67, f3: 0, mem: true, does: 'rd = PC + 4, then jump to rs1 + imm' },
  sb: { f: 'S', op: 0x23, f3: 0, mem: true, does: 'the byte at rs1 + imm = low byte of rs2' },
  sh: { f: 'S', op: 0x23, f3: 1, mem: true, does: 'the half-word at rs1 + imm = low half of rs2' },
  sw: { f: 'S', op: 0x23, f3: 2, mem: true, does: 'the word at rs1 + imm = rs2' },
  beq: { f: 'B', op: 0x63, f3: 0, does: 'if rs1 = rs2, jump to PC + imm' },
  bne: { f: 'B', op: 0x63, f3: 1, does: 'if rs1 ≠ rs2, jump to PC + imm' },
  blt: { f: 'B', op: 0x63, f3: 4, does: 'if rs1 < rs2 (signed), jump to PC + imm' },
  bge: { f: 'B', op: 0x63, f3: 5, does: 'if rs1 ≥ rs2 (signed), jump to PC + imm' },
  bltu: { f: 'B', op: 0x63, f3: 6, does: 'if rs1 < rs2 (unsigned), jump to PC + imm' },
  bgeu: { f: 'B', op: 0x63, f3: 7, does: 'if rs1 ≥ rs2 (unsigned), jump to PC + imm' },
  lui: { f: 'U', op: 0x37, does: 'rd = imm × 4096' },
  auipc: { f: 'U', op: 0x17, does: 'rd = PC + imm × 4096' },
  jal: { f: 'J', op: 0x6f, does: 'rd = PC + 4, then jump to PC + imm' },
};

export const RV_NAMES = Object.keys(SPECS);
const ABI = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];
const RANGE: Record<RvFormat, [number, number]> = { R: [0, 0], I: [-2048, 2047], S: [-2048, 2047], B: [-4096, 4094], U: [0, 0xfffff], J: [-1048576, 1048574] };
const minus = (v: number) => String(v).replace('-', '−');
const bitsOf = (v: number, n: number) => (v < 0 ? v + 2 ** n : v).toString(2).padStart(n, '0');

function register(t: string): number | null {
  const m = /^x(\d{1,2})$/.exec(t);
  if (m) return Number(m[1]) < 32 ? Number(m[1]) : null;
  if (t === 'fp') return 8;
  const k = ABI.indexOf(t);
  return k < 0 ? null : k;
}

function number(t: string): number | null {
  const m = /^(-?)(0x[0-9a-f]{1,8}|\d{1,8})$/.exec(t.replace('−', '-'));
  return m ? (m[1] ? -Number(m[2]) : Number(m[2])) + 0 : null;
}

interface Parts {
  name: string;
  rd: number;
  rs1: number;
  rs2: number;
  imm: number;
}

/** The fields of the word, highest bits first. */
function layout({ name, rd, rs1, rs2, imm }: Parts): RvField[] {
  const s = SPECS[name]!;
  const out: RvField[] = [];
  let hi = 31;
  const put = (label: string, bits: string, meaning: string) => {
    out.push({ name: label, hi, lo: hi - bits.length + 1, bits, meaning });
    hi -= bits.length;
  };
  const reg = (label: string, r: number) => put(label, bitsOf(r, 5), `x${r} (${ABI[r]})`);
  const f3 = () => put('funct3', bitsOf(s.f3!, 3), s.f === 'R' || s.shift ? `with funct7, picks ${name}` : `picks ${name}`);
  const f7 = () => put('funct7', bitsOf(s.f7!, 7), s.f7 ? 'bit 30 set: the subtract or arithmetic form' : 'the plain form');
  const op = () => put('opcode', bitsOf(s.op, 7), `${s.f}-type${s.op === 0x03 ? ' load' : s.op === 0x33 || s.op === 0x13 ? ' arithmetic' : ''}`);
  if (s.f === 'R') {
    f7();
    reg('rs2', rs2);
    reg('rs1', rs1);
    f3();
    reg('rd', rd);
  } else if (s.f === 'I') {
    if (s.shift) {
      f7();
      put('shamt', bitsOf(imm, 5), `shift by ${imm}`);
    } else put('imm[11:0]', bitsOf(imm, 12), minus(imm));
    reg('rs1', rs1);
    f3();
    reg('rd', rd);
  } else if (s.f === 'S') {
    const b = bitsOf(imm, 12);
    put('imm[11:5]', b.slice(0, 7), 'high part of the offset');
    reg('rs2', rs2);
    reg('rs1', rs1);
    f3();
    put('imm[4:0]', b.slice(7), 'low part of the offset');
  } else if (s.f === 'B') {
    const b = bitsOf(imm, 13);
    put('imm[12|10:5]', b[0]! + b.slice(2, 8), 'sign bit, then bits 10 to 5');
    reg('rs2', rs2);
    reg('rs1', rs1);
    f3();
    put('imm[4:1|11]', b.slice(8, 12) + b[1]!, 'bits 4 to 1, then bit 11');
  } else if (s.f === 'U') {
    put('imm[31:12]', bitsOf(imm, 20), `${imm} = 0x${imm.toString(16)}`);
    reg('rd', rd);
  } else {
    const b = bitsOf(imm, 21);
    put('imm[20|10:1|11|19:12]', b[0]! + b.slice(10, 20) + b[9]! + b.slice(1, 9), 'sign bit, bits 10 to 1, bit 11, bits 19 to 12');
    reg('rd', rd);
  }
  op();
  return out;
}

function finish(input: string, p: Parts, decoded: boolean): RvResult {
  const s = SPECS[p.name]!;
  const fields = layout(p);
  const bin = fields.map((f) => f.bits).join('');
  const word = parseInt(bin, 2);
  const hex = `0x${word.toString(16).toUpperCase().padStart(8, '0')}`;
  const [d, a, b, i] = [`x${p.rd}`, `x${p.rs1}`, `x${p.rs2}`, minus(p.imm)];
  const args = s.f === 'R' ? [d, a, b] : s.f === 'I' ? (s.mem ? [d, `${i}(${a})`] : [d, a, i]) : s.f === 'S' ? [b, `${i}(${a})`] : s.f === 'B' ? [a, b, i] : [d, i];
  const asm = `${p.name} ${args.join(', ')}`;
  const immNote = {
    R: 'R-type has no immediate: both values come from registers.',
    I: s.shift ? 'Shifts keep a 5-bit amount where rs2 would be, and use the 7 bits above it to pick the kind of shift.' : `The immediate is 12 bits in two’s complement, from −2048 to 2047: ${bitsOf(p.imm, 12)} = ${i}.`,
    S: `A store has no rd, so its 12-bit offset is split round the registers: ${bitsOf(p.imm, 12)} = ${i}. That keeps rs1 and rs2 in the same place in every format.`,
    B: `The offset is always even, so its last 0 is not stored: ${bitsOf(p.imm, 13)} = ${i}. The bits are shuffled so that most of them sit where S-type has them.`,
    U: `The 20 bits become the top 20 bits of the value: ${i} × 4096 = 0x${bitsOf(p.imm, 20).concat('0'.repeat(12)).match(/.{4}/g)!.map((q) => parseInt(q, 2).toString(16)).join('')}.`,
    J: `The offset is always even, so its last 0 is not stored. The other 20 bits give ${i}, a reach of about 1 MB either way.`,
  }[s.f];
  return { input, asm, format: s.f, word, bin, hex, fields, imm: s.f === 'R' ? null : p.imm, immNote, does: s.does, decoded, answer: decoded ? `${hex} is ${asm}.` : `${asm} is ${hex}.` };
}

function decodeRv(text: string): { values?: RvResult; error?: string } {
  const w = parseInt(text, 16);
  const bin = bitsOf(w, 32);
  const at = (hi: number, lo: number) => parseInt(bin.slice(31 - hi, 32 - lo), 2);
  const signed = (bits: string) => parseInt(bits, 2) - (bits[0] === '1' ? 2 ** bits.length : 0);
  const pick = (...r: [number, number][]) => r.map(([hi, lo]) => bin.slice(31 - hi, 32 - lo)).join('');
  const [op, rd, f3, rs1, rs2, f7] = [at(6, 0), at(11, 7), at(14, 12), at(19, 15), at(24, 20), at(31, 25)];
  const name = RV_NAMES.find((k) => {
    const s = SPECS[k]!;
    return s.op === op && (s.f3 === undefined || s.f3 === f3) && (s.f7 === undefined || s.f7 === f7);
  });
  if (!name) return { error: `0x${text.replace(/^0x/, '').toUpperCase().padStart(8, '0')} is not one of the RV32I instructions on this page.` };
  const s = SPECS[name]!;
  const imm = {
    R: 0,
    I: s.shift ? rs2 : signed(pick([31, 20])),
    S: signed(pick([31, 25], [11, 7])),
    B: signed(`${pick([31, 31], [7, 7], [30, 25], [11, 8])}0`),
    U: at(31, 12),
    J: signed(`${pick([31, 31], [19, 12], [20, 20], [30, 21])}0`),
  }[s.f];
  return { values: finish(text, { name, rd, rs1, rs2, imm }, true) };
}

/** Reads assembly such as "sw x5, 8(x2)", or a 32-bit word such as 0x00512423. */
export function solveRv(text: string): { values?: RvResult; error?: string } {
  const t = text.trim().toLowerCase().replace(/−/g, '-');
  if (!t) return { error: 'Type an instruction such as add x5, x6, x7, or a word such as 0x007302B3.' };
  if (/^0x[0-9a-f]{1,8}$/.test(t)) return decodeRv(t);
  const [name, ...rest] = t.split(/\s+/);
  const s = Object.hasOwn(SPECS, name!) ? SPECS[name!] : undefined;
  if (!s) return { error: `"${name}" is not an instruction on this page. Try one of: ${RV_NAMES.join(', ')}.` };
  const args = rest.join(' ').split(',').map((a) => a.trim()).filter(Boolean);
  const shape = { R: 'rd, rs1, rs2', I: s.mem ? 'rd, offset(rs1)' : 'rd, rs1, number', S: 'rs2, offset(rs1)', B: 'rs1, rs2, offset', U: 'rd, number', J: 'rd, offset' }[s.f];
  const wrong = { error: `${name} is written ${name} ${shape}.` };
  const p: Parts = { name: name!, rd: 0, rs1: 0, rs2: 0, imm: 0 };
  const kinds: (keyof Omit<Parts, 'name'>)[] = { R: ['rd', 'rs1', 'rs2'], I: ['rd', 'rs1', 'imm'], S: ['rs2', 'rs1', 'imm'], B: ['rs1', 'rs2', 'imm'], U: ['rd', 'imm'], J: ['rd', 'imm'] }[s.f] as (keyof Omit<Parts, 'name'>)[];
  let words = args;
  if (s.mem) {
    const m = /^([^()]*)\(([^()]+)\)$/.exec(args[1] ?? '');
    if (args.length !== 2 || !m) return wrong;
    words = [args[0]!, m[2]!.trim(), m[1]!.trim() || '0'];
  }
  if (words.length !== kinds.length) return wrong;
  for (const [k, kind] of kinds.entries()) {
    const v = kind === 'imm' ? number(words[k]!) : register(words[k]!);
    if (v === null) return { error: kind === 'imm' ? `"${words[k]}" should be a number, such as 12 or −4.` : `"${words[k]}" is not a register. Use x0 to x31, or names such as sp, a0 and t1.` };
    p[kind] = v;
  }
  const [lo, hi] = s.shift ? [0, 31] : RANGE[s.f];
  if (p.imm < lo || p.imm > hi) return { error: `The number for ${name} must be from ${minus(lo)} to ${hi}.` };
  if ((s.f === 'B' || s.f === 'J') && p.imm % 2) return { error: 'A branch or jump offset must be even.' };
  return { values: finish(t, p, false) };
}
