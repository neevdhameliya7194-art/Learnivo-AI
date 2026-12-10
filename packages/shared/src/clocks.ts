/**
 * Logical clocks in a distributed system: Lamport timestamps and vector clocks for events on a
 * few processes that exchange messages, and the happened-before relation between two events.
 * Deterministic, no AI.
 *
 * One event per line: `P1 a` (a local event), `P1 b send m1`, `P2 c recv m1`.
 */

export const CLOCK_LIMITS = { maxProcesses: 4, maxEvents: 30 } as const;

export interface ClockEvent {
  name: string;
  /** 0-based process index. */
  process: number;
  kind: 'local' | 'send' | 'recv';
  message?: string;
}

export interface ClockInput {
  processes: number;
  events: ClockEvent[];
}

export interface ClockRow extends ClockEvent {
  lamport: number;
  vector: number[];
  /** How the timestamps were found, in words. */
  why: string;
}

export interface ClockResult {
  input: ClockInput;
  rows: ClockRow[];
}

export function parseClocks(text: string): { values?: ClockInput; error?: string } {
  const lines = text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one event per line, such as "P1 a" or "P1 b send m1".' };
  if (lines.length > CLOCK_LIMITS.maxEvents) return { error: `Use at most ${CLOCK_LIMITS.maxEvents} events.` };
  const events: ClockEvent[] = [];
  const names = new Set<string>();
  const sent = new Map<string, number>();
  const received = new Set<string>();
  let processes = 0;
  for (const [i, line] of lines.entries()) {
    const m = /^p(\d)\s+([a-z][\w]*)(?:\s+(send|recv|receive)\s+([a-z]\w*))?$/i.exec(line);
    if (!m) return { error: `Line ${i + 1} "${line}" is not an event. Write "P1 a", "P1 b send m1" or "P2 c recv m1".` };
    const p = Number(m[1]);
    if (p < 1 || p > CLOCK_LIMITS.maxProcesses) return { error: `Line ${i + 1}: use processes P1 to P${CLOCK_LIMITS.maxProcesses}.` };
    const name = m[2]!;
    if (names.has(name)) return { error: `Line ${i + 1}: the event name "${name}" is used twice.` };
    names.add(name);
    const kind = !m[3] ? 'local' : m[3].toLowerCase() === 'send' ? 'send' : 'recv';
    const message = m[4];
    if (kind === 'send') {
      if (sent.has(message!)) return { error: `Line ${i + 1}: message ${message} is sent twice. Give each message its own name.` };
      sent.set(message!, p - 1);
    }
    if (kind === 'recv') {
      if (!sent.has(message!)) return { error: `Line ${i + 1}: message ${message} is received before it is sent. Put the send first.` };
      if (received.has(message!)) return { error: `Line ${i + 1}: message ${message} is received twice.` };
      if (sent.get(message!) === p - 1) return { error: `Line ${i + 1}: P${p} receives its own message ${message}. Messages go between different processes.` };
      received.add(message!);
    }
    processes = Math.max(processes, p);
    events.push({ name, process: p - 1, kind, message });
  }
  return { values: { processes: Math.max(processes, 2), events } };
}

const vec = (v: readonly number[]) => `[${v.join(', ')}]`;

export function solveClocks(input: ClockInput): ClockResult {
  const n = input.processes;
  const lamport = new Array<number>(n).fill(0);
  const vectors = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const messages = new Map<string, { lamport: number; vector: number[]; from: string }>();
  const rows: ClockRow[] = [];
  for (const e of input.events) {
    const p = e.process;
    let why: string;
    if (e.kind === 'recv') {
      const m = messages.get(e.message!)!;
      const before = lamport[p]!;
      lamport[p] = Math.max(before, m.lamport) + 1;
      const own = vectors[p]!.slice();
      vectors[p] = own.map((x, j) => Math.max(x, m.vector[j]!));
      vectors[p]![p]! += 1;
      why = `receive ${e.message} from ${m.from}: L = max(${before}, ${m.lamport}) + 1 = ${lamport[p]}; V = max(${vec(own)}, ${vec(m.vector)}) then add 1 to P${p + 1}'s entry`;
    } else {
      lamport[p]! += 1;
      vectors[p]![p]! += 1;
      why = e.kind === 'send' ? `send ${e.message}: add 1, and the message carries L = ${lamport[p]} and V = ${vec(vectors[p]!)}` : 'local event: add 1';
    }
    const row: ClockRow = { ...e, lamport: lamport[p]!, vector: vectors[p]!.slice(), why };
    if (e.kind === 'send') messages.set(e.message!, { lamport: row.lamport, vector: row.vector, from: `P${p + 1}` });
    rows.push(row);
  }
  return { input, rows };
}

/** a happened before b exactly when V(a) ≤ V(b) in every entry and the vectors differ. */
export function relation(a: ClockRow, b: ClockRow): 'before' | 'after' | 'concurrent' | 'same' {
  if (a.name === b.name) return 'same';
  const le = a.vector.every((x, j) => x <= b.vector[j]!);
  const ge = a.vector.every((x, j) => x >= b.vector[j]!);
  if (le && !ge) return 'before';
  if (ge && !le) return 'after';
  return 'concurrent';
}

export function describeRelation(a: ClockRow, b: ClockRow): string {
  const r = relation(a, b);
  const lam = `Lamport: L(${a.name}) = ${a.lamport}, L(${b.name}) = ${b.lamport}.`;
  if (r === 'same') return `${a.name} is the same event.`;
  if (r === 'before') return `${a.name} → ${b.name}: ${a.name} happened before ${b.name}, because ${vec(a.vector)} ≤ ${vec(b.vector)} in every entry. ${lam}`;
  if (r === 'after') return `${b.name} → ${a.name}: ${b.name} happened before ${a.name}, because ${vec(b.vector)} ≤ ${vec(a.vector)} in every entry. ${lam}`;
  return `${a.name} ∥ ${b.name}: concurrent, since neither vector is ≤ the other (${vec(a.vector)} and ${vec(b.vector)}). ${lam}${a.lamport !== b.lamport ? ' Different Lamport times do not mean one happened first.' : ''}`;
}

export const showVector = vec;
