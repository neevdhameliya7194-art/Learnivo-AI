/**
 * The Linux Completely Fair Scheduler (CFS), simplified for one CPU:
 *   weight w from the nice value (nice 0 = 1024, each nice step about 1.25×),
 *   period = max(sched_latency, n × min_granularity) for n runnable tasks,
 *   slice  = period × w ÷ Σw,
 *   vruntime += runtime × 1024 ÷ w.
 * The runnable task with the smallest vruntime (the leftmost node of the red-black tree) runs next.
 * A new task starts at min_vruntime. Slices are not cut short by arrivals: a task that arrives
 * joins the queue when the current slice ends. Deterministic, no AI.
 */

export const CFS_LIMITS = { maxTasks: 8, maxTime: 1000, maxSlices: 400 } as const;

/** The kernel's sched_prio_to_weight table, nice −20 … 19. */
export const CFS_WEIGHTS: readonly number[] = [
  88761, 71755, 56483, 46273, 36291, 29154, 23254, 18705, 14949, 11916, 9548, 7620, 6100, 4904, 3906, 3121, 2501, 1991, 1586, 1277, 1024, 820, 655, 526, 423, 335, 272, 215, 172, 137, 110,
  87, 70, 56, 45, 36, 29, 23, 18, 15,
];

export const cfsWeight = (nice: number) => CFS_WEIGHTS[nice + 20]!;

export const cfsSig = (v: number) => {
  if (!Number.isFinite(v)) return '—';
  const r = Number(v.toPrecision(4));
  const s = Math.abs(r) >= 1e6 ? r.toLocaleString('en-IN') : String(r);
  return s.replace('-', '−');
};

export interface CfsTask {
  name: string;
  nice: number;
  arrival: number;
  burst: number;
}

export interface CfsInput {
  tasks: CfsTask[];
  latency: number;
  minGran: number;
}

export interface CfsQueueEntry {
  task: number;
  vruntime: number;
  remaining: number;
}

export interface CfsSlice {
  /** 1-based slice number. */
  n: number;
  task: number;
  start: number;
  end: number;
  /** The slice CFS gave the task; it may finish sooner. */
  slice: number;
  period: number;
  totalWeight: number;
  /** Runnable tasks at the start, sorted by vruntime: the first runs. */
  queue: CfsQueueEntry[];
  vrBefore: number;
  vrAfter: number;
  finished: boolean;
  arrived: number[];
  note: string;
}

export interface CfsRow {
  name: string;
  nice: number;
  weight: number;
  arrival: number;
  burst: number;
  finish: number;
  turnaround: number;
  waiting: number;
  finalVruntime: number;
  slices: number;
}

export interface CfsResult {
  input: CfsInput;
  slices: CfsSlice[];
  rows: CfsRow[];
  makespan: number;
  avgTurnaround: number;
  avgWaiting: number;
  idle: number;
  answer: string;
}

const EPS = 1e-9;

export function parseCfs(tasksText: string, latencyText: string, minGranText: string): { values?: CfsInput; error?: string } {
  const lines = tasksText
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one task per line: name, nice, arrival and burst, such as A 0 0 100.' };
  if (lines.length > CFS_LIMITS.maxTasks) return { error: `Use at most ${CFS_LIMITS.maxTasks} tasks.` };
  const tasks: CfsTask[] = [];
  for (const line of lines) {
    const parts = line.split(/[\s,]+/).filter(Boolean);
    if (parts.length !== 4) return { error: `"${line}" needs four parts: name, nice, arrival and burst, such as A 0 0 100.` };
    const [name, ni, ar, bu] = parts as [string, string, string, string];
    if (!/^[A-Za-z][A-Za-z0-9]{0,7}$/.test(name)) return { error: `"${name}" is not a task name. Use a letter, then up to 7 letters or digits.` };
    if (tasks.some((t) => t.name.toLowerCase() === name.toLowerCase())) return { error: `Task ${name} is listed twice.` };
    const nice = Number(ni.replace('−', '-'));
    if (!Number.isInteger(nice) || nice < -20 || nice > 19) return { error: `Task ${name}: nice must be a whole number from −20 to 19.` };
    const arrival = Number(ar);
    if (!Number.isFinite(arrival) || arrival < 0 || arrival > CFS_LIMITS.maxTime) return { error: `Task ${name}: arrival must be from 0 to ${CFS_LIMITS.maxTime} ms.` };
    const burst = Number(bu);
    if (!Number.isFinite(burst) || burst <= 0 || burst > CFS_LIMITS.maxTime) return { error: `Task ${name}: burst must be more than 0 and at most ${CFS_LIMITS.maxTime} ms.` };
    tasks.push({ name, nice, arrival, burst });
  }
  const latency = Number(latencyText.trim());
  if (!Number.isFinite(latency) || latency < 1 || latency > 200) return { error: 'Target latency (sched_latency) must be from 1 to 200 ms.' };
  const minGran = Number(minGranText.trim());
  if (!Number.isFinite(minGran) || minGran < 0.1 || minGran > latency) return { error: 'Minimum granularity must be from 0.1 ms up to the target latency.' };
  return { values: { tasks, latency, minGran } };
}

export function solveCfs(input: CfsInput): CfsResult {
  const { tasks, latency, minGran } = input;
  const n = tasks.length;
  const w = tasks.map((t) => cfsWeight(t.nice));
  const vr = new Array<number>(n).fill(0);
  const rem = tasks.map((t) => t.burst);
  const finish = new Array<number>(n).fill(NaN);
  const count = new Array<number>(n).fill(0);
  const joined = new Array<boolean>(n).fill(false);
  let minV = 0;
  let t = 0;
  let idle = 0;
  const slices: CfsSlice[] = [];
  const runnable = () => tasks.map((_, i) => i).filter((i) => joined[i] && rem[i]! > EPS);
  const admit = (): number[] => {
    const got: number[] = [];
    // Arrival order, then the order listed.
    const order = tasks.map((_, i) => i).sort((a, b) => tasks[a]!.arrival - tasks[b]!.arrival || a - b);
    for (const i of order) {
      if (!joined[i] && tasks[i]!.arrival <= t + EPS) {
        joined[i] = true;
        vr[i] = minV;
        got.push(i);
      }
    }
    return got;
  };
  let arrived = admit();
  while (slices.length < CFS_LIMITS.maxSlices) {
    let q = runnable();
    if (!q.length) {
      const next = tasks.map((x, i) => (joined[i] ? Infinity : x.arrival)).reduce((a, b) => Math.min(a, b), Infinity);
      if (!Number.isFinite(next)) break;
      idle += next - t;
      t = next;
      arrived = [...arrived, ...admit()];
      q = runnable();
    }
    // Equal vruntimes (to rounding) go to the task listed first.
    q.sort((a, b) => (Math.abs(vr[a]! - vr[b]!) < EPS ? a - b : vr[a]! - vr[b]!));
    const run = q[0]!;
    const total = q.reduce((s, i) => s + w[i]!, 0);
    const period = Math.max(latency, q.length * minGran);
    const slice = (period * w[run]!) / total;
    const used = Math.min(slice, rem[run]!);
    const queue = q.map((i) => ({ task: i, vruntime: vr[i]!, remaining: rem[i]! }));
    const vrBefore = vr[run]!;
    const arrivedText = arrived.length ? `${arrived.map((i) => tasks[i]!.name).join(', ')} joined at min_vruntime ${cfsSig(vr[arrived[0]!]!)}. ` : '';
    const start = t;
    t += used;
    rem[run] = rem[run]! - used;
    vr[run] = vr[run]! + (used * 1024) / w[run]!;
    count[run] = count[run]! + 1;
    const done = rem[run]! <= EPS;
    if (done) {
      rem[run] = 0;
      finish[run] = t;
    }
    const left = runnable();
    if (left.length) minV = Math.max(minV, Math.min(...left.map((i) => vr[i]!)));
    const name = tasks[run]!.name;
    const others = q.length > 1 ? `${q.length} runnable, Σw = ${total}; ` : `only ${name} is runnable; `;
    const periodText = period > latency ? `period = ${q.length} × ${cfsSig(minGran)} = ${cfsSig(period)} ms (more tasks than latency ÷ granularity)` : `period = ${cfsSig(period)} ms`;
    const note = `${arrivedText}${name} has the smallest vruntime (${cfsSig(vrBefore)})${q.length > 1 && q.filter((i) => Math.abs(vr[i]! - vrBefore) < EPS && i !== run).length ? ', a tie, so the first listed' : ''}: ${others}${periodText}; slice = ${cfsSig(period)} × ${w[run]} ÷ ${total} = ${cfsSig(slice)} ms. ${done ? `It needs only ${cfsSig(used)} ms and finishes at ${cfsSig(t)} ms` : `It runs ${cfsSig(start)}–${cfsSig(t)} ms`}; vruntime ${cfsSig(vrBefore)} + ${cfsSig(used)} × 1024 ÷ ${w[run]} = ${cfsSig(vr[run]!)}.`;
    slices.push({ n: slices.length + 1, task: run, start, end: t, slice, period, totalWeight: total, queue, vrBefore, vrAfter: vr[run]!, finished: done, arrived, note });
    arrived = admit();
    if (tasks.every((_, i) => rem[i]! <= EPS)) break;
  }
  const rows: CfsRow[] = tasks.map((x, i) => {
    const turnaround = finish[i]! - x.arrival;
    return { name: x.name, nice: x.nice, weight: w[i]!, arrival: x.arrival, burst: x.burst, finish: finish[i]!, turnaround, waiting: turnaround - x.burst, finalVruntime: vr[i]!, slices: count[i]! };
  });
  const avgTurnaround = rows.reduce((s, r) => s + r.turnaround, 0) / n;
  const avgWaiting = rows.reduce((s, r) => s + r.waiting, 0) / n;
  const makespan = t;
  const unfinished = rows.filter((r) => !Number.isFinite(r.finish));
  const answer = unfinished.length
    ? `Stopped after ${CFS_LIMITS.maxSlices} slices with ${unfinished.map((r) => r.name).join(', ')} unfinished: use a longer target latency or shorter bursts.`
    : `${n === 1 ? 'The task finishes' : `All ${n} tasks finish`} by ${cfsSig(makespan)} ms in ${slices.length} slice${slices.length === 1 ? '' : 's'}: ${rows.map((r) => `${r.name} at ${cfsSig(r.finish)}`).join(', ')}. Average turnaround ${cfsSig(avgTurnaround)} ms, average waiting ${cfsSig(avgWaiting)} ms.`;
  return { input, slices, rows, makespan, avgTurnaround, avgWaiting, idle, answer };
}
