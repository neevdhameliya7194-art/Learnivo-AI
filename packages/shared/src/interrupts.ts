/**
 * Interrupt priority and nesting. Devices sit on a daisy chain, the first one nearest the CPU
 * having the highest priority. Each request arrives at a whole time and needs its interrupt
 * service routine (ISR) to run for a number of time units. The CPU decides at the start of every
 * time unit:
 *   nested:     a request of strictly higher priority than the running routine interrupts it; the
 *               interrupted routine's state is pushed on the stack and resumed later;
 *   non-nested: interrupts stay disabled while a routine runs, so requests wait until it returns,
 *               and then the highest-priority waiting request goes first.
 * Equal priorities never interrupt each other; ties go to the earlier request. Context saving is
 * taken as instant. Deterministic, no AI.
 */

export const IRQ_LIMITS = { maxDevices: 6, maxRequests: 10, maxArrival: 40, maxLength: 12 } as const;

export type IrqMode = 'nested' | 'nonnested';

export interface IrqRequest {
  device: string;
  arrival: number;
  length: number;
}

export interface IrqInput {
  /** Device names, highest priority first. */
  chain: string[];
  requests: IrqRequest[];
  mode: IrqMode;
}

export interface IrqRow {
  /** This row is the time unit from t to t + 1. */
  t: number;
  /** Label of the request whose routine runs, or 'main'. */
  running: string;
  /** Routines on the stack, bottom first; the last one is running. */
  stack: string[];
  /** Requests that have arrived but not started, in arrival order. */
  pending: string[];
  note: string;
}

export interface IrqServed {
  label: string;
  device: string;
  /** 1 is the highest priority. */
  priority: number;
  arrival: number;
  length: number;
  start: number;
  finish: number;
  /** start − arrival */
  wait: number;
  /** finish − arrival */
  response: number;
  /** How many times a higher-priority request interrupted this routine. */
  interrupted: number;
}

export interface IrqResult {
  input: IrqInput;
  rows: IrqRow[];
  served: IrqServed[];
  end: number;
  maxDepth: number;
  answer: string;
}

const NAME = /^[A-Z][A-Z0-9]{0,3}$/;

export function parseInterrupts(chainText: string, requestsText: string, mode: IrqMode): { values?: IrqInput; error?: string } {
  const chain = chainText
    .split(/[\s,>]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!chain.length) return { error: 'Type the devices on the daisy chain, highest priority first, such as DISK KBD PRN.' };
  if (chain.length > IRQ_LIMITS.maxDevices) return { error: `Use at most ${IRQ_LIMITS.maxDevices} devices.` };
  for (const d of chain) {
    if (!NAME.test(d)) return { error: `"${d}" is not a device name. Use a letter, then up to 3 letters or digits.` };
    if (d === 'MAIN') return { error: 'MAIN is the main program, so it cannot be a device.' };
  }
  const dup = chain.find((d, i) => chain.indexOf(d) !== i);
  if (dup) return { error: `${dup} is on the chain twice.` };
  const tokens = requestsText
    .split(/[\s,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the requests as device@arrival+length, such as KBD@1+4.' };
  if (tokens.length > IRQ_LIMITS.maxRequests) return { error: `Use at most ${IRQ_LIMITS.maxRequests} requests.` };
  const requests: IrqRequest[] = [];
  for (const tok of tokens) {
    const m = /^([A-Z][A-Z0-9]*)@(\d+)\+(\d+)$/.exec(tok);
    if (!m) return { error: `"${tok}" is not a request. Write device@arrival+length, such as KBD@1+4.` };
    const [, device, a, l] = m;
    if (!chain.includes(device!)) return { error: `${device} requests an interrupt but is not on the daisy chain.` };
    const arrival = Number(a);
    const length = Number(l);
    if (arrival > IRQ_LIMITS.maxArrival) return { error: `${tok}: requests arrive at time 0 to ${IRQ_LIMITS.maxArrival}.` };
    if (length < 1 || length > IRQ_LIMITS.maxLength) return { error: `${tok}: a routine runs for 1 to ${IRQ_LIMITS.maxLength} time units.` };
    requests.push({ device: device!, arrival, length });
  }
  return { values: { chain, requests, mode } };
}

interface IrqJob extends IrqServed {
  idx: number;
  left: number;
}

export function solveInterrupts(input: IrqInput): IrqResult {
  const { chain, requests, mode } = input;
  const nested = mode === 'nested';
  const counts = new Map<string, number>();
  const totals = new Map<string, number>();
  for (const r of requests) totals.set(r.device, (totals.get(r.device) ?? 0) + 1);
  const jobs: IrqJob[] = requests.map((r, idx): IrqJob => {
    const k = (counts.get(r.device) ?? 0) + 1;
    counts.set(r.device, k);
    const label = totals.get(r.device)! > 1 ? `${r.device}(${k})` : r.device;
    return { ...r, idx, label, priority: chain.indexOf(r.device) + 1, start: -1, finish: -1, wait: 0, response: 0, interrupted: 0, left: r.length };
  });
  const better = (a: IrqJob, b: IrqJob) => a.priority - b.priority || a.arrival - b.arrival || a.idx - b.idx;
  const pending: IrqJob[] = [];
  const stack: IrqJob[] = [];
  const rows: IrqRow[] = [];
  let done = 0;
  let maxDepth = 0;
  let prev = 'main';
  for (let t = 0; done < jobs.length; t++) {
    const said: string[] = [];
    for (const j of jobs.filter((x) => x.arrival === t)) {
      pending.push(j);
      said.push(`${j.label} requests (priority ${j.priority}).`);
    }
    pending.sort(better);
    const best = pending[0];
    const top = stack.at(-1);
    let started: IrqJob | null = null;
    if (best && (!top || (nested && best.priority < top.priority))) {
      if (top) {
        top.interrupted++;
        said.push(`${best.label} has higher priority than ${top.label}, so ${top.label}'s state is pushed on the stack and ${best.label}'s routine starts.`);
      } else said.push(`The CPU acknowledges ${best.label}; its routine starts.`);
      pending.shift();
      stack.push(best);
      best.start = t;
      started = best;
    } else if (best && top) {
      const waiting = pending.filter((p) => p.arrival === t);
      for (const w of waiting) said.push(nested ? `${w.label} waits: it does not have higher priority than ${top.label}.` : `${w.label} waits: interrupts are disabled while ${top.label}'s routine runs.`);
    }
    const run = stack.at(-1);
    maxDepth = Math.max(maxDepth, stack.length);
    if (run && run !== started && prev !== run.label) said.push(`${run.label} resumes from the stack.`);
    if (!run) said.push(prev === 'main' ? 'The main program runs.' : 'No interrupt is waiting, so the main program resumes.');
    const row: IrqRow = { t, running: run ? run.label : 'main', stack: stack.map((s) => s.label), pending: pending.map((p) => p.label), note: '' };
    if (run) {
      run.left--;
      if (run.left === 0) {
        stack.pop();
        run.finish = t + 1;
        done++;
        said.push(`${run.label} finishes at ${t + 1}${stack.length ? ` and returns to ${stack.at(-1)!.label}` : ''}.`);
      }
    }
    row.note = said.join(' ');
    rows.push(row);
    prev = row.running;
  }
  const served: IrqServed[] = jobs.map((j) => ({ label: j.label, device: j.device, priority: j.priority, arrival: j.arrival, length: j.length, start: j.start, finish: j.finish, wait: j.start - j.arrival, response: j.finish - j.arrival, interrupted: j.interrupted }));
  const end = Math.max(...served.map((s) => s.finish));
  const longest = [...served].sort((a, b) => b.wait - a.wait || a.arrival - b.arrival)[0]!;
  const answer = `${nested ? 'Nested' : 'Non-nested'}: all ${served.length} request${served.length === 1 ? ' is' : 's are'} served by t = ${end}; ${maxDepth === 1 ? 'no routine is ever interrupted' : `up to ${maxDepth} routines are on the stack at once`}; ${longest.wait ? `the longest wait is ${longest.label}'s, ${longest.wait} time unit${longest.wait === 1 ? '' : 's'}` : 'no request waits'}.`;
  return { input, rows, served, end, maxDepth, answer };
}
