/**
 * Multilevel feedback queue (MLFQ) CPU scheduling, simulated one time unit at a time.
 * Queues Q0 … Q(k−1) are round robin with the given quanta; the last queue Qk is FCFS.
 * Rules (as in Silberschatz–Galvin):
 *   - a new process joins the tail of Q0;
 *   - the CPU always serves the highest non-empty queue;
 *   - a process that uses its whole quantum is demoted to the tail of the next queue;
 *   - a process running from a lower queue is preempted as soon as a higher queue has work, and goes
 *     back to the tail of its own queue (with a fresh quantum next time).
 * At the same instant, new arrivals join their queue before a demoted or preempted process.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const MLFQ_LIMITS = { maxProcesses: 8, maxArrival: 1000, maxBurst: 500, maxQuantum: 100, maxRrLevels: 3 } as const;

export interface MlfqInput {
  arrivals: number[];
  bursts: number[];
  /** Quantum of each round-robin queue; one more FCFS queue follows. */
  quanta: number[];
}

export interface MlfqSegment {
  /** Process index, or −1 when the CPU is idle. */
  p: number;
  queue: number;
  start: number;
  end: number;
  /** Why the segment ended. */
  reason: 'done' | 'demoted' | 'preempted' | 'idle';
}

export interface MlfqProcess {
  name: string;
  arrival: number;
  burst: number;
  firstRun: number;
  completion: number;
  turnaround: number;
  waiting: number;
  response: number;
  /** Queue it finished in. */
  finalQueue: number;
}

export interface MlfqResult {
  input: MlfqInput;
  segments: MlfqSegment[];
  processes: MlfqProcess[];
  avgWaiting: number;
  avgTurnaround: number;
  avgResponse: number;
  demotions: number;
  preemptions: number;
  answer: string;
}

/** "Q0 (RR, q = 8)" style name. */
export function mlfqQueueName(quanta: number[], level: number): string {
  return level < quanta.length ? `Q${level} (RR, q = ${quanta[level]})` : `Q${level} (FCFS)`;
}

function list(t: string): number[] | null {
  const parts = t
    .trim()
    .split(/[\s,;]+/)
    .filter((p) => p !== '');
  if (!parts.length) return null;
  const xs = parts.map((p) => Number(p.replace(/−/g, '-')));
  return xs.every((x) => Number.isFinite(x)) ? xs : null;
}

export function parseMlfq(arrT: string, burstT: string, quantaT: string): { values?: MlfqInput; error?: string } {
  const L = MLFQ_LIMITS;
  const arrivals = list(arrT);
  if (!arrivals) return { error: 'Enter the arrival times as whole numbers separated by commas, such as 0, 2, 4.' };
  if (arrivals.length > L.maxProcesses) return { error: 'Use at most 8 processes.' };
  const bursts = list(burstT);
  if (!bursts) return { error: 'Enter the burst times as whole numbers separated by commas, such as 20, 6, 30.' };
  if (bursts.length !== arrivals.length) return { error: `Give one burst time for each of the ${arrivals.length} arrival times.` };
  const quanta = list(quantaT);
  if (!quanta) return { error: 'Enter the time quantum of each round-robin queue, such as 8, 16.' };
  if (quanta.length > L.maxRrLevels) return { error: 'Use 1 to 3 round-robin queues; a last FCFS queue is added below them.' };
  if (arrivals.some((x) => !Number.isInteger(x) || x < 0 || x > L.maxArrival)) return { error: 'Arrival times must be whole numbers from 0 to 1000.' };
  if (bursts.some((x) => !Number.isInteger(x) || x < 1 || x > L.maxBurst)) return { error: 'Burst times must be whole numbers from 1 to 500.' };
  if (quanta.some((x) => !Number.isInteger(x) || x < 1 || x > L.maxQuantum)) return { error: 'Each quantum must be a whole number from 1 to 100.' };
  return { values: { arrivals, bursts, quanta } };
}

export function solveMlfq(input: MlfqInput): MlfqResult {
  const { arrivals, bursts, quanta } = input;
  const n = arrivals.length;
  const levels = quanta.length + 1;
  const queues: number[][] = Array.from({ length: levels }, () => []);
  const level = new Array<number>(n).fill(0);
  const left = [...bursts];
  const firstRun = new Array<number>(n).fill(-1);
  const completion = new Array<number>(n).fill(-1);
  const segments: MlfqSegment[] = [];
  let running = -1;
  let used = 0;
  let segStart = 0;
  let done = 0;
  let demotions = 0;
  let preemptions = 0;
  const close = (t: number, reason: MlfqSegment['reason']) => {
    if (t > segStart) segments.push({ p: running, queue: running >= 0 ? level[running]! : -1, start: segStart, end: t, reason });
    segStart = t;
  };
  for (let t = 0; done < n; t++) {
    // 1. Arrivals at t join Q0 in input order.
    for (let i = 0; i < n; i++) if (arrivals[i] === t) queues[0]!.push(i);
    // 2. The running process may have finished or used up its quantum at t.
    let back = -1;
    if (running >= 0) {
      if (left[running] === 0) {
        completion[running] = t;
        done++;
        close(t, 'done');
        running = -1;
      } else if (level[running]! < quanta.length && used === quanta[level[running]!]) {
        close(t, 'demoted');
        level[running]! += 1;
        demotions++;
        back = running;
        running = -1;
      }
    }
    if (back >= 0) queues[level[back]!]!.push(back);
    if (done === n) break;
    // 3. A higher queue with work preempts a process from a lower queue.
    if (running >= 0 && queues.slice(0, level[running]!).some((q) => q.length > 0)) {
      close(t, 'preempted');
      preemptions++;
      queues[level[running]!]!.push(running);
      running = -1;
    }
    // 4. Pick the head of the highest non-empty queue.
    if (running < 0) {
      const q = queues.find((x) => x.length > 0);
      if (q) {
        if (segStart < t) close(t, 'idle');
        running = q.shift()!;
        used = 0;
        segStart = t;
        if (firstRun[running] === -1) firstRun[running] = t;
      }
    }
    // 5. Run one time unit.
    if (running >= 0) {
      left[running]! -= 1;
      used++;
    }
  }
  const processes: MlfqProcess[] = arrivals.map((a, i) => ({
    name: `P${i + 1}`,
    arrival: a,
    burst: bursts[i]!,
    firstRun: firstRun[i]!,
    completion: completion[i]!,
    turnaround: completion[i]! - a,
    waiting: completion[i]! - a - bursts[i]!,
    response: firstRun[i]! - a,
    finalQueue: level[i]!,
  }));
  const avg = (f: (p: MlfqProcess) => number) => processes.reduce((s, p) => s + f(p), 0) / n;
  const avgWaiting = avg((p) => p.waiting);
  const avgTurnaround = avg((p) => p.turnaround);
  const avgResponse = avg((p) => p.response);
  const lowest = processes.reduce((b, p) => (p.finalQueue > b.finalQueue ? p : b), processes[0]!);
  const answer = `Average waiting ${sig4(avgWaiting)}, turnaround ${sig4(avgTurnaround)}, response ${sig4(avgResponse)}; all done at ${Math.max(...completion)}. ${demotions} demotion${demotions === 1 ? '' : 's'}, ${preemptions} preemption${preemptions === 1 ? '' : 's'}; ${lowest.finalQueue === 0 ? 'every process finished in Q0' : `${lowest.name} sank to Q${lowest.finalQueue}`}.`;
  return { input, segments, processes, avgWaiting, avgTurnaround, avgResponse, demotions, preemptions, answer };
}
