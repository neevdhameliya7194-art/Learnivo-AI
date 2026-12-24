/**
 * Highest Response Ratio Next, a non-preemptive CPU scheduler: whenever the CPU is free, run the
 * waiting process with the largest (waiting time + burst) / burst. Short jobs score high at once
 * and long jobs score higher the longer they wait, so nobody starves. FCFS and SJF on the same
 * processes are given for comparison. Deterministic, no AI.
 */

export const HRRN_LIMITS = { maxProcs: 8, maxTime: 200 } as const;

export interface HrrnProc {
  name: string;
  arrival: number;
  burst: number;
}

export interface HrrnRun {
  /** Order and times in which the processes run. */
  bars: { name: string; start: number; end: number }[];
  /** Per process, in the order typed. */
  finish: number[];
  turnaround: number[];
  waiting: number[];
  meanTurnaround: number;
  meanWaiting: number;
  maxWaiting: number;
}

export interface HrrnStep {
  time: number;
  ready: { name: string; waited: number; burst: number; ratio: number }[];
  chosen: string;
  note: string;
}

export interface HrrnResult {
  procs: HrrnProc[];
  run: HrrnRun;
  steps: HrrnStep[];
  fcfs: HrrnRun;
  sjf: HrrnRun;
  answer: string;
}

export function hrrnShow(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseHrrn(text: string): { values?: HrrnProc[]; error?: string } {
  const L = HRRN_LIMITS;
  const parts = text.split(/[\s;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type each process as name:arrival,burst, such as A:0,3 B:2,6.' };
  if (parts.length > L.maxProcs) return { error: `Use at most ${L.maxProcs} processes.` };
  const procs: HrrnProc[] = [];
  for (const p of parts) {
    const m = /^([A-Za-z]\w{0,3}):(\d+),(\d+)$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 16)}" should look like A:0,3 (name, colon, arrival, comma, burst; no spaces inside).` };
    const x = { name: m[1]!, arrival: Number(m[2]), burst: Number(m[3]) };
    if (x.burst < 1) return { error: `${x.name} needs a burst of at least 1.` };
    if (x.arrival > L.maxTime || x.burst > L.maxTime) return { error: `Times go up to ${L.maxTime}.` };
    if (procs.some((q) => q.name === x.name)) return { error: `The name ${x.name} is used twice.` };
    procs.push(x);
  }
  return { values: procs };
}

type Score = (p: HrrnProc, now: number) => number;

/** Runs a non-preemptive scheduler: the highest score first; ties go to the earlier arrival, then the order typed. */
function schedule(procs: readonly HrrnProc[], score: Score, onPick?: (now: number, ready: HrrnProc[], chosen: HrrnProc) => void): HrrnRun {
  let left = procs.map((_, i) => i);
  let now = 0;
  const bars: HrrnRun['bars'] = [];
  const finish: number[] = Array(procs.length).fill(0);
  while (left.length) {
    let ready = left.filter((i) => procs[i]!.arrival <= now);
    if (!ready.length) {
      now = Math.min(...left.map((i) => procs[i]!.arrival));
      ready = left.filter((i) => procs[i]!.arrival <= now);
    }
    const t = now;
    const best = ready.reduce((a, b) => {
      const d = score(procs[b]!, t) - score(procs[a]!, t);
      return d > 1e-12 || (Math.abs(d) <= 1e-12 && procs[b]!.arrival < procs[a]!.arrival) ? b : a;
    });
    const p = procs[best]!;
    onPick?.(now, ready.map((i) => procs[i]!), p);
    bars.push({ name: p.name, start: now, end: now + p.burst });
    now += p.burst;
    finish[best] = now;
    left = left.filter((i) => i !== best);
  }
  const turnaround = procs.map((p, i) => finish[i]! - p.arrival);
  const waiting = procs.map((p, i) => turnaround[i]! - p.burst);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return { bars, finish, turnaround, waiting, meanTurnaround: mean(turnaround), meanWaiting: mean(waiting), maxWaiting: Math.max(...waiting) };
}

export function solveHrrn(procs: HrrnProc[]): HrrnResult {
  const s = hrrnShow;
  const steps: HrrnStep[] = [];
  const ratio: Score = (p, now) => (now - p.arrival + p.burst) / p.burst;
  const run = schedule(procs, ratio, (time, ready, chosen) => {
    const rows = ready.map((p) => ({ name: p.name, waited: time - p.arrival, burst: p.burst, ratio: ratio(p, time) }));
    const top = ratio(chosen, time);
    const tie = rows.filter((x) => Math.abs(x.ratio - top) <= 1e-12).length > 1;
    const sums = rows.map((x) => `${x.name} (${x.waited} + ${x.burst})/${x.burst} = ${s(x.ratio)}`).join(', ');
    steps.push({
      time,
      ready: rows,
      chosen: chosen.name,
      note: rows.length === 1 ? `Time ${time}: only ${chosen.name} is waiting, so it runs until ${time + chosen.burst}.` : `Time ${time}: ${sums}. ${tie ? `A tie, so the earlier arrival, ${chosen.name}, runs` : `${chosen.name} is highest and runs`} until ${time + chosen.burst}.`,
    });
  });
  return {
    procs,
    run,
    steps,
    fcfs: schedule(procs, (p) => -p.arrival),
    sjf: schedule(procs, (p) => -p.burst),
    answer: `HRRN runs ${run.bars.map((b) => b.name).join(', ')}. Mean waiting time ${s(run.meanWaiting)}, mean turnaround time ${s(run.meanTurnaround)}.`,
  };
}
