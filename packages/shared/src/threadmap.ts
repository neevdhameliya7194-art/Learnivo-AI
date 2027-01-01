/**
 * User threads on kernel threads. A user thread needs a free kernel thread and a free core to run.
 * A blocking call (I/O) gives the core back, but the kernel thread stays blocked with the user
 * thread until the call is over. Ready threads wait in one queue, first come first served, and a
 * CPU burst runs to its end. Many-to-one has 1 kernel thread, one-to-one has one for every user
 * thread, many-to-many has a pool of K. Time goes in whole units. Deterministic, no AI.
 */

export const THREADMAP_LIMITS = { threads: 6, parts: 7, part: 20, total: 120, cores: 4 } as const;
export type ThreadModel = 'one' | 'pool' | 'each';

export interface ThreadMapInput {
  /** CPU, I/O, CPU, …, CPU for each thread. */
  threads: number[][];
  model: ThreadModel;
  pool: number;
  cores: number;
}

export interface ThreadMapFields {
  threads: string;
  model: ThreadModel;
  pool: string;
  cores: number;
}

export interface ThreadSegment {
  thread: number;
  /** Ready threads wait for a kernel thread or for a core. */
  kind: 'cpu' | 'io' | 'kernel' | 'core';
  from: number;
  to: number;
}

export interface ThreadRun {
  kernel: number;
  segments: ThreadSegment[];
  finish: number[];
  end: number;
  /** Core time that stood idle while some thread was ready. */
  wasted: number;
  /** Percent of the core time in use. */
  busy: number;
}

export interface ThreadMapResult extends ThreadRun {
  input: ThreadMapInput;
  rows: { label: string; run: ThreadRun }[];
  answer: string;
}

const T = '4 6 2\n3 2 3\n5';
export const THREADMAP_EXAMPLES: { label: string; fields: ThreadMapFields }[] = [
  { label: 'Many-to-one', fields: { threads: T, model: 'one', pool: '2', cores: 1 } },
  { label: 'One-to-one, 2 cores', fields: { threads: T, model: 'each', pool: '2', cores: 2 } },
  { label: 'Pool of 2', fields: { threads: '2 8 1\n2 8 1\n3\n3', model: 'pool', pool: '2', cores: 2 } },
];

export function parseThreadMap(f: ThreadMapFields): { values?: ThreadMapInput; error?: string } {
  const L = THREADMAP_LIMITS;
  const lines = f.threads.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 1 || lines.length > L.threads) return { error: `Type 1 to ${L.threads} threads, one on each line.` };
  const threads: number[][] = [];
  for (const [i, l] of lines.entries()) {
    const words = l.split(/[\s,]+/).filter(Boolean);
    const bad = words.find((w) => !/^\d{1,2}$/.test(w) || Number(w) < 1 || Number(w) > L.part);
    if (bad) return { error: `Thread ${i + 1}: "${bad}" is not a whole number from 1 to ${L.part}.` };
    if (words.length % 2 === 0) return { error: `Thread ${i + 1} must start and end with CPU time, so it needs an odd count of numbers: CPU, I/O, CPU.` };
    if (words.length > L.parts) return { error: `Thread ${i + 1}: use at most ${L.parts} numbers.` };
    threads.push(words.map(Number));
  }
  if (threads.flat().reduce((a, b) => a + b, 0) > L.total) return { error: `All times together may be at most ${L.total}.` };
  const pool = /^\d$/.test(f.pool.trim()) ? Number(f.pool) : NaN;
  if (f.model === 'pool' && !(pool >= 1 && pool <= L.threads)) return { error: `The pool must have 1 to ${L.threads} kernel threads.` };
  return { values: { threads, model: f.model, pool: f.model === 'pool' ? pool : 2, cores: f.cores } };
}

export function runThreads(threads: number[][], kernel: number, cores: number): ThreadRun {
  const state = threads.map(() => ({ part: 0, left: 0, kind: 'ready' as 'ready' | 'cpu' | 'io' | 'done' }));
  const queue = threads.map((_, i) => i);
  const finish = threads.map(() => 0);
  const segments: ThreadSegment[] = [];
  const add = (thread: number, kind: ThreadSegment['kind'], t: number) => {
    const last = segments.filter((s) => s.thread === thread).at(-1);
    if (last && last.kind === kind && last.to === t) last.to = t + 1;
    else segments.push({ thread, kind, from: t, to: t + 1 });
  };
  let [freeKernel, freeCores, wasted, used, t] = [kernel, cores, 0, 0, 0];
  for (; ; t++) {
    // What ended at this moment.
    state.forEach((s, i) => {
      if ((s.kind !== 'cpu' && s.kind !== 'io') || s.left > 0) return;
      s.part++;
      if (s.kind === 'cpu') {
        freeCores++;
        if (s.part < threads[i]!.length) {
          s.kind = 'io';
          s.left = threads[i]![s.part]!;
          return;
        }
        s.kind = 'done';
        finish[i] = t;
      } else {
        s.kind = 'ready';
        queue.push(i);
      }
      freeKernel++;
    });
    while (queue.length && freeKernel > 0 && freeCores > 0) {
      const i = queue.shift()!;
      freeKernel--;
      freeCores--;
      state[i]!.kind = 'cpu';
      state[i]!.left = threads[i]![state[i]!.part]!;
    }
    if (state.every((s) => s.kind === 'done')) break;
    used += cores - freeCores;
    wasted += Math.min(freeCores, queue.length);
    state.forEach((s, i) => {
      if (s.kind === 'done') return;
      add(i, s.kind === 'ready' ? (freeCores > 0 ? 'kernel' : 'core') : s.kind, t);
      s.left--;
    });
  }
  return { kernel, segments, finish, end: t, wasted, busy: (100 * used) / (cores * t) };
}

export function solveThreadMap(input: ThreadMapInput): ThreadMapResult {
  const { threads, model, pool, cores } = input;
  const n = threads.length;
  const go = (k: number) => runThreads(threads, k, cores);
  const rows = [
    { label: 'many-to-one', run: go(1) },
    { label: `pool of ${pool}`, run: go(pool) },
    { label: 'one-to-one', run: go(n) },
  ];
  const mine = rows[model === 'one' ? 0 : model === 'pool' ? 1 : 2]!;
  const name = { one: 'Many-to-one', pool: `Many-to-many with ${pool} kernel thread${pool === 1 ? '' : 's'}`, each: 'One-to-one' }[model];
  const { wasted, end } = mine.run;
  const answer = `${name}: all threads are done at time ${end}. ${wasted ? `For ${wasted} unit${wasted === 1 ? '' : 's'} of core time a core stood idle although a thread was ready.` : 'No core stood idle while a thread was ready.'}`;
  return { input, ...mine.run, rows, answer };
}
