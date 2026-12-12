/**
 * Data hazards in the classic five-stage pipeline (IF ID EX MEM WB), with and without forwarding.
 * Instructions are issued in order, one per cycle. An instruction that needs a value that is not
 * ready yet waits in ID (a stall), and the one behind it waits in IF.
 *  - Without forwarding a value is read from the register file in ID; the file is written in the
 *    first half of WB and read in the second half, so the last ID cycle may be the producer's WB.
 *  - With forwarding an ALU result can be used in the next cycle's EX (EX/MEM → EX) and a loaded
 *    value one cycle later (MEM/WB → EX), so only a load followed at once by a use stalls.
 *    Store data is needed only in MEM, so it can be forwarded there.
 * Separate instruction and data memories (no structural hazards), no branches. Deterministic, no AI.
 */

export const HAZARD_LIMITS = { maxInstructions: 10 } as const;
export const HAZARD_STAGES = ['IF', 'ID', 'EX', 'MEM', 'WB'] as const;

const R_OPS = ['ADD', 'SUB', 'AND', 'OR', 'XOR', 'SLT'] as const;
const I_OPS = ['ADDI', 'SUBI', 'ANDI', 'ORI'] as const;

export interface HazInstr {
  op: string;
  /** Register written, or null (SW, NOP, or R0). */
  dest: number | null;
  /** Registers needed in EX (ALU operands, address base). */
  exSrc: number[];
  /** Register needed in MEM (the value a store writes). */
  memSrc: number | null;
  text: string;
}

export interface HazInput {
  instrs: HazInstr[];
  forwarding: boolean;
}

export type HazCell = '' | 'IF' | 'ID' | 'EX' | 'MEM' | 'WB' | 'st';

export interface HazDep {
  reg: number;
  from: number;
  /** Where the value comes from: 'register file', 'EX/MEM → EX', 'MEM/WB → EX', 'EX/MEM → MEM' or 'MEM/WB → MEM'. */
  via: string;
}

export interface HazRow {
  text: string;
  /** Cycle (from 1) each stage starts: IF, ID, EX, MEM, WB. */
  at: [number, number, number, number, number];
  /** Cycles held in ID waiting for a value. */
  stalls: number;
  deps: HazDep[];
  /** Registers whose values the stall waits for. */
  waitFor: number[];
  cells: HazCell[];
}

export interface HazRun {
  rows: HazRow[];
  cycles: number;
  stalls: number;
}

export interface HazResult {
  input: HazInput;
  run: HazRun;
  /** The same code with forwarding switched the other way. */
  other: HazRun;
  /** One sentence per cycle saying what each stage holds. */
  notes: string[];
  answer: string;
}

const regName = (r: number) => `R${r}`;

function parseReg(tok: string, line: number): { r?: number; error?: string } {
  const m = /^[Rr](\d{1,2})$/.exec(tok);
  if (!m || Number(m[1]) > 31) return { error: `Line ${line}: "${tok}" is not a register. Use R0 to R31.` };
  return { r: Number(m[1]) };
}

export function parseHazards(text: string, forwarding: boolean): { values?: HazInput; error?: string } {
  const lines = text
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one instruction per line, such as ADD R3, R1, R2.' };
  if (lines.length > HAZARD_LIMITS.maxInstructions) return { error: `Use at most ${HAZARD_LIMITS.maxInstructions} instructions.` };
  const instrs: HazInstr[] = [];
  for (const [i, line] of lines.entries()) {
    const n = i + 1;
    const m = /^([A-Za-z]+)\s*(.*)$/.exec(line);
    const op = (m?.[1] ?? line).toUpperCase();
    const args = (m?.[2] ?? '').replace(/\s+/g, '').split(',').filter(Boolean);
    const dest = (r: number) => (r === 0 ? null : r);
    if (op === 'NOP') {
      if (args.length) return { error: `Line ${n}: NOP takes nothing after it.` };
      instrs.push({ op, dest: null, exSrc: [], memSrc: null, text: 'NOP' });
    } else if ((R_OPS as readonly string[]).includes(op)) {
      if (args.length !== 3) return { error: `Line ${n}: ${op} needs three registers, such as ${op} R3, R1, R2.` };
      const rs: number[] = [];
      for (const a of args) {
        const p = parseReg(a, n);
        if (p.error) return { error: p.error };
        rs.push(p.r!);
      }
      instrs.push({ op, dest: dest(rs[0]!), exSrc: [rs[1]!, rs[2]!], memSrc: null, text: `${op} R${rs[0]}, R${rs[1]}, R${rs[2]}` });
    } else if ((I_OPS as readonly string[]).includes(op)) {
      if (args.length !== 3 || !/^-?\d{1,5}$/.test(args[2]!)) return { error: `Line ${n}: ${op} needs two registers and a number, such as ${op} R2, R1, 4.` };
      const a = parseReg(args[0]!, n);
      if (a.error) return { error: a.error };
      const b = parseReg(args[1]!, n);
      if (b.error) return { error: b.error };
      instrs.push({ op, dest: dest(a.r!), exSrc: [b.r!], memSrc: null, text: `${op} R${a.r}, R${b.r}, ${Number(args[2])}` });
    } else if (op === 'LW' || op === 'SW') {
      const mm = args.length === 2 ? /^(-?\d{1,5})\(([^)]+)\)$/.exec(args[1]!) : null;
      if (!mm) return { error: `Line ${n}: ${op} needs a register and an address, such as ${op} R1, 8(R2).` };
      const a = parseReg(args[0]!, n);
      if (a.error) return { error: a.error };
      const b = parseReg(mm[2]!, n);
      if (b.error) return { error: b.error };
      const t = `${op} R${a.r}, ${Number(mm[1])}(R${b.r})`;
      if (op === 'LW') instrs.push({ op, dest: dest(a.r!), exSrc: [b.r!], memSrc: null, text: t });
      else instrs.push({ op, dest: null, exSrc: [b.r!], memSrc: a.r!, text: t });
    } else {
      return { error: `Line ${n}: "${m?.[1] ?? line}" is not an instruction here. Use ADD, SUB, AND, OR, XOR, SLT, ADDI, SUBI, ANDI, ORI, LW, SW or NOP.` };
    }
  }
  return { values: { instrs, forwarding } };
}

/** The latest earlier instruction that writes r (R0 is always 0 and never written). */
function producer(instrs: HazInstr[], i: number, r: number): number {
  if (r === 0) return -1;
  for (let j = i - 1; j >= 0; j--) if (instrs[j]!.dest === r) return j;
  return -1;
}

function runPipeline(instrs: HazInstr[], forwarding: boolean): HazRun {
  const rows: HazRow[] = [];
  for (const [i, ins] of instrs.entries()) {
    const prev = rows[i - 1];
    const IF = prev ? prev.at[1] : 1;
    const ID = Math.max(IF + 1, prev ? prev.at[2] : 0);
    let EX = ID + 1;
    const needs: { reg: number; from: number; inMem: boolean }[] = [];
    for (const reg of new Set(ins.exSrc)) {
      const j = producer(instrs, i, reg);
      if (j >= 0) needs.push({ reg, from: j, inMem: false });
    }
    if (ins.memSrc !== null) {
      const j = producer(instrs, i, ins.memSrc);
      if (j >= 0) needs.push({ reg: ins.memSrc, from: j, inMem: true });
    }
    const req = needs.map((nd) => {
      const p = rows[nd.from]!;
      const isLoad = instrs[nd.from]!.op === 'LW';
      // Without forwarding: read in the last ID cycle, which may be the producer's WB.
      if (!forwarding) return p.at[4] + 1;
      // Store data is needed in MEM: one cycle after the value is ready, so never a stall.
      if (nd.inMem) return isLoad ? p.at[3] : p.at[2];
      return (isLoad ? p.at[3] : p.at[2]) + 1;
    });
    for (const q of req) EX = Math.max(EX, q);
    const at: HazRow['at'] = [IF, ID, EX, EX + 1, EX + 2];
    const lastRead = EX - 1; // the last cycle in ID, when registers are read
    const deps: HazDep[] = needs.map((nd) => {
      const p = rows[nd.from]!;
      let via: string;
      if (!forwarding || lastRead >= p.at[4]) via = 'register file';
      else if (EX === p.at[3] && instrs[nd.from]!.op !== 'LW') via = 'EX/MEM → EX';
      else if (EX === p.at[4]) via = 'MEM/WB → EX';
      else via = 'MEM/WB → MEM';
      return { reg: nd.reg, from: nd.from, via };
    });
    const waitFor = EX > ID + 1 ? [...new Set(needs.filter((_, k) => req[k] === EX).map((nd) => nd.reg))] : [];
    rows.push({ text: ins.text, at, stalls: EX - ID - 1, deps, waitFor, cells: [] });
  }
  const cycles = rows.length ? rows[rows.length - 1]!.at[4] : 0;
  for (const row of rows) {
    const cells: HazCell[] = new Array<HazCell>(cycles).fill('');
    const [IF, ID, EX, MEM, WB] = row.at;
    for (let t = IF; t < ID; t++) cells[t - 1] = t === IF ? 'IF' : 'st';
    for (let t = ID; t < EX; t++) cells[t - 1] = t === ID ? 'ID' : 'st';
    cells[EX - 1] = 'EX';
    cells[MEM - 1] = 'MEM';
    cells[WB - 1] = 'WB';
    row.cells = cells;
  }
  return { rows, cycles, stalls: rows.reduce((a, r) => a + r.stalls, 0) };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function solveHazards(input: HazInput): HazResult {
  const run = runPipeline(input.instrs, input.forwarding);
  const other = runPipeline(input.instrs, !input.forwarding);
  const notes: string[] = [];
  for (let t = 1; t <= run.cycles; t++) {
    const parts: string[] = [];
    for (const stage of HAZARD_STAGES) {
      const k = run.rows.findIndex((r) => r.cells[t - 1] === stage || (r.cells[t - 1] === 'st' && stage === (t < r.at[1] ? 'IF' : 'ID')));
      if (k < 0) continue;
      const r = run.rows[k]!;
      const held = r.cells[t - 1] === 'st' ? ' (stalled)' : '';
      const fw = stage === 'EX' || stage === 'MEM' ? r.deps.filter((d) => d.via.endsWith(stage)).map((d) => `${regName(d.reg)} from ${d.via.split(' ')[0]}`) : [];
      parts.push(`${stage} ${k + 1}${held}${fw.length ? ` (${fw.join(', ')})` : ''}`);
    }
    notes.push(`Cycle ${t}: ${parts.join(', ')}.`);
  }
  const mode = input.forwarding ? 'With forwarding' : 'Without forwarding';
  const otherMode = input.forwarding ? 'without forwarding' : 'with forwarding';
  const causes = run.rows
    .map((r, i) => ({ r, i }))
    .filter((x) => x.r.stalls > 0)
    .map((x) => `${x.i + 1} waits ${plural(x.r.stalls, 'cycle')} for ${x.r.waitFor.map(regName).join(' and ')}`);
  const answer = `${mode}: ${plural(run.cycles, 'cycle')} for ${plural(run.rows.length, 'instruction')}, ${plural(run.stalls, 'stall')}${causes.length ? ` (instruction ${causes.join('; ')})` : ''}. ${otherMode[0]!.toUpperCase()}${otherMode.slice(1)}: ${plural(other.cycles, 'cycle')}, ${plural(other.stalls, 'stall')}.`;
  return { input, run, other, notes, answer };
}
