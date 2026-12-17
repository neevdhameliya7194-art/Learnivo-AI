/**
 * Priority inversion on one processor with one shared lock R, under three protocols:
 *  - none: plain fixed-priority preemptive scheduling; a medium-priority task can run while a
 *    high-priority task waits for a low-priority lock holder (unbounded inversion);
 *  - inheritance (PIP): the lock holder runs at the highest priority of the tasks waiting for R;
 *  - ceiling (immediate priority ceiling / highest locker): the holder runs at the ceiling of R,
 *    the highest base priority of any task that uses R, from the moment it locks.
 * Each task has a base priority (bigger = more urgent), an arrival time and a script of unit
 * steps: N = ordinary work, R = one unit inside the critical section on R. The lock is taken at
 * the first R of a run of Rs and released after the last. Ties in effective priority go to the
 * lock holder, then the earlier arrival, then the earlier line. Deterministic, no AI.
 */

export const PRIINV_LIMITS = { maxTasks: 5, maxScript: 12, maxArrival: 20, maxPriority: 9 } as const;

export type PriInvProtocol = 'none' | 'pip' | 'pcp';

export const PRIINV_PROTOCOLS: { id: PriInvProtocol; name: string }[] = [
  { id: 'none', name: 'No protocol' },
  { id: 'pip', name: 'Priority inheritance' },
  { id: 'pcp', name: 'Priority ceiling' },
];

export interface PriInvTask {
  name: string;
  priority: number;
  arrival: number;
  script: string;
}

export interface PriInvInput {
  protocol: PriInvProtocol;
  tasks: PriInvTask[];
}

export interface PriInvSlot {
  /** Time slot [time, time + 1). */
  time: number;
  /** Index of the task that runs, or −1 when idle. */
  run: number;
  /** Whether the unit that ran was inside the critical section. */
  critical: boolean;
  /** Indexes of tasks waiting for R during this slot. */
  blocked: number[];
  /** Index of the lock holder during the slot (after any lock this slot), or −1. */
  holder: number;
  /** Effective priority of every task during the slot (0 when not released or finished). */
  effective: number[];
  note: string;
}

export interface PriInvTaskResult {
  name: string;
  finish: number;
  response: number;
  /** Units the task was ready but a task of lower base priority ran. */
  inversion: number;
  /** Units the task spent waiting for R. */
  blockedFor: number;
}

export interface PriInvResult {
  input: PriInvInput;
  ceiling: number;
  slots: PriInvSlot[];
  tasks: PriInvTaskResult[];
  /** Index of the task with the highest base priority. */
  top: number;
  answer: string;
}

export function parsePriInv(protocol: PriInvProtocol, text: string): { values?: PriInvInput; error?: string } {
  const parts = text
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type one task per part, such as "L 1 0 NRRN; H 3 2 NRN".' };
  if (parts.length > PRIINV_LIMITS.maxTasks) return { error: `Use at most ${PRIINV_LIMITS.maxTasks} tasks.` };
  const tasks: PriInvTask[] = [];
  for (const p of parts) {
    const f = p.split(/[\s,]+/).filter(Boolean);
    if (f.length !== 4) return { error: `"${p}" needs four parts: name, priority, arrival time and steps.` };
    const [name, pt, at, st] = f as [string, string, string, string];
    if (!/^[A-Za-z][A-Za-z0-9]{0,2}$/.test(name)) return { error: `"${name}" is not a task name. Use a letter and up to two more letters or digits.` };
    if (tasks.some((k) => k.name.toUpperCase() === name.toUpperCase())) return { error: `Task ${name} appears twice.` };
    const priority = Number(pt);
    if (!/^\d+$/.test(pt) || priority < 1 || priority > PRIINV_LIMITS.maxPriority) return { error: `The priority of ${name} must be a whole number from 1 to ${PRIINV_LIMITS.maxPriority} (bigger is more urgent).` };
    if (tasks.some((k) => k.priority === priority)) return { error: `Two tasks have priority ${priority}. Give every task a different priority.` };
    const arrival = Number(at);
    if (!/^\d+$/.test(at) || arrival > PRIINV_LIMITS.maxArrival) return { error: `The arrival time of ${name} must be a whole number from 0 to ${PRIINV_LIMITS.maxArrival}.` };
    const script = st.toUpperCase();
    if (!/^[NR]+$/.test(script)) return { error: `The steps of ${name} use only N (normal work) and R (one unit holding lock R).` };
    if (script.length > PRIINV_LIMITS.maxScript) return { error: `Give ${name} at most ${PRIINV_LIMITS.maxScript} steps.` };
    tasks.push({ name: name.toUpperCase(), priority, arrival, script });
  }
  return { values: { protocol, tasks } };
}

export function solvePriInv(input: PriInvInput): PriInvResult {
  const { tasks, protocol } = input;
  const n = tasks.length;
  const users = tasks.filter((k) => k.script.includes('R'));
  const ceiling = users.length ? Math.max(...users.map((k) => k.priority)) : 0;
  const pc = tasks.map(() => 0);
  const finish = tasks.map(() => -1);
  const inversion = tasks.map(() => 0);
  const blockedFor = tasks.map(() => 0);
  let holder = -1;
  const slots: PriInvSlot[] = [];
  const total = tasks.reduce((s, k) => s + k.script.length, 0) + Math.max(...tasks.map((k) => k.arrival));
  const name = (i: number) => tasks[i]!.name;
  const list = (xs: number[]) => (xs.length < 2 ? xs.map(name).join('') : `${xs.slice(0, -1).map(name).join(', ')} and ${name(xs.at(-1)!)}`);
  for (let t = 0; t <= total && finish.some((f) => f < 0); t++) {
    const ready = tasks.map((k, i) => k.arrival <= t && finish[i]! < 0);
    // Under the ceiling protocol the holder always outranks a task that wants R, so that task is
    // simply not scheduled rather than blocked on the lock.
    const waiting: number[] = [];
    for (let i = 0; i < n; i++) if (ready[i] && tasks[i]!.script[pc[i]!] === 'R' && holder >= 0 && holder !== i) waiting.push(i);
    const blocked = protocol === 'pcp' ? [] : waiting;
    const effective = tasks.map((k, i) => (ready[i] ? k.priority : 0));
    if (holder >= 0) {
      if (protocol === 'pip') for (const b of blocked) effective[holder] = Math.max(effective[holder]!, tasks[b]!.priority);
      if (protocol === 'pcp') effective[holder] = Math.max(effective[holder]!, ceiling);
    }
    let run = -1;
    for (let i = 0; i < n; i++) {
      if (!ready[i] || waiting.includes(i)) continue;
      if (run < 0) {
        run = i;
        continue;
      }
      const a = effective[i]!;
      const b = effective[run]!;
      if (a > b || (a === b && ((i === holder && run !== holder) || (run !== holder && i !== holder && tasks[i]!.arrival < tasks[run]!.arrival)))) run = i;
    }
    for (const b of blocked) blockedFor[b]!++;
    if (run >= 0) for (let i = 0; i < n; i++) if (ready[i] && i !== run && tasks[run]!.priority < tasks[i]!.priority) inversion[i]!++;
    const parts: string[] = [];
    const arrivals = tasks.map((k, i) => (k.arrival === t ? i : -1)).filter((i) => i >= 0);
    if (arrivals.length) parts.push(`${list(arrivals)} arrive${arrivals.length === 1 ? 's' : ''}.`);
    if (blocked.length) parts.push(`${list(blocked)} need${blocked.length === 1 ? 's' : ''} R, held by ${name(holder)}, so ${blocked.length === 1 ? 'it waits' : 'they wait'}.`);
    let critical = false;
    if (run < 0) parts.push('Nothing is ready: the processor is idle.');
    else {
      const k = tasks[run]!;
      const step = k.script[pc[run]!]!;
      critical = step === 'R';
      let locked = false;
      if (critical && holder !== run) {
        holder = run;
        locked = true;
        if (protocol === 'pcp') effective[run] = Math.max(effective[run]!, ceiling);
      }
      const act = locked ? ', locking R' : critical ? ' inside R' : '';
      let why = '';
      if (effective[run]! > k.priority) {
        const from = blocked.reduce((a, b) => (a < 0 || tasks[b]!.priority > tasks[a]!.priority ? b : a), -1);
        why = ` at priority ${effective[run]} (base ${k.priority}), ${protocol === 'pip' && from >= 0 ? `inherited from ${name(from)}` : 'the ceiling of R'}`;
      }
      parts.push(`${k.name} runs${act}${why}.`);
      pc[run]!++;
      if (critical && k.script[pc[run]!] !== 'R') {
        holder = -1;
        parts.push(`${k.name} unlocks R.`);
      }
      if (pc[run] === k.script.length) {
        finish[run] = t + 1;
        parts.push(`${k.name} finishes at t = ${t + 1}.`);
      }
      const lower = tasks.map((x, i) => i).filter((i) => ready[i] && i !== run && tasks[i]!.priority > k.priority);
      if (lower.length) parts.push(`Priority inversion: ${list(lower)} ${lower.length === 1 ? 'is' : 'are'} more urgent but waiting.`);
    }
    slots.push({ time: t, run, critical, blocked, holder: critical && run >= 0 ? run : holder, effective, note: `t = ${t}: ${parts.join(' ')}` });
  }
  const results: PriInvTaskResult[] = tasks.map((k, i) => ({ name: k.name, finish: finish[i]!, response: finish[i]! - k.arrival, inversion: inversion[i]!, blockedFor: blockedFor[i]! }));
  let top = 0;
  for (let i = 1; i < n; i++) if (tasks[i]!.priority > tasks[top]!.priority) top = i;
  const tr = results[top]!;
  const pname = PRIINV_PROTOCOLS.find((p) => p.id === protocol)!.name;
  const answer = `${pname}: ${tr.name} finishes at t = ${tr.finish}, a response time of ${tr.response}, after ${tr.inversion} unit${tr.inversion === 1 ? '' : 's'} of priority inversion.`;
  return { input, ceiling, slots, tasks: results, top, answer };
}
