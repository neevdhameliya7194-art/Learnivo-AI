/**
 * Real-time scheduling of periodic tasks on one processor: rate-monotonic (RM, fixed priority,
 * shorter period first) and earliest deadline first (EDF, dynamic priority). Each task i has a
 * worst-case execution time C and a period T; its deadline is the end of its period (implicit
 * deadlines) and every task is first released at time 0.
 *  - Utilisation U = Σ C/T. EDF meets every deadline exactly when U ≤ 1.
 *  - RM: the Liu–Layland bound n(2^(1/n) − 1) is sufficient but not necessary; response-time
 *    analysis R = C + Σ ⌈R/Tj⌉·Cj over higher-priority tasks is the exact test.
 *  - A unit-by-unit simulation over the hyperperiod (LCM of the periods) draws the timeline.
 *    A job still unfinished at its deadline is counted as a miss and dropped.
 * Deterministic, no AI.
 */

export const RT_LIMITS = { maxTasks: 6, maxPeriod: 60, maxHyperperiod: 120 } as const;

export type RtPolicy = 'rm' | 'edf';

export const RT_POLICIES: { id: RtPolicy; name: string }[] = [
  { id: 'rm', name: 'Rate-monotonic' },
  { id: 'edf', name: 'Earliest deadline first' },
];

export interface RtTask {
  name: string;
  c: number;
  t: number;
}

export interface RtInput {
  policy: RtPolicy;
  tasks: RtTask[];
}

export interface RtSlot {
  /** Time slot [time, time + 1). */
  time: number;
  /** Index of the task that runs, or −1 when idle. */
  run: number;
  /** Indexes of tasks with a released, unfinished job at the start of the slot. */
  ready: number[];
  /** Tasks released at the start of this slot. */
  released: number[];
  /** Tasks whose job missed its deadline at the start of this slot. */
  missed: number[];
  note: string;
}

export interface RtResponse {
  task: number;
  /** Worst-case response time under RM, or null when it exceeds the period. */
  response: number | null;
  /** Iterations of R = C + Σ ⌈R/Tj⌉Cj, for the working. */
  iterations: number[];
  meets: boolean;
}

export interface RtMiss {
  task: number;
  deadline: number;
}

export interface RtResult {
  input: RtInput;
  utilisation: number;
  bound: number;
  hyperperiod: number;
  /** Task indexes from highest to lowest RM priority. */
  rmOrder: number[];
  responses: RtResponse[];
  rmSchedulable: boolean;
  edfSchedulable: boolean;
  slots: RtSlot[];
  misses: RtMiss[];
  /** Fraction of the hyperperiod the processor is busy in the simulation. */
  busy: number;
  lines: string[];
  answer: string;
}

const sig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) ? 0 : v).toString().replace('-', '−');
};

const gcdOf = (a: number, b: number): number => (b === 0 ? a : gcdOf(b, a % b));

/** The Liu–Layland utilisation bound n(2^(1/n) − 1) for n tasks under rate-monotonic scheduling. */
export function rtBound(n: number): number {
  return n * (Math.pow(2, 1 / n) - 1);
}

export function parseRtSched(policy: RtPolicy, tasksText: string): { values?: RtInput; error?: string } {
  const parts = tasksText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type each task as "C T" (run time, then period), separated by semicolons, such as 1 4; 2 6.' };
  if (parts.length > RT_LIMITS.maxTasks) return { error: `Use at most ${RT_LIMITS.maxTasks} tasks.` };
  const tasks: RtTask[] = [];
  for (const [i, p] of parts.entries()) {
    const nums = p.split(/[\s,]+/).filter(Boolean);
    const name = `T${i + 1}`;
    if (nums.length !== 2) return { error: `Task ${i + 1} ("${p}") needs exactly two numbers: run time C and period T.` };
    const c = Number(nums[0]);
    const t = Number(nums[1]);
    if (!Number.isInteger(c) || !Number.isInteger(t) || c < 1 || t < 1) return { error: `Task ${i + 1}: C and T must be whole numbers of at least 1.` };
    if (t > RT_LIMITS.maxPeriod) return { error: `Task ${i + 1}: keep the period at ${RT_LIMITS.maxPeriod} or less.` };
    if (c > t) return { error: `Task ${i + 1}: the run time C (${c}) cannot be longer than its period T (${t}).` };
    tasks.push({ name, c, t });
  }
  let h = 1;
  for (const k of tasks) {
    h = (h / gcdOf(h, k.t)) * k.t;
    if (h > RT_LIMITS.maxHyperperiod) return { error: `The hyperperiod (LCM of the periods) is over ${RT_LIMITS.maxHyperperiod}. Choose periods with more in common, such as 4, 6 and 12.` };
  }
  return { values: { policy, tasks } };
}

/** Response-time analysis for task `i` given the RM order; null when the response passes the period. */
function responseTime(tasks: RtTask[], order: number[], i: number): RtResponse {
  const higher = order.slice(0, order.indexOf(i));
  const me = tasks[i]!;
  let r = me.c + higher.reduce((s, j) => s + tasks[j]!.c, 0);
  const iterations = [r];
  for (let guard = 0; guard < 1000; guard++) {
    if (r > me.t) return { task: i, response: null, iterations, meets: false };
    const next = me.c + higher.reduce((s, j) => s + Math.ceil(r / tasks[j]!.t) * tasks[j]!.c, 0);
    if (next === r) return { task: i, response: r, iterations, meets: true };
    r = next;
    iterations.push(r);
  }
  return { task: i, response: null, iterations, meets: false };
}

export function solveRtSched(input: RtInput): RtResult {
  const { tasks, policy } = input;
  const n = tasks.length;
  const utilisation = tasks.reduce((s, k) => s + k.c / k.t, 0);
  const bound = rtBound(n);
  const hyperperiod = tasks.reduce((h, k) => (h / gcdOf(h, k.t)) * k.t, 1);
  // RM priority: shorter period first, ties by the order typed.
  const rmOrder = tasks.map((_, i) => i).sort((a, b) => tasks[a]!.t - tasks[b]!.t || a - b);
  const responses = tasks.map((_, i) => responseTime(tasks, rmOrder, i));
  const rmSchedulable = responses.every((x) => x.meets);
  const edfSchedulable = utilisation <= 1 + 1e-12;

  // Simulation, one time unit per slot.
  const remaining = tasks.map(() => 0);
  const deadline = tasks.map(() => 0);
  const slots: RtSlot[] = [];
  const misses: RtMiss[] = [];
  let busyUnits = 0;
  const prio = (i: number) => (policy === 'rm' ? rmOrder.indexOf(i) : deadline[i]! * 100 + i);
  for (let time = 0; time < hyperperiod; time++) {
    const missed: number[] = [];
    const released: number[] = [];
    tasks.forEach((k, i) => {
      if (time % k.t === 0) {
        if (time > 0 && remaining[i]! > 0) {
          missed.push(i);
          misses.push({ task: i, deadline: time });
        }
        remaining[i] = k.c;
        deadline[i] = time + k.t;
        released.push(i);
      }
    });
    const ready = tasks.map((_, i) => i).filter((i) => remaining[i]! > 0);
    const run = ready.length ? ready.reduce((best, i) => (prio(i) < prio(best) ? i : best)) : -1;
    let note: string;
    const rel = released.length ? `${released.map((i) => tasks[i]!.name).join(', ')} released. ` : '';
    const miss = missed.length ? `${missed.map((i) => tasks[i]!.name).join(', ')} missed the deadline at t = ${time}, and that job is dropped. ` : '';
    if (run < 0) {
      note = `t = ${time}: ${miss}${rel}Nothing is ready, so the processor is idle.`;
    } else {
      remaining[run]!--;
      busyUnits++;
      const why =
        ready.length === 1
          ? 'the only ready task'
          : policy === 'rm'
            ? `shortest period among ${ready.map((i) => tasks[i]!.name).join(', ')}`
            : `earliest deadline (${deadline[run]}) among ${ready.map((i) => tasks[i]!.name).join(', ')}`;
      const left = remaining[run]!;
      note = `t = ${time}: ${miss}${rel}${tasks[run]!.name} runs, ${why}; ${left === 0 ? 'its job finishes' : `${left} unit${left === 1 ? '' : 's'} left`}.`;
    }
    slots.push({ time, run, ready, released, missed, note });
  }
  // Jobs unfinished at the end of the hyperperiod miss their deadline there.
  tasks.forEach((_, i) => {
    if (remaining[i]! > 0) misses.push({ task: i, deadline: hyperperiod });
  });

  const name = (i: number) => tasks[i]!.name;
  const lines = [
    `U = ${tasks.map((k) => `${k.c}/${k.t}`).join(' + ')} = ${sig(utilisation)}.`,
    `Liu–Layland bound for n = ${n}: n(2^(1/n) − 1) = ${sig(bound)}.`,
    `Hyperperiod = LCM(${tasks.map((k) => k.t).join(', ')}) = ${hyperperiod}.`,
    `RM priority (shortest period first): ${rmOrder.map(name).join(' > ')}.`,
    ...rmOrder.map((i) => {
      const x = responses[i]!;
      const it = x.iterations.join(' → ');
      return x.response === null ? `R(${name(i)}): ${it}, which passes the period ${tasks[i]!.t}: ${name(i)} misses under RM.` : `R(${name(i)}): ${it}; ${x.response} ≤ ${tasks[i]!.t}, so ${name(i)} meets its deadline.`;
    }),
  ];

  let answer: string;
  if (policy === 'edf') {
    answer = edfSchedulable
      ? `U = ${sig(utilisation)} ≤ 1, so EDF meets every deadline.`
      : `U = ${sig(utilisation)} > 1: no scheduler can meet every deadline; EDF misses ${misses.length} in the hyperperiod.`;
  } else if (utilisation > 1 + 1e-12) {
    answer = `U = ${sig(utilisation)} > 1: the processor is overloaded, and RM misses ${misses.length} deadline${misses.length === 1 ? '' : 's'} in the hyperperiod.`;
  } else if (utilisation <= bound + 1e-12) {
    answer = `U = ${sig(utilisation)} ≤ bound ${sig(bound)}, so RM is guaranteed to meet every deadline.`;
  } else if (rmSchedulable) {
    answer = `U = ${sig(utilisation)} is above the bound ${sig(bound)}, but response-time analysis shows RM still meets every deadline.`;
  } else {
    const bad = responses.filter((x) => !x.meets).map((x) => name(x.task));
    answer = `U = ${sig(utilisation)} is above the bound ${sig(bound)} and RM fails: ${bad.join(', ')} can miss ${bad.length === 1 ? 'its' : 'their'} deadline. EDF would meet them all.`;
  }
  return { input, utilisation, bound, hyperperiod, rmOrder, responses, rmSchedulable, edfSchedulable, slots, misses, busy: busyUnits / hyperperiod, lines, answer };
}
