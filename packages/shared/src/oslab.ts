/**
 * Operating-systems lab: the four numericals every OS course sets, worked step by step.
 * CPU scheduling (Gantt chart and times), page replacement, Banker's algorithm and disk
 * scheduling. Deterministic and offline: every number is calculated here, none by AI.
 */

export const OS_LIMITS = { maxProcs: 8, maxBurst: 99, maxArrival: 200, maxQuantum: 20, maxRefs: 30, maxFrames: 7, maxPage: 99, maxResources: 4, maxCylinder: 4999, maxRequests: 20 } as const;

const ints = (line: string) => (line.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const whole = (n: number) => Number.isInteger(n) && n >= 0;
const round2 = (n: number) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------------ CPU scheduling */

export type SchedAlgorithm = 'fcfs' | 'sjf' | 'srtf' | 'rr' | 'priority' | 'priority_p';
export const SCHED_INFO: Record<SchedAlgorithm, { name: string; short: string; preemptive: boolean; rule: string }> = {
  fcfs: { name: 'First come, first served', short: 'FCFS', preemptive: false, rule: 'Runs processes in arrival order, each to completion.' },
  sjf: { name: 'Shortest job first', short: 'SJF', preemptive: false, rule: 'When the CPU is free, picks the waiting process with the shortest burst and runs it to completion.' },
  srtf: { name: 'Shortest remaining time first', short: 'SRTF', preemptive: true, rule: 'Always runs the process with the least time left; a new arrival with a shorter remaining time takes the CPU.' },
  rr: { name: 'Round robin', short: 'RR', preemptive: true, rule: 'Each process runs for at most one time quantum, then goes to the back of the ready queue.' },
  priority: { name: 'Priority', short: 'Priority', preemptive: false, rule: 'When the CPU is free, picks the waiting process with the highest priority (lowest number) and runs it to completion.' },
  priority_p: { name: 'Priority, preemptive', short: 'Priority (P)', preemptive: true, rule: 'Always runs the highest-priority process (lowest number); a higher-priority arrival takes the CPU.' },
};

export interface Proc {
  id: string;
  arrival: number;
  burst: number;
  /** Lower number = higher priority. */
  priority: number;
}

/** One line per process: "arrival burst" or "arrival burst priority". Names are P1, P2, … in order. */
export function parseProcesses(text: string): { procs: Proc[]; error?: string } {
  const lines = text.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { procs: [], error: 'Add at least one process: arrival time and burst time on a line.' };
  if (lines.length > OS_LIMITS.maxProcs) return { procs: [], error: `Use at most ${OS_LIMITS.maxProcs} processes.` };
  const procs: Proc[] = [];
  for (const [i, line] of lines.entries()) {
    // A leading name such as "P1" is allowed and ignored.
    const n = ints(line.replace(/^[A-Za-z]+\d*\s*[:=]?\s*/, ''));
    if (n.length < 2 || n.length > 3) return { procs: [], error: `Line ${i + 1}: write arrival and burst (and priority if needed), for example "0 5 2".` };
    const [arrival, burst, priority = 0] = n as [number, number, number?];
    if (!whole(arrival) || arrival > OS_LIMITS.maxArrival) return { procs: [], error: `Line ${i + 1}: arrival must be a whole number from 0 to ${OS_LIMITS.maxArrival}.` };
    if (!whole(burst) || burst < 1 || burst > OS_LIMITS.maxBurst) return { procs: [], error: `Line ${i + 1}: burst must be a whole number from 1 to ${OS_LIMITS.maxBurst}.` };
    if (!whole(priority) || priority > 99) return { procs: [], error: `Line ${i + 1}: priority must be a whole number from 0 to 99.` };
    procs.push({ id: `P${i + 1}`, arrival, burst, priority });
  }
  return { procs };
}

export interface Slice {
  /** Process id, or null when the CPU is idle. */
  id: string | null;
  start: number;
  end: number;
}

export interface SchedRow extends Proc {
  completion: number;
  /** completion − arrival */
  turnaround: number;
  /** turnaround − burst */
  waiting: number;
  /** first time on the CPU − arrival */
  response: number;
}

export interface SchedResult {
  slices: Slice[];
  rows: SchedRow[];
  avgWaiting: number;
  avgTurnaround: number;
  avgResponse: number;
  /** Times the CPU moved from one process to a different one. */
  contextSwitches: number;
  /** Busy time ÷ total time, as a percentage. */
  utilisation: number;
  /** One line per decision, in order. */
  steps: string[];
}

/**
 * Runs the chosen algorithm. Ties are broken by earlier arrival, then by the order the processes
 * were listed. Round robin uses the usual textbook rule: a process arriving at the instant another
 * one's quantum ends joins the queue ahead of the one that was just stopped.
 */
export function schedule(procs: readonly Proc[], algorithm: SchedAlgorithm, quantum = 2): SchedResult {
  const order = new Map(procs.map((p, i) => [p.id, i]));
  const left = new Map(procs.map((p) => [p.id, p.burst]));
  const first = new Map<string, number>();
  const done = new Map<string, number>();
  const slices: Slice[] = [];
  const steps: string[] = [];
  const byId = new Map(procs.map((p) => [p.id, p]));
  const run = (id: string | null, start: number, end: number) => {
    const last = slices.at(-1);
    if (last && last.id === id && last.end === start) last.end = end;
    else slices.push({ id, start, end });
    if (id !== null && !first.has(id)) first.set(id, start);
  };
  const tie = (a: Proc, b: Proc) => a.arrival - b.arrival || order.get(a.id)! - order.get(b.id)!;
  const waiting = (t: number) => procs.filter((p) => p.arrival <= t && left.get(p.id)! > 0);
  const nextArrival = (t: number) => Math.min(...procs.filter((p) => p.arrival > t && left.get(p.id)! > 0).map((p) => p.arrival));
  const names = (ps: Proc[]) => ps.map((p) => p.id).join(', ');
  let t = 0;
  const q = Math.max(1, Math.min(OS_LIMITS.maxQuantum, Math.floor(quantum)));

  if (algorithm === 'rr') {
    const queue: string[] = [];
    const queued = new Set<string>();
    const admit = (upTo: number) => {
      for (const p of [...procs].sort(tie)) {
        if (p.arrival <= upTo && left.get(p.id)! > 0 && !queued.has(p.id)) {
          queue.push(p.id);
          queued.add(p.id);
        }
      }
    };
    admit(0);
    while (done.size < procs.length) {
      if (!queue.length) {
        const na = nextArrival(t);
        steps.push(`t = ${t}: nothing is ready, so the CPU is idle until t = ${na}.`);
        run(null, t, na);
        t = na;
        admit(t);
        continue;
      }
      const id = queue.shift()!;
      const use = Math.min(q, left.get(id)!);
      const after = left.get(id)! - use;
      steps.push(`t = ${t}: ${id} is at the front of the queue${queue.length ? ` (then ${queue.join(', ')})` : ''}. It runs for ${use} (quantum ${q})${after ? `, ${after} left, and goes to the back` : ' and finishes'}.`);
      run(id, t, t + use);
      t += use;
      left.set(id, after);
      admit(t); // arrivals during or at the end of this slice go ahead of the stopped process
      if (after > 0) queue.push(id);
      else done.set(id, t);
    }
  } else {
    const pre = SCHED_INFO[algorithm].preemptive;
    const key = (p: Proc) => (algorithm === 'fcfs' ? p.arrival : algorithm === 'sjf' ? p.burst : algorithm === 'srtf' ? left.get(p.id)! : p.priority);
    const what = algorithm === 'fcfs' ? 'arrived first' : algorithm === 'sjf' ? 'has the shortest burst' : algorithm === 'srtf' ? 'has the least time left' : 'has the highest priority';
    let current: string | null = null;
    while (done.size < procs.length) {
      const ready = waiting(t);
      if (!ready.length) {
        const na = nextArrival(t);
        steps.push(`t = ${t}: nothing is ready, so the CPU is idle until t = ${na}.`);
        run(null, t, na);
        t = na;
        current = null;
        continue;
      }
      // A running process keeps the CPU on a tie, so there is no needless switch.
      const pick = [...ready].sort((a, b) => key(a) - key(b) || (a.id === current ? -1 : b.id === current ? 1 : 0) || tie(a, b))[0]!;
      const remaining = left.get(pick.id)!;
      let until = t + remaining;
      if (pre) {
        const na = nextArrival(t);
        if (na < until) until = na; // re-decide when someone new arrives
      }
      if (pick.id !== current) {
        const others = ready.filter((p) => p.id !== pick.id);
        const detail = algorithm === 'srtf' ? ` (${remaining} left)` : algorithm === 'sjf' ? ` (burst ${pick.burst})` : algorithm.startsWith('priority') ? ` (priority ${pick.priority})` : '';
        steps.push(`t = ${t}: ready: ${names(ready)}. ${pick.id} ${others.length ? what : 'is the only one ready'}${detail}${current && left.get(current)! > 0 ? `, so it takes the CPU from ${current}` : ''}.`);
      }
      run(pick.id, t, until);
      left.set(pick.id, remaining - (until - t));
      t = until;
      current = pick.id;
      if (left.get(pick.id) === 0) {
        done.set(pick.id, t);
        steps.push(`t = ${t}: ${pick.id} finishes.`);
      }
    }
  }

  const rows: SchedRow[] = procs.map((p) => {
    const completion = done.get(p.id)!;
    const turnaround = completion - p.arrival;
    return { ...byId.get(p.id)!, completion, turnaround, waiting: turnaround - p.burst, response: first.get(p.id)! - p.arrival };
  });
  const avg = (f: (r: SchedRow) => number) => round2(rows.reduce((n, r) => n + f(r), 0) / rows.length);
  const busy = slices.filter((s) => s.id !== null).reduce((n, s) => n + (s.end - s.start), 0);
  const total = slices.at(-1)?.end ?? 0;
  const runs = slices.filter((s) => s.id !== null);
  return {
    slices,
    rows,
    avgWaiting: avg((r) => r.waiting),
    avgTurnaround: avg((r) => r.turnaround),
    avgResponse: avg((r) => r.response),
    contextSwitches: Math.max(0, runs.length - 1),
    utilisation: total ? round2((busy / total) * 100) : 0,
    steps,
  };
}

/* ------------------------------------------------------------------ page replacement */

export type PageAlgorithm = 'fifo' | 'lru' | 'optimal' | 'clock';
export const PAGE_INFO: Record<PageAlgorithm, { name: string; rule: string }> = {
  fifo: { name: 'FIFO', rule: 'Replaces the page that has been in memory the longest.' },
  lru: { name: 'LRU', rule: 'Replaces the page that was used least recently.' },
  optimal: { name: 'Optimal', rule: 'Replaces the page that will not be needed for the longest time. It needs the future, so it is only a yardstick.' },
  clock: { name: 'Second chance (clock)', rule: 'FIFO, but a page whose reference bit is 1 gets its bit cleared and is skipped once.' },
};

export function parseReferenceString(text: string): { refs: number[]; error?: string } {
  const refs = ints(text);
  if (!refs.length) return { refs: [], error: 'Type the page numbers, separated by spaces or commas.' };
  if (refs.length > OS_LIMITS.maxRefs) return { refs: [], error: `Use at most ${OS_LIMITS.maxRefs} page references.` };
  if (refs.some((r) => !whole(r) || r > OS_LIMITS.maxPage)) return { refs: [], error: `Page numbers must be whole numbers from 0 to ${OS_LIMITS.maxPage}.` };
  return { refs };
}

export interface PageStep {
  ref: number;
  /** Frame contents after this reference (null = empty). */
  frames: (number | null)[];
  fault: boolean;
  /** Frame index that was filled or replaced, or the frame that was hit. */
  slot: number;
  replaced: number | null;
  /** Reference bits after this step (clock only). */
  bits?: (0 | 1)[];
  note: string;
}

export interface PageResult {
  steps: PageStep[];
  faults: number;
  hits: number;
}

export function pageReplacement(refs: readonly number[], frameCount: number, algorithm: PageAlgorithm): PageResult {
  const n = Math.max(1, Math.min(OS_LIMITS.maxFrames, Math.floor(frameCount)));
  const frames: (number | null)[] = Array.from({ length: n }, () => null);
  const loaded: number[] = Array.from({ length: n }, () => -1); // when each frame was filled
  const used: number[] = Array.from({ length: n }, () => -1); // when each frame was last used
  const bits: (0 | 1)[] = Array.from({ length: n }, () => 0);
  let hand = 0;
  const steps: PageStep[] = [];
  refs.forEach((ref, i) => {
    const hit = frames.indexOf(ref);
    if (hit >= 0) {
      used[hit] = i;
      bits[hit] = 1;
      steps.push({ ref, frames: [...frames], fault: false, slot: hit, replaced: null, ...(algorithm === 'clock' ? { bits: [...bits] } : {}), note: `${ref} is already in frame ${hit + 1}: hit.` });
      return;
    }
    let slot = frames.indexOf(null);
    let note: string;
    let replaced: number | null = null;
    if (slot >= 0 && algorithm !== 'clock') {
      note = `${ref} is not in memory: fault. Frame ${slot + 1} is empty, so it goes there.`;
    } else if (algorithm === 'clock') {
      const skipped: number[] = [];
      while (frames[hand] !== null && bits[hand] === 1) {
        bits[hand] = 0;
        skipped.push(frames[hand]!);
        hand = (hand + 1) % n;
      }
      slot = hand;
      replaced = frames[slot]!;
      hand = (hand + 1) % n;
      note = `${ref} is not in memory: fault. ${skipped.length ? `${skipped.join(', ')} had reference bit 1, so ${skipped.length === 1 ? 'it gets' : 'they get'} a second chance (bit cleared). ` : ''}${replaced === null ? `Frame ${slot + 1} is empty, so it goes there.` : `${replaced} has bit 0 and is replaced.`}`;
    } else if (algorithm === 'fifo') {
      slot = loaded.indexOf(Math.min(...loaded));
      replaced = frames[slot]!;
      note = `${ref} is not in memory: fault. ${replaced} has been in memory the longest and is replaced.`;
    } else if (algorithm === 'lru') {
      slot = used.indexOf(Math.min(...used));
      replaced = frames[slot]!;
      note = `${ref} is not in memory: fault. ${replaced} was used least recently and is replaced.`;
    } else {
      // Optimal: the page whose next use is farthest away (never used again wins; then the oldest).
      const next = frames.map((p) => {
        const k = refs.indexOf(p!, i + 1);
        return k < 0 ? Infinity : k;
      });
      const far = Math.max(...next);
      const candidates = next.map((v, k) => (v === far ? k : -1)).filter((k) => k >= 0);
      slot = candidates.sort((a, b) => loaded[a]! - loaded[b]!)[0]!;
      replaced = frames[slot]!;
      note = `${ref} is not in memory: fault. ${replaced} ${far === Infinity ? 'is never used again' : 'is needed farthest in the future'} and is replaced.`;
    }
    frames[slot] = ref;
    loaded[slot] = i;
    used[slot] = i;
    // A newly loaded page starts with its reference bit set (the usual textbook convention).
    bits[slot] = 1;
    steps.push({ ref, frames: [...frames], fault: true, slot, replaced, ...(algorithm === 'clock' ? { bits: [...bits] } : {}), note });
  });
  const faults = steps.filter((s) => s.fault).length;
  return { steps, faults, hits: steps.length - faults };
}

/* ------------------------------------------------------------------ Banker's algorithm */

export interface BankerState {
  /** allocation[i][j]: units of resource j held by process i */
  allocation: number[][];
  /** max[i][j]: the most process i may ever ask for */
  max: number[][];
  available: number[];
}

function parseRows(text: string): number[][] {
  return text.split(/\n|;/).map((l) => l.trim()).filter(Boolean).map((l) => ints(l.replace(/^[A-Za-z]+\d*\s*[:=]?\s*/, '')));
}

export function parseBanker(allocationText: string, maxText: string, availableText: string): { state?: BankerState; error?: string } {
  const allocation = parseRows(allocationText);
  const max = parseRows(maxText);
  const available = ints(availableText);
  const m = available.length;
  if (!m || m > OS_LIMITS.maxResources) return { error: `Available needs 1 to ${OS_LIMITS.maxResources} numbers, one per resource type.` };
  if (!allocation.length || allocation.length > OS_LIMITS.maxProcs) return { error: `Use 1 to ${OS_LIMITS.maxProcs} processes, one line each.` };
  if (max.length !== allocation.length) return { error: `Allocation has ${allocation.length} line${allocation.length === 1 ? '' : 's'} but Max has ${max.length}. They need one line per process.` };
  for (const [name, rows] of [['Allocation', allocation], ['Max', max]] as const) {
    const bad = rows.findIndex((r) => r.length !== m || r.some((v) => !whole(v) || v > 999));
    if (bad >= 0) return { error: `${name}, line ${bad + 1}: write ${m} whole number${m === 1 ? '' : 's'} (one per resource type).` };
  }
  if (!available.every((v) => whole(v) && v <= 999)) return { error: 'Available must be whole numbers.' };
  for (let i = 0; i < allocation.length; i++) {
    if (allocation[i]!.some((v, j) => v > max[i]![j]!)) return { error: `P${i}: allocation is more than its Max, which cannot happen.` };
  }
  return { state: { allocation, max, available } };
}

export interface SafetyResult {
  need: number[][];
  safe: boolean;
  /** Process indices in the order they can finish (all of them when safe). */
  sequence: number[];
  steps: string[];
}

const vec = (v: readonly number[]) => `(${v.join(', ')})`;

/** The safety algorithm: finish, in order, each process whose need fits in Work, until none is left or none fits. */
export function bankerSafety(s: BankerState): SafetyResult {
  const n = s.allocation.length;
  const need = s.max.map((row, i) => row.map((v, j) => v - s.allocation[i]![j]!));
  const work = [...s.available];
  const finished = Array.from({ length: n }, () => false);
  const sequence: number[] = [];
  const steps: string[] = [`Need = Max − Allocation. Work starts as Available = ${vec(work)}.`];
  // Pass over the processes in order, again and again, until a whole pass finishes nobody
  // (the order textbooks use, so the safe sequence matches worked examples).
  for (let progress = true; progress; ) {
    progress = false;
    for (let i = 0; i < n; i++) {
      if (finished[i] || !need[i]!.every((v, j) => v <= work[j]!)) continue;
      const before = vec(work);
      s.allocation[i]!.forEach((v, j) => (work[j]! += v));
      finished[i] = true;
      sequence.push(i);
      progress = true;
      steps.push(`P${i}: Need ${vec(need[i]!)} ≤ Work ${before}, so it can finish and release ${vec(s.allocation[i]!)}. Work = ${vec(work)}.`);
    }
  }
  const safe = sequence.length === n;
  if (safe) steps.push(`All processes can finish: the state is safe. Safe sequence: ${sequence.map((i) => `P${i}`).join(' → ')}.`);
  else {
    const stuck = finished.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
    steps.push(`${stuck.map((i) => `P${i}`).join(', ')} cannot finish: ${stuck.length === 1 ? 'its need is' : 'each need is'} more than Work ${vec(work)}. The state is unsafe (deadlock is possible).`);
  }
  return { need, safe, sequence, steps };
}

export interface RequestResult {
  granted: boolean;
  reason: string;
  /** The state after granting, with its safety check (only when the first two checks pass). */
  after?: SafetyResult;
}

/** The resource-request algorithm for one process. */
export function bankerRequest(s: BankerState, proc: number, request: readonly number[]): RequestResult {
  const need = s.max[proc]!.map((v, j) => v - s.allocation[proc]![j]!);
  if (request.some((v, j) => v > need[j]!)) return { granted: false, reason: `Request ${vec(request)} is more than P${proc}'s Need ${vec(need)}: the process is asking for more than it declared. Error.` };
  if (request.some((v, j) => v > s.available[j]!)) return { granted: false, reason: `Request ${vec(request)} is more than Available ${vec(s.available)}: P${proc} must wait.` };
  const next: BankerState = {
    allocation: s.allocation.map((row, i) => (i === proc ? row.map((v, j) => v + request[j]!) : [...row])),
    max: s.max.map((row) => [...row]),
    available: s.available.map((v, j) => v - request[j]!),
  };
  const after = bankerSafety(next);
  return after.safe
    ? { granted: true, reason: `Pretend to grant it: Available becomes ${vec(next.available)}. The new state is safe (${after.sequence.map((i) => `P${i}`).join(' → ')}), so the request is granted.`, after }
    : { granted: false, reason: `Pretend to grant it: Available becomes ${vec(next.available)}. The new state is unsafe, so the request is refused and P${proc} waits.`, after };
}

/* ------------------------------------------------------------------ disk scheduling */

export type DiskAlgorithm = 'fcfs' | 'sstf' | 'scan' | 'cscan' | 'look' | 'clook';
export const DISK_INFO: Record<DiskAlgorithm, { name: string; rule: string }> = {
  fcfs: { name: 'FCFS', rule: 'Serves requests in the order they arrived.' },
  sstf: { name: 'SSTF', rule: 'Always serves the request closest to the head. Far requests can starve.' },
  scan: { name: 'SCAN', rule: 'The head sweeps to the end of the disk serving requests, then reverses (the elevator).' },
  cscan: { name: 'C-SCAN', rule: 'Sweeps to the end, jumps back to the other end without serving, and sweeps the same way again.' },
  look: { name: 'LOOK', rule: 'Like SCAN, but reverses at the last request instead of going to the end of the disk.' },
  clook: { name: 'C-LOOK', rule: 'Like C-SCAN, but only goes as far as the last request each way.' },
};

export function parseDisk(requestsText: string, headText: string, maxText: string): { requests: number[]; head: number; max: number; error?: string } {
  const requests = ints(requestsText);
  const head = Number(headText);
  const max = Number(maxText);
  const bad = (error: string) => ({ requests: [], head: 0, max: 0, error });
  if (!whole(max) || max < 1 || max > OS_LIMITS.maxCylinder) return bad(`Last cylinder must be a whole number from 1 to ${OS_LIMITS.maxCylinder}.`);
  if (headText.trim() === '' || !whole(head) || head > max) return bad(`Head position must be a whole number from 0 to ${max}.`);
  if (!requests.length) return bad('Type the requested cylinders, separated by spaces or commas.');
  if (requests.length > OS_LIMITS.maxRequests) return bad(`Use at most ${OS_LIMITS.maxRequests} requests.`);
  if (requests.some((r) => !whole(r) || r > max)) return bad(`Each request must be a whole number from 0 to ${max}.`);
  return { requests, head, max };
}

export interface DiskResult {
  /** Every cylinder the head visits, starting with its first position. */
  path: number[];
  /** For each move: from, to, distance, and whether it was a jump that serves nothing. */
  moves: { from: number; to: number; distance: number; jump: boolean; served: boolean }[];
  total: number;
  steps: string[];
}

/** `up` = the head is moving towards higher cylinder numbers (used by SCAN, C-SCAN, LOOK and C-LOOK). */
export function diskSchedule(requests: readonly number[], head: number, max: number, algorithm: DiskAlgorithm, up = true): DiskResult {
  const stops: { to: number; jump: boolean; served: boolean; why: string }[] = [];
  const lower = requests.filter((r) => r < head).sort((a, b) => a - b);
  const upper = requests.filter((r) => r >= head).sort((a, b) => a - b);
  const serve = (list: number[], why: string) => list.forEach((to) => stops.push({ to, jump: false, served: true, why }));
  if (algorithm === 'fcfs') serve([...requests], 'next in arrival order');
  else if (algorithm === 'sstf') {
    const pending = [...requests];
    let at = head;
    while (pending.length) {
      let best = 0;
      pending.forEach((r, i) => {
        if (Math.abs(r - at) < Math.abs(pending[best]! - at)) best = i;
      });
      at = pending.splice(best, 1)[0]!;
      stops.push({ to: at, jump: false, served: true, why: 'closest to the head' });
    }
  } else {
    const ahead = up ? upper : [...lower].reverse();
    const behind = up ? lower : upper;
    const end = up ? max : 0;
    const start = up ? 0 : max;
    serve(ahead, up ? 'on the way up' : 'on the way down');
    if (behind.length) {
      if (algorithm === 'scan') {
        if (ahead.at(-1) !== end) stops.push({ to: end, jump: false, served: false, why: `go on to the end of the disk (${end}), then reverse` });
        serve(up ? [...behind].reverse() : behind, up ? 'on the way back down' : 'on the way back up');
      } else if (algorithm === 'look') {
        serve(up ? [...behind].reverse() : behind, up ? 'reverse at the last request; on the way back down' : 'reverse at the last request; on the way back up');
      } else if (algorithm === 'cscan') {
        if (ahead.at(-1) !== end) stops.push({ to: end, jump: false, served: false, why: `go on to the end of the disk (${end})` });
        stops.push({ to: start, jump: true, served: false, why: `jump back to cylinder ${start} without serving` });
        serve(up ? behind : [...behind].reverse(), 'sweeping the same way again');
      } else {
        const firstBack = up ? behind[0]! : behind.at(-1)!;
        stops.push({ to: firstBack, jump: true, served: true, why: 'jump back to the farthest waiting request' });
        serve((up ? behind : [...behind].reverse()).slice(1), 'sweeping the same way again');
      }
    }
  }
  const path = [head];
  const moves: DiskResult['moves'] = [];
  const steps: string[] = [];
  let at = head;
  for (const s of stops) {
    const distance = Math.abs(s.to - at);
    moves.push({ from: at, to: s.to, distance, jump: s.jump, served: s.served });
    steps.push(`${at} → ${s.to}: ${distance} cylinder${distance === 1 ? '' : 's'} (${s.why}).`);
    path.push(s.to);
    at = s.to;
  }
  const total = moves.reduce((n, m) => n + m.distance, 0);
  steps.push(`Total head movement = ${moves.map((m) => m.distance).join(' + ') || '0'} = ${total} cylinders.`);
  return { path, moves, total, steps };
}
