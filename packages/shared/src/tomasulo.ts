import { parseScoreboard, type SbInstr } from './scoreboard';

/**
 * Tomasulo's algorithm with reservation stations and one common data bus (CDB), as in Hennessy &
 * Patterson. Issue is in order, one instruction a cycle, into a free station; a source that is not
 * ready is replaced by the station that will produce it, which removes WAR and WAW hazards. Execution
 * starts the cycle after the last operand is broadcast. One result a cycle goes on the CDB, oldest
 * first; its station can be used again the cycle after. Deterministic, no AI.
 */

export const TOMASULO_LIMITS = { maxInstructions: 10, maxLatency: 60, maxStations: 5 } as const;
export const TOMASULO_POOLS = ['mem', 'add', 'mult'] as const;
export type TomasuloPool = (typeof TOMASULO_POOLS)[number];
const POOL_NAME: Record<TomasuloPool, string> = { mem: 'Mem', add: 'Add', mult: 'Mult' };

export interface TomasuloInput {
  instrs: SbInstr[];
  /** Cycles for a load or store, an add or subtract, a multiply and a divide. */
  latency: { mem: number; add: number; mult: number; div: number };
  stations: Record<TomasuloPool, number>;
}

export interface TomasuloRow {
  station: string;
  issue: number;
  start: number;
  done: number;
  write: number;
  /** Instruction (0-based) that supplies each source, or −1 when the register file has the value. */
  producers: number[];
  /** Cycles lost waiting for a station, for operands (or memory order) and for the CDB. */
  waits: { station: number; operands: number; bus: number };
  why: string[];
}

export interface TomasuloResult {
  input: TomasuloInput;
  stations: { name: string; pool: TomasuloPool }[];
  rows: TomasuloRow[];
  total: number;
  /** Name dependences that a machine without renaming would have to stall for. */
  renamed: { kind: 'WAR' | 'WAW'; reg: string; from: number; to: number }[];
  lines: string[];
  answer: string;
}

export interface TomasuloStation {
  name: string;
  busy: boolean;
  op: string;
  vj: string;
  vk: string;
  qj: string;
  qk: string;
  address: string;
}

export interface TomasuloSnapshot {
  stages: string[];
  stations: TomasuloStation[];
  /** Registers waiting for a result, and the station that will supply it. */
  regs: { reg: string; station: string }[];
}

const poolOf = (i: SbInstr): TomasuloPool => (i.cls === 'int' ? 'mem' : i.cls === 'add' ? 'add' : 'mult');
const isStore = (i: SbInstr) => i.dest === null;
const addressOf = (i: SbInstr) => (i.cls === 'int' ? i.text.split(', ')[1]! : '');

export function parseTomasulo(code: string, latencyText: string, stationText: string): { values?: TomasuloInput; error?: string } {
  const p = parseScoreboard(code, '1 1 1 1', '1 1 1 1');
  if (!p.values) return { error: p.error };
  const { instrs } = p.values;
  const bad = instrs.findIndex((i) => i.cls === 'int' && !/^[LS]/.test(i.op));
  const at = bad >= 0 ? bad : instrs.findIndex((i) => i.cls === 'int' && (i.dest ?? i.srcs[0]!)[0] !== 'F');
  if (bad >= 0 || at >= 0) return { error: `Line ${at + 1}: this lab follows floating-point code. Use L.D, S.D, ADD.D, SUB.D, MUL.D or DIV.D with F registers.` };
  const whole = (text: string) => text.split(/[\s,]+/).filter(Boolean);
  const lat = whole(latencyText);
  if (lat.length !== 4) return { error: 'Type 4 latencies (load or store, add, multiply, divide), like 2 2 10 40.' };
  for (const x of lat) if (!/^\d+$/.test(x) || Number(x) < 1 || Number(x) > TOMASULO_LIMITS.maxLatency) return { error: `Latency "${x}" must be a whole number from 1 to ${TOMASULO_LIMITS.maxLatency}.` };
  const st = whole(stationText);
  if (st.length !== 3) return { error: 'Type 3 station counts (load/store, add, multiply/divide), like 3 3 2.' };
  for (const x of st) if (!/^\d+$/.test(x) || Number(x) < 1 || Number(x) > TOMASULO_LIMITS.maxStations) return { error: `Station count "${x}" must be a whole number from 1 to ${TOMASULO_LIMITS.maxStations}.` };
  const [mem, add, mult, div] = lat.map(Number) as [number, number, number, number];
  const [sm, sa, sx] = st.map(Number) as [number, number, number];
  return { values: { instrs, latency: { mem, add, mult, div }, stations: { mem: sm, add: sa, mult: sx } } };
}

export function solveTomasulo(input: TomasuloInput): TomasuloResult {
  const ins = input.instrs;
  const stations = TOMASULO_POOLS.flatMap((pool) => Array.from({ length: input.stations[pool] }, (_, k) => ({ name: `${POOL_NAME[pool]}${k + 1}`, pool })));
  const rows: TomasuloRow[] = [];
  const holder: number[] = stations.map(() => -1);
  const latency = (i: SbInstr) => (i.cls === 'int' ? input.latency.mem : input.latency[i.cls]);
  // Earlier memory instructions to the same address that this one must follow (two loads may overlap).
  const memBefore = ins.map((x, i) => ins.flatMap((y, j) => (j < i && addressOf(x) && addressOf(x) === addressOf(y) && (isStore(x) || isStore(y)) ? [j] : [])));
  let next = 0;
  let finished = 0;
  let stationWait = '';
  for (let cycle = 1; finished < ins.length; cycle++) {
    // Issue: a station written in the last cycle is already free.
    if (next < ins.length) {
      const I = ins[next]!;
      const k = stations.findIndex((s, n) => s.pool === poolOf(I) && (holder[n]! < 0 || (rows[holder[n]!]!.write > 0 && rows[holder[n]!]!.write < cycle)));
      const ideal = next === 0 ? 1 : rows[next - 1]!.issue + 1;
      if (k >= 0) {
        holder[k] = next;
        const producers = I.srcs.map((s) => {
          let p = -1;
          for (let j = 0; j < next; j++) if (ins[j]!.dest === s) p = j;
          return p;
        });
        rows.push({ station: stations[k]!.name, issue: cycle, start: 0, done: 0, write: 0, producers, waits: { station: cycle - ideal, operands: 0, bus: 0 }, why: cycle > ideal ? [stationWait] : [] });
        next++;
      } else stationWait = `issue waits for a free ${POOL_NAME[poolOf(I)]} station`;
    }
    // Start: every operand was broadcast in an earlier cycle.
    rows.forEach((r, i) => {
      if (r.start || cycle <= r.issue) return;
      const need = [...r.producers.filter((p) => p >= 0), ...memBefore[i]!];
      if (need.some((p) => !rows[p]!.write || rows[p]!.write >= cycle)) return;
      r.start = cycle;
      r.done = cycle + latency(ins[i]!) - 1;
      r.waits.operands = cycle - r.issue - 1;
      if (r.waits.operands) {
        const lastOf = need.filter((p) => rows[p]!.write === cycle - 1);
        const names = [...new Set(lastOf.map((p) => (r.producers.includes(p) ? `${ins[p]!.dest} from ${rows[p]!.station} (${p + 1})` : `${p + 1} to finish with ${addressOf(ins[i]!)}`)))];
        r.why.push(`execution waits for ${names.join(' and ')} until cycle ${cycle - 1}`);
      }
    });
    // Write: stores go to memory; everything else shares the one bus, oldest instruction first.
    let busy = -1;
    rows.forEach((r, i) => {
      if (r.write || !r.done || r.done >= cycle) return;
      if (isStore(ins[i]!)) r.write = cycle;
      else if (busy < 0) {
        r.write = cycle;
        busy = i;
      } else return;
      r.waits.bus = cycle - r.done - 1;
      if (r.waits.bus) r.why.push(`the bus was busy with an older result for ${r.waits.bus} cycle${r.waits.bus === 1 ? '' : 's'}`);
      finished++;
    });
  }
  const renamed: TomasuloResult['renamed'] = [];
  ins.forEach((x, i) => {
    if (!x.dest) return;
    for (let j = i - 1; j >= 0; j--)
      if (ins[j]!.dest === x.dest) {
        renamed.push({ kind: 'WAW', reg: x.dest, from: j, to: i });
        break;
      }
    // Readers of the old value since it was last written.
    for (let j = i - 1; j >= 0; j--) {
      if (ins[j]!.srcs.includes(x.dest)) renamed.push({ kind: 'WAR', reg: x.dest, from: j, to: i });
      if (ins[j]!.dest === x.dest) break;
    }
  });
  const total = Math.max(...rows.map((r) => r.write));
  const last = rows.findIndex((r) => r.write === total);
  const sum = (k: keyof TomasuloRow['waits']) => rows.reduce((a, r) => a + r.waits[k], 0);
  const early = rows.flatMap((r, i) => (rows.some((q, j) => j < i && q.write > r.write) ? [i + 1] : []));
  const lines = rows.map((r, i) => `${i + 1}. ${ins[i]!.text} in ${r.station}: issue ${r.issue}, execute ${r.start === r.done ? r.start : `${r.start}–${r.done}`}, write ${r.write}${r.why.length ? `; ${r.why.join('; ')}` : ''}.`);
  lines.push(`Cycles spent waiting: for a station ${sum('station')}, for operands ${sum('operands')}, for the bus ${sum('bus')}.`);
  lines.push(
    renamed.length
      ? `Hazards removed by renaming: ${renamed.map((h) => `${h.kind} on ${h.reg} (${h.from + 1} and ${h.to + 1})`).join(', ')}.`
      : 'There are no WAR or WAW hazards here for renaming to remove.',
  );
  lines.push(early.length ? `Out of order: ${early.join(', ')} wrote before an older instruction.` : 'The results happen to be written in program order.');
  return {
    input,
    stations,
    rows,
    total,
    renamed,
    lines,
    answer: `The ${ins.length === 1 ? 'instruction finishes' : `${ins.length} instructions finish`} in cycle ${total}, when ${last + 1} (${ins[last]!.text}) writes its result.`,
  };
}

/** The reservation stations and register status at the end of a cycle. */
export function tomasuloAt(r: TomasuloResult, cycle: number): TomasuloSnapshot {
  const ins = r.input.instrs;
  const stages = r.rows.map((x, i) => {
    if (cycle < x.issue) return 'not issued';
    if (cycle === x.issue) return `issued to ${x.station}`;
    if (cycle < x.start) return 'waiting for operands';
    if (cycle <= x.done) return `executing, ${x.done - cycle} left`;
    if (cycle < x.write) return 'waiting for the bus';
    if (cycle === x.write) return isStore(ins[i]!) ? 'stored in memory' : 'result on the bus';
    return 'finished';
  });
  const active = (i: number) => r.rows[i]!.issue <= cycle && cycle < r.rows[i]!.write;
  const stations = r.stations.map((s) => {
    const i = r.rows.findIndex((x, k) => x.station === s.name && active(k));
    if (i < 0) return { name: s.name, busy: false, op: '', vj: '', vk: '', qj: '', qk: '', address: '' };
    const I = ins[i]!;
    const x = r.rows[i]!;
    const waiting = (k: number) => {
      const p = x.producers[k];
      return p !== undefined && p >= 0 && r.rows[p]!.write > cycle ? r.rows[p]!.station : '';
    };
    const value = (k: number) => {
      if (I.srcs[k] === undefined || waiting(k)) return '';
      const p = x.producers[k]!;
      return p >= 0 ? `result ${p + 1}` : I.srcs[k]!;
    };
    // The base register of a load or store belongs to the address, not to Vj or Vk.
    const first = I.cls !== 'int' || isStore(I);
    return {
      name: s.name,
      busy: true,
      op: I.op,
      vj: first ? value(0) : '',
      vk: I.cls === 'int' ? '' : value(1),
      qj: first ? waiting(0) : '',
      qk: I.cls === 'int' ? '' : waiting(1),
      address: addressOf(I),
    };
  });
  // Only the newest issued writer of a register owns it.
  const owner = new Map<string, number>();
  ins.forEach((x, i) => {
    if (x.dest && r.rows[i]!.issue <= cycle) owner.set(x.dest, i);
  });
  const regs = [...owner].filter(([, i]) => active(i)).map(([reg, i]) => ({ reg, station: r.rows[i]!.station }));
  regs.sort((a, b) => Number(a.reg.slice(1)) - Number(b.reg.slice(1)));
  return { stages, stations, regs };
}
