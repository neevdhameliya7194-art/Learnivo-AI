/**
 * The basic computer of the classic computer organisation course: 16-bit words, 12-bit addresses,
 * one accumulator AC with the carry bit E, and the registers PC, AR, IR and DR. A small two-pass
 * assembler reads ORG, DEC, HEX, labels ("X, DEC 5"), the seven memory-reference instructions
 * (with I for indirect) and the twelve register-reference instructions; then the program runs
 * clock cycle by clock cycle (T0, T1, …) with the register transfer of every cycle. Input/output
 * instructions are left out. Deterministic, no AI.
 */

export const BC_LIMITS = { maxLines: 40, maxInstructions: 60 } as const;

const MRI = { AND: 0, ADD: 1, LDA: 2, STA: 3, BUN: 4, BSA: 5, ISZ: 6 } as const;
const RRI = { CLA: 0x7800, CLE: 0x7400, CMA: 0x7200, CME: 0x7100, CIR: 0x7080, CIL: 0x7040, INC: 0x7020, SPA: 0x7010, SNA: 0x7008, SZA: 0x7004, SZE: 0x7002, HLT: 0x7001 } as const;
type MriName = keyof typeof MRI;
type RriName = keyof typeof RRI;
const IO = ['INP', 'OUT', 'SKI', 'SKO', 'ION', 'IOF'];

export interface BcInput {
  text: string;
}

export interface BcWord {
  addr: number;
  value: number;
  label?: string;
  /** The source, such as "ADD B I" or "DEC 83". */
  source: string;
  isCode: boolean;
}

export interface BcRegs {
  PC: number;
  AR: number;
  IR: number;
  DR: number;
  AC: number;
  E: number;
}

export interface BcCycle {
  /** Which instruction (1-based) is running. */
  instr: number;
  t: number;
  rtl: string;
  regs: BcRegs;
  /** Registers this cycle changed. */
  changed: (keyof BcRegs | 'M')[];
  write?: { addr: number; value: number };
  note: string;
}

export interface BcResult {
  input: BcInput;
  start: number;
  words: BcWord[];
  cycles: BcCycle[];
  instructions: number;
  halted: boolean;
  final: BcRegs;
  memory: Map<number, number>;
  answer: string;
}

export const bcHex = (v: number, digits = 4) => v.toString(16).toUpperCase().padStart(digits, '0');
export const bcSigned = (v: number) => (v & 0x8000 ? `−${0x10000 - v}` : String(v));

interface Line {
  label?: string;
  op: string;
  arg?: string;
  indirect: boolean;
  source: string;
  lineNo: number;
}

function readLines(text: string): { lines?: Line[]; error?: string } {
  const out: Line[] = [];
  const raw = text.split(/\r?\n/);
  for (const [i, r] of raw.entries()) {
    const src = r.replace(/\/.*$/, '').trim();
    if (!src) continue;
    const m = src.match(/^(?:([A-Za-z][A-Za-z0-9]{0,5})\s*,\s*)?([A-Za-z]+)(?:\s+(\S+))?(?:\s+(\S+))?\s*$/);
    if (!m) return { error: `Line ${i + 1} ("${src}") cannot be read. Write an optional label and comma, then an instruction, such as X, DEC 5 or ADD X I.` };
    const op = m[2]!.toUpperCase();
    const extra = m[4]?.toUpperCase();
    if (extra !== undefined && extra !== 'I') return { error: `Line ${i + 1}: only I (indirect) can follow the address.` };
    out.push({ label: m[1]?.toUpperCase(), op, arg: m[3], indirect: extra === 'I', source: src.replace(/\s+/g, ' '), lineNo: i + 1 });
  }
  if (!out.length) return { error: 'Type a program, one instruction per line, ending with HLT.' };
  if (out.length > BC_LIMITS.maxLines) return { error: `Use at most ${BC_LIMITS.maxLines} lines.` };
  return { lines: out };
}

function hexArg(arg: string | undefined, max: number): number | undefined {
  if (!arg || !/^[0-9A-Fa-f]{1,4}$/.test(arg)) return undefined;
  const v = parseInt(arg, 16);
  return v <= max ? v : undefined;
}

function assemble(text: string): { words?: BcWord[]; start?: number; error?: string } {
  const read = readLines(text);
  if (!read.lines) return { error: read.error };
  // Pass 1: addresses of labels.
  const labels = new Map<string, number>();
  const placed: { line: Line; addr: number }[] = [];
  let lc = 0x100;
  let start: number | undefined;
  for (const line of read.lines) {
    if (line.op === 'END') break;
    if (line.op === 'ORG') {
      const v = hexArg(line.arg, 0xfff);
      if (v === undefined) return { error: `Line ${line.lineNo}: ORG needs a hex address from 0 to FFF.` };
      lc = v;
      continue;
    }
    if (lc > 0xfff) return { error: 'The program runs past address FFF.' };
    if (line.label) {
      if (labels.has(line.label)) return { error: `The label ${line.label} is used twice.` };
      if (line.label in MRI || line.label in RRI || ['ORG', 'END', 'DEC', 'HEX', 'I'].includes(line.label)) return { error: `${line.label} is an instruction name, so it cannot be a label.` };
      labels.set(line.label, lc);
    }
    placed.push({ line, addr: lc });
    lc++;
  }
  // Pass 2: machine words.
  const words: BcWord[] = [];
  for (const { line, addr } of placed) {
    const { op, arg } = line;
    let value: number;
    let isCode = true;
    if (op === 'DEC') {
      const n = arg !== undefined && /^[-−]?\d{1,5}$/.test(arg) ? Number(arg.replace('−', '-')) : NaN;
      if (!(n >= -32768 && n <= 65535)) return { error: `Line ${line.lineNo}: DEC needs a whole number from −32768 to 65535.` };
      value = n & 0xffff;
      isCode = false;
    } else if (op === 'HEX') {
      const v = hexArg(arg, 0xffff);
      if (v === undefined) return { error: `Line ${line.lineNo}: HEX needs 1 to 4 hex digits.` };
      value = v;
      isCode = false;
    } else if (op in MRI) {
      if (!arg) return { error: `Line ${line.lineNo}: ${op} needs an address or a label.` };
      const target = labels.get(arg.toUpperCase()) ?? hexArg(arg, 0xfff);
      if (target === undefined) return { error: `Line ${line.lineNo}: ${arg} is not a label in the program or a hex address up to FFF.` };
      value = ((line.indirect ? 8 : 0) + MRI[op as MriName]) * 0x1000 + target;
    } else if (op in RRI) {
      if (arg) return { error: `Line ${line.lineNo}: ${op} takes no address.` };
      value = RRI[op as RriName];
    } else if (IO.includes(op)) {
      return { error: `Line ${line.lineNo}: input/output instructions such as ${op} are not part of this lab.` };
    } else {
      return { error: `Line ${line.lineNo}: ${op} is not an instruction. Use AND, ADD, LDA, STA, BUN, BSA, ISZ, the register instructions such as CLA or HLT, or DEC and HEX for data.` };
    }
    if (start === undefined && isCode) start = addr;
    words.push({ addr, value, label: line.label, source: line.source, isCode });
  }
  if (start === undefined) return { error: 'The program has no instructions, only data.' };
  if (!words.some((w) => w.value === RRI.HLT && w.isCode)) return { error: 'End the program with HLT so it stops.' };
  return { words, start };
}

export function parseBasicComputer(text: string): { values?: BcInput; error?: string } {
  const a = assemble(text);
  if (a.error) return { error: a.error };
  return { values: { text } };
}

const MRI_NAMES = Object.keys(MRI) as MriName[];

function disassemble(ir: number): string {
  const op = (ir >> 12) & 7;
  if (op !== 7) return `${MRI_NAMES[op]} ${bcHex(ir & 0xfff, 3)}${ir & 0x8000 ? ' I' : ''}`;
  const name = (Object.keys(RRI) as RriName[]).find((k) => RRI[k] === ir);
  return name ?? (ir & 0x8000 ? `I/O ${bcHex(ir)}` : `${bcHex(ir)} (no instruction)`);
}

export function solveBasicComputer(input: BcInput): BcResult {
  const { words, start } = assemble(input.text) as { words: BcWord[]; start: number };
  const memory = new Map<number, number>(words.map((w) => [w.addr, w.value]));
  const mem = (a: number) => memory.get(a) ?? 0;
  const regs: BcRegs = { PC: start, AR: 0, IR: 0, DR: 0, AC: 0, E: 0 };
  const cycles: BcCycle[] = [];
  let instr = 0;
  let halted = false;
  const cycle = (t: number, rtl: string, change: () => { write?: { addr: number; value: number }; note: string }) => {
    const before = { ...regs };
    const { write, note } = change();
    if (write) memory.set(write.addr, write.value);
    const changed = (Object.keys(regs) as (keyof BcRegs)[]).filter((k) => regs[k] !== before[k]) as BcCycle['changed'];
    if (write) changed.push('M');
    cycles.push({ instr, t, rtl, regs: { ...regs }, changed, write, note });
  };
  while (!halted && instr < BC_LIMITS.maxInstructions) {
    instr++;
    cycle(0, 'AR ← PC', () => {
      regs.AR = regs.PC;
      return { note: `Fetch: the address of the next instruction, ${bcHex(regs.PC, 3)}, goes to AR.` };
    });
    cycle(1, 'IR ← M[AR], PC ← PC + 1', () => {
      regs.IR = mem(regs.AR);
      regs.PC = (regs.PC + 1) & 0xfff;
      return { note: `Fetch: IR gets the word ${bcHex(regs.IR)} at ${bcHex(regs.AR, 3)} and PC moves on to ${bcHex(regs.PC, 3)}.` };
    });
    const ir = regs.IR;
    const op = (ir >> 12) & 7;
    const ind = (ir >> 15) & 1;
    const name = disassemble(ir);
    cycle(2, 'D0…D7 ← decode IR(12–14), AR ← IR(0–11), I ← IR(15)', () => {
      regs.AR = ir & 0xfff;
      return { note: `Decode: opcode ${op} with I = ${ind}, so the instruction is ${name}; AR gets the address part ${bcHex(regs.AR, 3)}.` };
    });
    if (op === 7) {
      if (ind) {
        cycle(3, 'input/output (not simulated)', () => ({ note: `${bcHex(ir)} is an input/output instruction, which this lab does not run; the program stops.` }));
        halted = true;
        break;
      }
      const rr = (Object.keys(RRI) as RriName[]).find((k) => RRI[k] === ir);
      const ac = regs.AC;
      const skip = (cond: boolean, what: string) => {
        if (cond) regs.PC = (regs.PC + 1) & 0xfff;
        return { note: `${what} ${cond ? `is true, so the next instruction is skipped: PC = ${bcHex(regs.PC, 3)}.` : 'is false, so nothing is skipped.'}` };
      };
      if (!rr) {
        cycle(3, `${bcHex(ir)}: no such instruction`, () => ({ note: `${bcHex(ir)} is not a register-reference instruction (data was reached as code); the program stops.` }));
        halted = true;
        break;
      }
      const RTL: Record<RriName, string> = {
        CLA: 'AC ← 0',
        CLE: 'E ← 0',
        CMA: 'AC ← AC′',
        CME: 'E ← E′',
        CIR: 'AC ← shr AC, AC(15) ← E, E ← AC(0)',
        CIL: 'AC ← shl AC, AC(0) ← E, E ← AC(15)',
        INC: 'AC ← AC + 1',
        SPA: 'if AC(15) = 0 then PC ← PC + 1',
        SNA: 'if AC(15) = 1 then PC ← PC + 1',
        SZA: 'if AC = 0 then PC ← PC + 1',
        SZE: 'if E = 0 then PC ← PC + 1',
        HLT: 'S ← 0',
      };
      cycle(3, `${rr}: ${RTL[rr]}, SC ← 0`, () => {
        switch (rr) {
          case 'CLA':
            regs.AC = 0;
            return { note: 'Clear AC.' };
          case 'CLE':
            regs.E = 0;
            return { note: 'Clear E.' };
          case 'CMA':
            regs.AC = ~ac & 0xffff;
            return { note: `Complement AC: ${bcHex(ac)} becomes ${bcHex(regs.AC)}.` };
          case 'CME':
            regs.E ^= 1;
            return { note: `Complement E: E = ${regs.E}.` };
          case 'CIR': {
            const e = regs.E;
            regs.E = ac & 1;
            regs.AC = (ac >> 1) | (e << 15);
            return { note: `Circulate right through E: AC = ${bcHex(regs.AC)}, E = ${regs.E}.` };
          }
          case 'CIL': {
            const e = regs.E;
            regs.E = (ac >> 15) & 1;
            regs.AC = ((ac << 1) & 0xffff) | e;
            return { note: `Circulate left through E: AC = ${bcHex(regs.AC)}, E = ${regs.E}.` };
          }
          case 'INC':
            regs.AC = (ac + 1) & 0xffff;
            return { note: `Increment AC: ${bcHex(ac)} + 1 = ${bcHex(regs.AC)} (E is not changed).` };
          case 'SPA':
            return skip(!(ac & 0x8000), `AC = ${bcHex(ac)} positive (sign bit 0)`);
          case 'SNA':
            return skip(!!(ac & 0x8000), `AC = ${bcHex(ac)} negative (sign bit 1)`);
          case 'SZA':
            return skip(ac === 0, `AC = ${bcHex(ac)} zero`);
          case 'SZE':
            return skip(regs.E === 0, `E = ${regs.E} zero`);
          case 'HLT':
            halted = true;
            return { note: 'Halt: the start-stop flip-flop S is cleared and the computer stops.' };
        }
      });
      continue;
    }
    if (ind) {
      cycle(3, 'AR ← M[AR]', () => {
        const a = regs.AR;
        regs.AR = mem(a) & 0xfff;
        return { note: `Indirect: the word at ${bcHex(a, 3)} holds the effective address ${bcHex(regs.AR, 3)}.` };
      });
    } else cycle(3, 'nothing (direct address)', () => ({ note: 'Direct address: AR already holds the effective address.' }));
    const readDr = () =>
      cycle(4, 'DR ← M[AR]', () => {
        regs.DR = mem(regs.AR);
        return { note: `The operand ${bcHex(regs.DR)} (${bcSigned(regs.DR)}) at ${bcHex(regs.AR, 3)} goes to DR.` };
      });
    switch (MRI_NAMES[op]!) {
      case 'AND':
        readDr();
        cycle(5, 'AC ← AC ∧ DR, SC ← 0', () => {
          const ac = regs.AC;
          regs.AC = ac & regs.DR;
          return { note: `${bcHex(ac)} AND ${bcHex(regs.DR)} = ${bcHex(regs.AC)}.` };
        });
        break;
      case 'ADD':
        readDr();
        cycle(5, 'AC ← AC + DR, E ← Cout, SC ← 0', () => {
          const ac = regs.AC;
          const sum = ac + regs.DR;
          regs.AC = sum & 0xffff;
          regs.E = sum > 0xffff ? 1 : 0;
          return { note: `${bcHex(ac)} + ${bcHex(regs.DR)} = ${bcHex(regs.AC)} (${bcSigned(regs.AC)}), carry out E = ${regs.E}.` };
        });
        break;
      case 'LDA':
        readDr();
        cycle(5, 'AC ← DR, SC ← 0', () => {
          regs.AC = regs.DR;
          return { note: `AC = ${bcHex(regs.AC)} (${bcSigned(regs.AC)}).` };
        });
        break;
      case 'STA':
        cycle(4, 'M[AR] ← AC, SC ← 0', () => ({ write: { addr: regs.AR, value: regs.AC }, note: `AC = ${bcHex(regs.AC)} is stored at ${bcHex(regs.AR, 3)}.` }));
        break;
      case 'BUN':
        cycle(4, 'PC ← AR, SC ← 0', () => {
          regs.PC = regs.AR;
          return { note: `Branch: the next instruction comes from ${bcHex(regs.PC, 3)}.` };
        });
        break;
      case 'BSA':
        cycle(4, 'M[AR] ← PC, AR ← AR + 1', () => {
          const at = regs.AR;
          const pc = regs.PC;
          regs.AR = (at + 1) & 0xfff;
          return { write: { addr: at, value: pc }, note: `The return address ${bcHex(pc, 3)} is saved at ${bcHex(at, 3)}; AR moves to ${bcHex(regs.AR, 3)}.` };
        });
        cycle(5, 'PC ← AR, SC ← 0', () => {
          regs.PC = regs.AR;
          return { note: `The subroutine starts at ${bcHex(regs.PC, 3)}.` };
        });
        break;
      case 'ISZ':
        readDr();
        cycle(5, 'DR ← DR + 1', () => {
          regs.DR = (regs.DR + 1) & 0xffff;
          return { note: `DR = ${bcHex(regs.DR)} (${bcSigned(regs.DR)}).` };
        });
        cycle(6, 'M[AR] ← DR, if DR = 0 then PC ← PC + 1, SC ← 0', () => {
          const zero = regs.DR === 0;
          if (zero) regs.PC = (regs.PC + 1) & 0xfff;
          return { write: { addr: regs.AR, value: regs.DR }, note: `${bcHex(regs.DR)} is stored back at ${bcHex(regs.AR, 3)}; ${zero ? `it is zero, so the next instruction is skipped: PC = ${bcHex(regs.PC, 3)}.` : 'it is not zero, so nothing is skipped.'}` };
        });
        break;
    }
  }
  const final = { ...regs };
  const changedData = words.filter((w) => !w.isCode && memory.get(w.addr) !== w.value);
  const memText = changedData.length ? ` Memory changed: ${changedData.map((w) => `${w.label ?? bcHex(w.addr, 3)} = ${bcHex(memory.get(w.addr)!)} (${bcSigned(memory.get(w.addr)!)})`).join(', ')}.` : '';
  const answer = halted
    ? `The program runs ${instr} instruction${instr === 1 ? '' : 's'} in ${cycles.length} clock cycles and halts with AC = ${bcHex(final.AC)} (${bcSigned(final.AC)}) and E = ${final.E}.${memText}`
    : `The program did not halt within ${BC_LIMITS.maxInstructions} instructions (${cycles.length} clock cycles); AC = ${bcHex(final.AC)} and E = ${final.E}. Check for a loop that never ends.${memText}`;
  return { input, start, words, cycles, instructions: instr, halted, final, memory, answer };
}
