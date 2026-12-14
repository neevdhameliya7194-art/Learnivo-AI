/**
 * Two-process mutual exclusion in software: Peterson's algorithm and three classic attempts that
 * fail, run one line at a time in an order the student types. Every process loops
 *   remainder section → entry code → critical section → exit code → remainder…
 * A step runs one line of the chosen process; a busy-wait line whose condition holds leaves the
 * process where it is. The whole state space is also searched (all interleavings) to check mutual
 * exclusion, deadlock and progress. Deterministic, no AI.
 */

export const PETERSON_LIMITS = { maxSteps: 40 } as const;

export type MutexAlgo = 'peterson' | 'flags' | 'testset' | 'turn';

interface AlgoSpec {
  name: string;
  /** Code lines for process i (other process j); line 0 is the remainder section. */
  lines: string[];
  /** The line index that means "in the critical section" (running it leaves). */
  cs: number;
  /** The busy-wait line. */
  wait: number;
}

export const MUTEX_ALGOS: Record<MutexAlgo, AlgoSpec> = {
  peterson: { name: "Peterson's algorithm", lines: ['remainder section', 'flag[i] = true', 'turn = j', 'while (flag[j] && turn == j) wait', 'critical section; flag[i] = false'], cs: 4, wait: 3 },
  flags: { name: 'Flags: set, then test', lines: ['remainder section', 'flag[i] = true', 'while (flag[j]) wait', 'critical section; flag[i] = false'], cs: 3, wait: 2 },
  testset: { name: 'Flags: test, then set', lines: ['remainder section', 'while (flag[j]) wait', 'flag[i] = true', 'critical section; flag[i] = false'], cs: 3, wait: 1 },
  turn: { name: 'Strict alternation (turn only)', lines: ['remainder section', 'while (turn != i) wait', 'critical section; turn = j'], cs: 2, wait: 1 },
};

export interface MutexState {
  pc: [number, number];
  flag: [boolean, boolean];
  turn: 0 | 1;
}

export interface PetersonInput {
  algo: MutexAlgo;
  /** Which process runs each step. */
  steps: (0 | 1)[];
  /** Starting value of turn. */
  turn: 0 | 1;
}

export interface PetersonRow {
  step: number;
  who: 0 | 1;
  line: string;
  state: MutexState;
  waited: boolean;
  note: string;
}

export interface MutexCheck {
  states: number;
  mutualExclusion: boolean;
  deadlockFree: boolean;
  progress: boolean;
  /** One plain sentence per property. */
  lines: string[];
}

export interface PetersonResult {
  input: PetersonInput;
  rows: PetersonRow[];
  entries: [number, number];
  waits: number;
  /** First step (1-based) at which both were in the critical section, deadlocked, or a needless wait happened; 0 if never. */
  bothInside: number;
  deadlock: number;
  needlessWait: number;
  check: MutexCheck;
  answer: string;
}

export function parsePeterson(algo: MutexAlgo, stepsText: string, turnText: string): { values?: PetersonInput; error?: string } {
  const tokens = stepsText
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the order the processes run in, such as P0 P1 P0 P1.' };
  if (tokens.length > PETERSON_LIMITS.maxSteps) return { error: `Use at most ${PETERSON_LIMITS.maxSteps} steps.` };
  const steps: (0 | 1)[] = [];
  for (const t of tokens) {
    const m = /^P?([01])$/i.exec(t);
    if (!m) return { error: `"${t.slice(0, 10)}" is not a process. Use P0 and P1 (or just 0 and 1).` };
    steps.push(m[1] === '0' ? 0 : 1);
  }
  const turn = turnText.trim().replace(/^P/i, '');
  if (turn !== '0' && turn !== '1') return { error: 'turn starts as 0 or 1.' };
  return { values: { algo, steps, turn: turn === '0' ? 0 : 1 } };
}

const blocked = (algo: MutexAlgo, s: MutexState, i: 0 | 1): boolean => {
  const j = (1 - i) as 0 | 1;
  if (s.pc[i] !== MUTEX_ALGOS[algo].wait) return false;
  if (algo === 'peterson') return s.flag[j] && s.turn === j;
  if (algo === 'turn') return s.turn !== i;
  return s.flag[j];
};

/** Run one line of process i. */
function stepOnce(algo: MutexAlgo, s: MutexState, i: 0 | 1): { next: MutexState; waited: boolean; note: string; entered: boolean } {
  const spec = MUTEX_ALGOS[algo];
  const j = (1 - i) as 0 | 1;
  const P = `P${i}`;
  const next: MutexState = { pc: [...s.pc] as [number, number], flag: [...s.flag] as [boolean, boolean], turn: s.turn };
  const pc = s.pc[i];
  const advance = () => (next.pc[i] = (pc + 1) % spec.lines.length);
  const tf = (b: boolean) => (b ? 'true' : 'false');
  if (pc === 0) {
    advance();
    return { next, waited: false, entered: false, note: `${P} leaves its remainder section and wants to enter.` };
  }
  if (pc === spec.cs) {
    next.pc[i] = 0;
    if (algo === 'turn') {
      next.turn = j;
      return { next, waited: false, entered: false, note: `${P} leaves the critical section and sets turn = ${j}.` };
    }
    next.flag[i] = false;
    return { next, waited: false, entered: false, note: `${P} leaves the critical section and sets flag[${i}] = false.` };
  }
  if (pc === spec.wait) {
    const stuck = blocked(algo, s, i);
    const enters = !stuck && pc + 1 === spec.cs;
    let test: string;
    if (algo === 'peterson') test = `flag[${j}] && turn == ${j} is ${tf(stuck)} (flag[${j}] = ${tf(s.flag[j])}, turn = ${s.turn})`;
    else if (algo === 'turn') test = `turn != ${i} is ${tf(stuck)} (turn = ${s.turn})`;
    else test = `flag[${j}] is ${tf(stuck)}`;
    if (stuck) return { next, waited: true, entered: false, note: `${P} tests ${test}, so it busy-waits.` };
    advance();
    return { next, waited: false, entered: enters, note: `${P} tests ${test}, so it ${enters ? 'enters the critical section' : 'goes on'}.` };
  }
  // An assignment line.
  advance();
  const entered = next.pc[i] === spec.cs;
  const tail = entered ? ' It is now in the critical section.' : '';
  if (spec.lines[pc]!.startsWith('turn')) {
    next.turn = j;
    return { next, waited: false, entered, note: `${P} sets turn = ${j}, giving way to P${j}.${tail}` };
  }
  next.flag[i] = true;
  return { next, waited: false, entered, note: `${P} sets flag[${i}] = true.${tail}` };
}

const key = (s: MutexState) => `${s.pc[0]},${s.pc[1]},${+s.flag[0]},${+s.flag[1]},${s.turn}`;

const checked = new Map<MutexAlgo, MutexCheck>();

/** Search every interleaving from both starting values of turn (cached: the answer depends only on the algorithm). */
export function checkMutex(algo: MutexAlgo): MutexCheck {
  const hit = checked.get(algo);
  if (hit) return hit;
  const spec = MUTEX_ALGOS[algo];
  const seen = new Set<string>();
  const queue: MutexState[] = [0, 1].map((t) => ({ pc: [0, 0], flag: [false, false], turn: t as 0 | 1 }));
  let me = true;
  let dl = true;
  let pr = true;
  while (queue.length) {
    const s = queue.shift()!;
    const k = key(s);
    if (seen.has(k)) continue;
    seen.add(k);
    if (s.pc[0] === spec.cs && s.pc[1] === spec.cs) me = false;
    if (blocked(algo, s, 0) && blocked(algo, s, 1)) dl = false;
    for (const i of [0, 1] as const) if (blocked(algo, s, i) && s.pc[1 - i] === 0) pr = false;
    for (const i of [0, 1] as const) queue.push(stepOnce(algo, s, i).next);
  }
  const out: MutexCheck = {
    states: seen.size,
    mutualExclusion: me,
    deadlockFree: dl,
    progress: pr,
    lines: [
      me ? 'Mutual exclusion: holds. No order of steps puts both processes in the critical section.' : 'Mutual exclusion: broken. Some order of steps puts both processes in the critical section.',
      dl ? 'Deadlock: none. The two processes are never both stuck waiting.' : 'Deadlock: possible. Both processes can end up waiting for each other for ever.',
      pr ? 'Progress: holds. A process never waits while the other is not even trying.' : 'Progress: broken. A process can be made to wait while the other is in its remainder section.',
    ],
  };
  checked.set(algo, out);
  return out;
}

export function solvePeterson(input: PetersonInput): PetersonResult {
  const { algo, steps } = input;
  const spec = MUTEX_ALGOS[algo];
  let s: MutexState = { pc: [0, 0], flag: [false, false], turn: input.turn };
  const rows: PetersonRow[] = [];
  const entries: [number, number] = [0, 0];
  let waits = 0;
  let bothInside = 0;
  let deadlock = 0;
  let needlessWait = 0;
  for (const [k, who] of steps.entries()) {
    const line = mutexLine(algo, s.pc[who], who);
    const out = stepOnce(algo, s, who);
    s = out.next;
    let note = out.note;
    if (out.entered) entries[who]++;
    if (out.waited) {
      waits++;
      if (s.pc[1 - who] === 0) {
        note += ` P${1 - who} is not even trying, yet P${who} must wait: progress is violated.`;
        needlessWait ||= k + 1;
      }
    }
    if (s.pc[0] === spec.cs && s.pc[1] === spec.cs) {
      note += ' Both processes are in the critical section: mutual exclusion is broken!';
      bothInside ||= k + 1;
    }
    if (blocked(algo, s, 0) && blocked(algo, s, 1)) {
      if (!deadlock) note += ' Both processes now wait for each other for ever: deadlock.';
      deadlock ||= k + 1;
    }
    rows.push({ step: k + 1, who, line, state: s, waited: out.waited, note });
  }
  const times = (n: number) => `${n} time${n === 1 ? '' : 's'}`;
  const problems = [bothInside ? `mutual exclusion broken at step ${bothInside}` : '', deadlock ? `deadlock from step ${deadlock}` : '', needlessWait ? `a needless wait at step ${needlessWait}` : ''].filter(Boolean);
  const answer = `P0 entered the critical section ${times(entries[0])} and P1 ${times(entries[1])}, with ${waits} busy-wait step${waits === 1 ? '' : 's'}. ${problems.length ? `Problems: ${problems.join('; ')}.` : 'No problem in this run.'}`;
  return { input, rows, entries, waits, bothInside, deadlock, needlessWait, check: checkMutex(algo), answer };
}

/** "pc 3: while (flag[j] && turn == j) wait" with i and j filled in. */
export const mutexLine = (algo: MutexAlgo, line: number, i: 0 | 1) =>
  MUTEX_ALGOS[algo].lines[line]!.replace(/\[i\]/g, `[${i}]`).replace(/\[j\]/g, `[${1 - i}]`).replace(/== j/g, `== ${1 - i}`).replace(/!= i/g, `!= ${i}`).replace(/= j\b/g, `= ${1 - i}`);
