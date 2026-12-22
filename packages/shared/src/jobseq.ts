/**
 * Job sequencing with deadlines: jobs of one time unit, each worth its profit only if it finishes by
 * its deadline, on one machine. The greedy method takes the jobs from the most profitable down and
 * puts each in the latest free slot before its deadline. Deterministic, no AI.
 */

export const JOBSEQ_LIMITS = { maxJobs: 10, maxDeadline: 10, maxProfit: 100000 } as const;

export interface JobSeqJob {
  name: string;
  profit: number;
  deadline: number;
}

export interface JobSeqInput {
  jobs: JobSeqJob[];
}

export interface JobSeqStep {
  job: JobSeqJob;
  /** Slots tried from the deadline down; the last one is the slot taken, unless every one was full. */
  tried: number[];
  slot: number | null;
  /** The schedule afterwards: name of the job in each slot. */
  slots: (string | null)[];
  total: number;
  note: string;
}

export interface JobSeqResult {
  input: JobSeqInput;
  /** Number of slots: the latest deadline. */
  size: number;
  steps: JobSeqStep[];
  slots: (string | null)[];
  profit: number;
  done: string[];
  dropped: string[];
  /** What taking the jobs in order of deadline alone would earn, for comparison. */
  byDeadline: number;
  answer: string;
}

export function parseJobSeq(text: string): { values?: JobSeqInput; error?: string } {
  const L = JOBSEQ_LIMITS;
  const lines = text.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type one job on each line: name, profit, deadline, like A 100 2.' };
  if (lines.length > L.maxJobs) return { error: `Use at most ${L.maxJobs} jobs.` };
  const jobs: JobSeqJob[] = [];
  for (const line of lines) {
    const m = /^([A-Za-z]\w{0,3})[\s,]+(\d+)[\s,]+(\d+)$/.exec(line);
    if (!m) return { error: `"${line.slice(0, 16)}" is not a job. Write a short name, the profit and the deadline as whole numbers, like A 100 2.` };
    const [name, profit, deadline] = [m[1]!, Number(m[2]), Number(m[3])];
    if (jobs.some((j) => j.name === name)) return { error: `There are two jobs called ${name}.` };
    if (profit < 1 || profit > L.maxProfit) return { error: `The profit of ${name} must be from 1 to ${L.maxProfit}.` };
    if (deadline < 1 || deadline > L.maxDeadline) return { error: `The deadline of ${name} must be from 1 to ${L.maxDeadline}.` };
    jobs.push({ name, profit, deadline });
  }
  return { values: { jobs } };
}

export function solveJobSeq(input: JobSeqInput): JobSeqResult {
  const { jobs } = input;
  const size = Math.max(...jobs.map((j) => j.deadline));
  // Equal profits keep the order typed; the total does not depend on it.
  const order = [...jobs].sort((a, b) => b.profit - a.profit);
  let slots: (string | null)[] = Array.from({ length: size }, () => null);
  let total = 0;
  const steps: JobSeqStep[] = [];
  for (const job of order) {
    const tried: number[] = [];
    let slot: number | null = null;
    for (let t = job.deadline; t >= 1 && slot === null; t--) {
      tried.push(t);
      if (slots[t - 1] === null) slot = t;
    }
    if (slot !== null) {
      slots = slots.map((s, i) => (i === slot! - 1 ? job.name : s));
      total += job.profit;
    }
    const full = tried.slice(0, slot === null ? undefined : -1);
    const why = full.length ? `Slot${full.length === 1 ? '' : 's'} ${full.join(', ')} ${full.length === 1 ? 'is' : 'are'} taken` : '';
    steps.push({
      job,
      tried,
      slot,
      slots,
      total,
      note: `${job.name}, profit ${job.profit}, deadline ${job.deadline}. ${slot === null ? `${why}, so ${job.name} cannot finish in time and is dropped.` : `${why ? `${why}, so it goes in slot ${slot}` : `Slot ${slot} is free, so it goes there`}. Profit so far ${total}.`}`,
    });
  }
  let time = 0;
  let byDeadline = 0;
  for (const j of [...jobs].sort((a, b) => a.deadline - b.deadline)) {
    if (time < j.deadline) {
      time++;
      byDeadline += j.profit;
    }
  }
  const done = slots.filter((s): s is string => s !== null);
  const dropped = order.filter((j) => !done.includes(j.name)).map((j) => j.name);
  return {
    input,
    size,
    steps,
    slots,
    profit: total,
    done,
    dropped,
    byDeadline,
    answer: `Best profit ${total}: do ${done.join(', ')}${done.length > 1 ? ' in that order' : ''}${dropped.length ? `, and drop ${dropped.join(', ')}` : '. Every job fits'}.`,
  };
}
