/**
 * Scoreboarding (CDC 6600 style, as in Hennessy & Patterson): dynamic scheduling without renaming.
 * Each instruction goes through four stages: issue (in order; waits for a free functional unit of its
 * kind and for no active instruction writing the same register: structural and WAW hazards), read
 * operands (waits until every source has been written: RAW), execute (the unit's latency) and write
 * result (waits until every earlier instruction that still has to read the destination has read it:
 * WAR). A unit is free again the cycle after its instruction writes, and a value written in cycle w
 * can be read from cycle w + 1. Every stage of instruction i depends only on earlier instructions,
 * so the table is filled in one pass. Deterministic, no AI.
 */

export const SB_CLASSES = ['int', 'add', 'mult', 'div'] as const;
export type SbClass = (typeof SB_CLASSES)[number];
export const SB_LIMITS = { maxInstructions: 10, maxLatency: 60, maxUnits: 3 } as const;

const CLASS_NAME: Record<SbClass, string> = { int: 'Integer', add: 'Add', mult: 'Mult', div: 'Divide' };

export interface SbInstr {
  text: string;
  op: string;
  cls: SbClass;
  /** The register written, or null for a store. */
  dest: string | null;
  srcs: string[];
}

export interface SbInput {
  instrs: SbInstr[];
  latency: Record<SbClass, number>;
  units: Record<SbClass, number>;
}

export type SbStall = 'structural' | 'WAW' | 'RAW' | 'WAR';

export interface SbRow {
  unit: string;
  issue: number;
  read: number;
  complete: number;
  write: number;
  /** Instruction (0-based) whose result each source is read from, or −1 when the value was already in the register file. */
  producers: number[];
  /** Cycles lost at each stage, with the reasons. */
  stalls: { kind: SbStall; cycles: number }[];
  why: string[];
}

export interface SbResult {
  input: SbInput;
  /** Unit names in order, e.g. Integer, Add, Mult1, Mult2, Divide. */
  units: { name: string; cls: SbClass }[];
  rows: SbRow[];
  total: number;
  stallTotals: Record<SbStall, number>;
  lines: string[];
  answer: string;
}

export interface SbUnitStatus {
  name: string;
  busy: boolean;
  op: string;
  fi: string;
  fj: string;
  fk: string;
  qj: string;
  qk: string;
  rj: string;
  rk: string;
}

export interface SbSnapshot {
  cycle: number;
  /** What each instruction is doing at the end of this cycle. */
  stages: string[];
  units: SbUnitStatus[];
  /** Registers waiting for a result, and the unit that will write each. */
  regs: { reg: string; unit: string }[];
}

const FP_OPS: Record<string, SbClass> = {
  'ADD.D': 'add',
  ADDD: 'add',
  'ADD.S': 'add',
  'SUB.D': 'add',
  SUBD: 'add',
  'SUB.S': 'add',
  'MUL.D': 'mult',
  MULD: 'mult',
  MULTD: 'mult',
  'MUL.S': 'mult',
  'DIV.D': 'div',
  DIVD: 'div',
  'DIV.S': 'div',
};
const INT_OPS = new Set(['DADD', 'DSUB', 'DADDU', 'DSUBU', 'ADD', 'SUB', 'AND', 'OR', 'XOR', 'SLT']);
const LOADS = new Set(['L.D', 'LD', 'L.S', 'LW']);
const STORES = new Set(['S.D', 'SD', 'S.S', 'SW']);

const KNOWN = 'Use L.D, S.D, ADD.D, SUB.D, MUL.D, DIV.D, or DADD, DSUB, AND, OR for integers.';

function reg(x: string): string | null {
  const m = /^([FR])(\d{1,2})$/i.exec(x);
  if (!m || Number(m[2]) > 31) return null;
  return `${m[1]!.toUpperCase()}${Number(m[2])}`;
}

/** Parse the code (one instruction per line or separated by ;), the four latencies and the four unit counts. */
export function parseScoreboard(code: string, latencyText: string, unitText: string): { values?: SbInput; error?: string } {
  const lines = code
    .split(/[\n;]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { error: 'Type at least one instruction, like ADD.D F2, F4, F6.' };
  if (lines.length > SB_LIMITS.maxInstructions) return { error: `Use ${SB_LIMITS.maxInstructions} instructions or fewer.` };
  const instrs: SbInstr[] = [];
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n]!;
    const m = /^([A-Za-z.]+)\s*(.*)$/.exec(line)!;
    const op = m[1]!.toUpperCase();
    const ops = m[2]!
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const at = `Line ${n + 1}`;
    if (LOADS.has(op) || STORES.has(op)) {
      const load = LOADS.has(op);
      if (ops.length !== 2) return { error: `${at}: ${op} needs a register and an address, like ${op} F6, 34(R2).` };
      const r = reg(ops[0]!);
      if (!r) return { error: `${at}: "${ops[0]}" is not a register. Use F0 to F31 or R0 to R31.` };
      const a = /^(-?\d+)\s*\(\s*(\w+)\s*\)$/.exec(ops[1]!);
      const base = a ? reg(a[2]!) : null;
      if (!base || base[0] !== 'R') return { error: `${at}: "${ops[1]}" is not an address like 34(R2).` };
      const text = `${op} ${r}, ${Number(a![1])}(${base})`;
      instrs.push(load ? { text, op, cls: 'int', dest: r, srcs: [base] } : { text, op, cls: 'int', dest: null, srcs: [r, base] });
      continue;
    }
    const fp = FP_OPS[op];
    if (fp || INT_OPS.has(op)) {
      if (ops.length !== 3) return { error: `${at}: ${op} needs three registers, like ${op} ${fp ? 'F2, F4, F6' : 'R1, R2, R3'}.` };
      const rs: string[] = [];
      for (const o of ops) {
        const r = reg(o);
        if (!r) return { error: `${at}: "${o}" is not a register. Use F0 to F31 or R0 to R31.` };
        if (fp && r[0] !== 'F') return { error: `${at}: ${op} works on F registers, not ${r}.` };
        if (!fp && r[0] !== 'R') return { error: `${at}: ${op} works on R registers, not ${r}.` };
        rs.push(r);
      }
      instrs.push({ text: `${op} ${rs.join(', ')}`, op, cls: fp ?? 'int', dest: rs[0]!, srcs: [rs[1]!, rs[2]!] });
      continue;
    }
    return { error: `${at}: "${m[1]}" is not an instruction this lab knows. ${KNOWN}` };
  }
  const lat = latencyText.split(/[\s,]+/).filter(Boolean);
  if (lat.length !== 4) return { error: 'Type 4 latencies (integer, add, multiply, divide), like 1 2 10 40.' };
  const uni = unitText.split(/[\s,]+/).filter(Boolean);
  if (uni.length !== 4) return { error: 'Type 4 unit counts (integer, add, multiply, divide), like 1 1 2 1.' };
  const latency = {} as Record<SbClass, number>;
  const units = {} as Record<SbClass, number>;
  for (let i = 0; i < 4; i++) {
    const cls = SB_CLASSES[i]!;
    if (!/^\d+$/.test(lat[i]!) || Number(lat[i]) < 1 || Number(lat[i]) > SB_LIMITS.maxLatency)
      return { error: `Latency "${lat[i]}" must be a whole number from 1 to ${SB_LIMITS.maxLatency}.` };
    if (!/^\d+$/.test(uni[i]!) || Number(uni[i]) < 1 || Number(uni[i]) > SB_LIMITS.maxUnits) return { error: `Unit count "${uni[i]}" must be 1, 2 or 3.` };
    latency[cls] = Number(lat[i]);
    units[cls] = Number(uni[i]);
  }
  return { values: { instrs, latency, units } };
}

const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function solveScoreboard(input: SbInput): SbResult {
  const units: { name: string; cls: SbClass }[] = [];
  for (const cls of SB_CLASSES) {
    const k = input.units[cls];
    for (let j = 1; j <= k; j++) units.push({ name: k === 1 ? CLASS_NAME[cls] : `${CLASS_NAME[cls]}${j}`, cls });
  }
  const freeAt = units.map(() => 1);
  const lastUser = units.map(() => -1);
  const rows: SbRow[] = [];
  const stallTotals: Record<SbStall, number> = { structural: 0, WAW: 0, RAW: 0, WAR: 0 };
  const ins = input.instrs;
  for (let i = 0; i < ins.length; i++) {
    const I = ins[i]!;
    const base = i === 0 ? 1 : rows[i - 1]!.issue + 1;
    const mine = units.map((u, k) => k).filter((k) => units[k]!.cls === I.cls);
    const unitFree = Math.min(...mine.map((k) => freeAt[k]!));
    let waw = 0;
    let wawBy = -1;
    if (I.dest)
      for (let j = 0; j < i; j++)
        if (ins[j]!.dest === I.dest && rows[j]!.write + 1 > waw) {
          waw = rows[j]!.write + 1;
          wawBy = j;
        }
    const issue = Math.max(base, unitFree, waw);
    const u = mine.find((k) => freeAt[k]! <= issue)!;
    const why: string[] = [];
    const stalls: { kind: SbStall; cycles: number }[] = [];
    if (issue > base) {
      // Charge the lost cycles to the later of the two causes; name both when they end together.
      if (unitFree === issue) {
        const k = mine.reduce((a, b) => (freeAt[b]! < freeAt[a]! ? b : a));
        why.push(`issue waits for a free ${CLASS_NAME[I.cls]} unit (${units[k]!.name} is busy with ${lastUser[k]! + 1} until it writes in cycle ${freeAt[k]! - 1})`);
      }
      if (waw === issue) why.push(`issue waits for WAW on ${I.dest}: ${wawBy + 1} writes it in cycle ${waw - 1}`);
      const kind: SbStall = waw === issue && unitFree !== issue ? 'WAW' : 'structural';
      stalls.push({ kind, cycles: issue - base });
    }
    let read = issue + 1;
    const producers: number[] = [];
    const rawWhy: string[] = [];
    for (const s of I.srcs) {
      let p = -1;
      for (let j = 0; j < i; j++) if (ins[j]!.dest === s) p = j;
      producers.push(p);
      if (p >= 0 && rows[p]!.write + 1 > issue + 1) read = Math.max(read, rows[p]!.write + 1);
    }
    if (read > issue + 1) {
      I.srcs.forEach((s, k) => {
        const p = producers[k]!;
        if (p >= 0 && rows[p]!.write + 1 === read && !rawWhy.some((w) => w.includes(` ${s} `))) rawWhy.push(`RAW on ${s} from ${p + 1}, written in cycle ${read - 1}`);
      });
      why.push(`read waits for ${list(rawWhy)}`);
      stalls.push({ kind: 'RAW', cycles: read - issue - 1 });
    }
    const complete = read + input.latency[I.cls];
    let write = complete + 1;
    let warBy = -1;
    if (I.dest)
      for (let k = 0; k < i; k++)
        if (ins[k]!.srcs.includes(I.dest) && rows[k]!.read + 1 > write) {
          write = rows[k]!.read + 1;
          warBy = k;
        }
    if (warBy >= 0) {
      why.push(`write waits for WAR on ${I.dest}: ${warBy + 1} reads it in cycle ${write - 1}`);
      stalls.push({ kind: 'WAR', cycles: write - complete - 1 });
    }
    for (const st of stalls) stallTotals[st.kind] += st.cycles;
    freeAt[u] = write + 1;
    lastUser[u] = i;
    rows.push({ unit: units[u]!.name, issue, read, complete, write, producers, stalls, why });
  }
  const total = Math.max(...rows.map((r) => r.write));
  const lastIdx = rows.findIndex((r) => r.write === total);

  const groups = SB_CLASSES.map((cls) => {
    const names = units.filter((u) => u.cls === cls).map((u) => u.name);
    return `${list(names)} (${input.latency[cls]} cycle${input.latency[cls] === 1 ? '' : 's'})`;
  });
  const lines = [`Units and execution latencies: ${list(groups)}. Issue is in order, one instruction a cycle.`];
  rows.forEach((r, i) => {
    lines.push(`${i + 1}. ${ins[i]!.text} on ${r.unit}: issue ${r.issue}, read operands ${r.read}, execution done ${r.complete}, write result ${r.write}${r.why.length ? `; ${r.why.join('; ')}` : ''}.`);
  });
  const parts = (['structural', 'WAW', 'RAW', 'WAR'] as const).filter((k) => stallTotals[k] > 0).map((k) => `${k} ${stallTotals[k]}`);
  lines.push(parts.length ? `Stall cycles by cause: ${parts.join(', ')}.` : 'No instruction waited: there are no hazards here.');
  const answer = `The ${ins.length === 1 ? 'instruction finishes' : `${ins.length} instructions finish`} in cycle ${total}, when ${lastIdx + 1} (${ins[lastIdx]!.text}) writes its result.`;
  return { input, units, rows, total, stallTotals, lines, answer };
}

/** The scoreboard's three tables at the end of a cycle. */
export function scoreboardAt(r: SbResult, cycle: number): SbSnapshot {
  const ins = r.input.instrs;
  const stages = r.rows.map((x) => {
    if (cycle < x.issue) return 'not issued';
    if (cycle === x.issue) return 'issued';
    if (cycle < x.read) return 'waiting for operands';
    if (cycle === x.read) return 'read operands';
    if (cycle < x.complete) return 'executing';
    if (cycle === x.complete) return 'execution done';
    if (cycle < x.write) return 'waiting to write';
    if (cycle === x.write) return 'wrote result';
    return 'finished';
  });
  const active = (i: number) => r.rows[i]!.issue <= cycle && cycle < r.rows[i]!.write;
  const units: SbUnitStatus[] = r.units.map((u) => {
    const i = r.rows.findIndex((x, k) => x.unit === u.name && active(k));
    if (i < 0) return { name: u.name, busy: false, op: '', fi: '', fj: '', fk: '', qj: '', qk: '', rj: '', rk: '' };
    const I = ins[i]!;
    const x = r.rows[i]!;
    const q = (k: number) => {
      const p = x.producers[k];
      return p !== undefined && p >= 0 && cycle < x.read && r.rows[p]!.write > cycle ? r.rows[p]!.unit : '';
    };
    const qj = q(0);
    const qk = q(1);
    const ready = (qx: string, has: boolean) => (!has ? '' : cycle < x.read && !qx ? 'Yes' : 'No');
    return { name: u.name, busy: true, op: I.op, fi: I.dest ?? '', fj: I.srcs[0] ?? '', fk: I.srcs[1] ?? '', qj, qk, rj: ready(qj, I.srcs.length > 0), rk: ready(qk, I.srcs.length > 1) };
  });
  const regs: { reg: string; unit: string }[] = [];
  ins.forEach((I, i) => {
    if (I.dest && active(i)) regs.push({ reg: I.dest, unit: r.rows[i]!.unit });
  });
  regs.sort((a, b) => (a.reg[0] === b.reg[0] ? Number(a.reg.slice(1)) - Number(b.reg.slice(1)) : a.reg < b.reg ? -1 : 1));
  return { cycle, stages, units, regs };
}
