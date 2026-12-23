/**
 * Races in asynchronous sequential circuits. A flow table gives the next state Y for every state y
 * and input x. When two or more state variables must change together, they never change at exactly
 * the same time: every order is followed (general multiple-winner model), and the lab says whether
 * the race is harmless, critical, or leads to endless changes. Deterministic, no AI.
 */

export interface AsyncTable {
  /** Number of state variables, 2 or 3. */
  bits: 2 | 3;
  /** Names of the input columns in the order typed: 0 1, or 00 01 11 10. */
  columns: string[];
  /** next[state][column]. */
  next: number[][];
}

export type AsyncKind = 'stable' | 'direct' | 'noncritical' | 'critical' | 'cycle';

export interface AsyncMove {
  from: number;
  to: number;
  /** The variables (from the left, 0 first) that change in this move. */
  changed: number[];
}

export interface AsyncCase {
  start: number;
  /** Column in which the start is stable, and the column after the input has changed. */
  from: number;
  to: number;
  kind: AsyncKind;
  /** Every state that can appear, the start first. */
  reach: number[];
  moves: AsyncMove[];
  /** States with two or more variables to change. */
  races: number[];
  ends: number[];
  /** States of endless changes that no delay can stop. */
  loop: number[];
  lines: string[];
  answer: string;
}

export interface AsyncResult {
  table: AsyncTable;
  /** Every stable total state with every change of one input bit. */
  cases: AsyncCase[];
  answer: string;
}

export const ASYNC_KIND_NAME: Record<AsyncKind, string> = {
  stable: 'no change',
  direct: 'no race',
  noncritical: 'noncritical race',
  critical: 'critical race',
  cycle: 'endless changes',
};

const bin2 = (v: number, n: number) => v.toString(2).padStart(n, '0');
export const asyncState = (t: AsyncTable, s: number): string => bin2(s, t.bits);

export function parseAsync(text: string): { values?: AsyncTable; error?: string } {
  const rows = text.split('\n').map((x) => x.trim()).filter(Boolean);
  if (rows.length !== 4 && rows.length !== 8) return { error: 'Type 4 rows for two state variables or 8 rows for three, such as 00: 00 11.' };
  const bits = rows.length === 4 ? 2 : 3;
  const next: number[][] = Array.from({ length: rows.length }, () => []);
  let cols = 0;
  for (const row of rows) {
    const m = /^([01]+)\s*:\s*(.*)$/.exec(row);
    if (!m) return { error: `"${row.slice(0, 20)}" does not begin with a state and a colon, such as 01:.` };
    if (m[1]!.length !== bits) return { error: `State ${m[1]} must have ${bits} digits, because there are ${rows.length} rows.` };
    const s = parseInt(m[1]!, 2);
    if (next[s]!.length) return { error: `State ${m[1]} is there twice.` };
    const cells = m[2]!.split(/[\s,|]+/).filter(Boolean);
    if (cells.length !== 2 && cells.length !== 4) return { error: `Row ${m[1]}: give 2 next states (x = 0 and 1) or 4 (x = 00, 01, 11, 10).` };
    if (cols && cells.length !== cols) return { error: `Row ${m[1]} has ${cells.length} next states, but the first row has ${cols}.` };
    cols = cells.length;
    const bad = cells.find((c) => !new RegExp(`^[01]{${bits}}$`).test(c));
    if (bad) return { error: `Row ${m[1]}: ${bad.slice(0, 8)} is not a state. Use ${bits} digits, 0 or 1.` };
    next[s] = cells.map((c) => parseInt(c, 2));
  }
  const table: AsyncTable = { bits, columns: cols === 2 ? ['0', '1'] : ['00', '01', '11', '10'], next };
  if (!next.some((r, s) => r.includes(s))) return { error: 'No state is stable anywhere: at least one next state must equal its own row.' };
  return { values: table };
}

/** Variables that must change in state s under column c, from the left. */
export function asyncExcited(t: AsyncTable, s: number, c: number): number[] {
  const d = s ^ t.next[s]![c]!;
  return Array.from({ length: t.bits }, (_, i) => i).filter((i) => (d >> (t.bits - 1 - i)) & 1);
}

export function solveAsyncCase(t: AsyncTable, start: number, from: number, to: number): AsyncCase {
  const nm = (s: number) => asyncState(t, s);
  const reach = [start];
  const moves: AsyncMove[] = [];
  for (const s of reach) {
    const ex = asyncExcited(t, s, to);
    // Any group of the waiting variables can be first; then the circuit looks at its new state.
    for (let k = 1; k < 2 ** ex.length; k++) {
      const changed = ex.filter((_, i) => (k >> i) & 1);
      const n = changed.reduce((a, i) => a ^ (1 << (t.bits - 1 - i)), s);
      moves.push({ from: s, to: n, changed });
      if (!reach.includes(n)) reach.push(n);
    }
  }
  const ends = reach.filter((s) => t.next[s]![to] === s).sort((a, b) => a - b);
  const races = reach.filter((s) => asyncExcited(t, s, to).length > 1);
  // Which states can come again: a and b belong together when each can be reached from the other.
  const can = new Map(reach.map((s) => [s, new Set<number>()]));
  for (const s of reach) {
    const seen = can.get(s)!;
    const todo = [s];
    for (const a of todo) for (const m of moves) if (m.from === a && !seen.has(m.to)) { seen.add(m.to); todo.push(m.to); }
  }
  let loop: number[] = [];
  for (const s of reach) {
    const group = reach.filter((q) => can.get(s)!.has(q) && can.get(q)!.has(s));
    if (!group.length) continue;
    // A variable that waits through the whole loop, always for the same change, must change in the
    // end, because every delay is finite. Such a loop cannot last.
    const leaves = Array.from({ length: t.bits }, (_, i) => i).some((i) => {
      const bit = (q: number) => (q >> (t.bits - 1 - i)) & 1;
      return group.every((q) => bit(q) === bit(group[0]!) && asyncExcited(t, q, to).includes(i));
    });
    if (!leaves) {
      loop = group;
      break;
    }
  }
  const kind: AsyncKind = t.next[start]![to] === start ? 'stable' : loop.length ? 'cycle' : ends.length > 1 ? 'critical' : races.length ? 'noncritical' : 'direct';
  const vars = (v: number[]) => v.map((i) => `y${i + 1}`).join(' and ');
  const lines = reach.map((s) => {
    const ex = asyncExcited(t, s, to);
    if (!ex.length) return `${nm(s)}: the next state is ${nm(s)} too, so it is stable.`;
    const outs = [...new Set(moves.filter((m) => m.from === s).map((m) => nm(m.to)))];
    return ex.length === 1 ? `${nm(s)}: next state ${nm(t.next[s]![to]!)}. Only ${vars(ex)} changes, so the circuit goes to ${outs[0]}.` : `${nm(s)}: next state ${nm(t.next[s]![to]!)}. ${vars(ex)} must change: a race. The circuit can go to ${outs.join(', ')}.`;
  });
  const lead = `From ${nm(start)}, x changes from ${t.columns[from]} to ${t.columns[to]}`;
  const answer = {
    stable: `${lead}: the state stays ${nm(start)}.`,
    direct: `${lead}: no race. The circuit always ends in ${nm(ends[0] ?? start)}.`,
    noncritical: `${lead}: noncritical race. Every order ends in ${nm(ends[0] ?? start)}.`,
    critical: `${lead}: critical race. The circuit can end in ${ends.map(nm).join(' or ')}.`,
    cycle: `${lead}: the circuit can change for ever between ${loop.map(nm).join(', ')}${ends.length ? `, or end in ${ends.map(nm).join(' or ')}` : ''}.`,
  }[kind];
  return { start, from, to, kind, reach, moves, races, ends, loop, lines, answer };
}

export function solveAsync(table: AsyncTable): AsyncResult {
  const n = table.columns.length;
  const cases: AsyncCase[] = [];
  table.next.forEach((row, s) =>
    row.forEach((y, c) => {
      if (y !== s) return;
      // Columns lie in Gray order, so one input bit changes between neighbours in the ring.
      for (const d of n === 2 ? [1 - c] : [(c + 1) % 4, (c + 3) % 4]) cases.push(solveAsyncCase(table, s, c, d));
    }),
  );
  const count = (k: AsyncKind) => cases.filter((x) => x.kind === k).length;
  const [bad, ever] = [count('critical'), count('cycle')];
  const parts = [bad ? `${bad} critical race${bad === 1 ? '' : 's'}` : '', ever ? `${ever} that can change for ever` : ''].filter(Boolean);
  const answer = parts.length ? `Not safe: of ${cases.length} input changes, ${parts.join(' and ')}.` : `Safe: ${cases.length === 1 ? 'the only input change ends' : `each of the ${cases.length} input changes ends`} in one certain state.`;
  return { table, cases, answer };
}
