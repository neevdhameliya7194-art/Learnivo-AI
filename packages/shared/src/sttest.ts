/**
 * State transition testing (black-box). A deterministic finite state machine is given as lines
 * "From event To"; the first state named is the start. From it come the state table (every state
 * against every event, with "—" where no transition exists), the count of valid transitions
 * (0-switch items), of transition pairs (1-switch items: Σ over states of in-degree × out-degree)
 * and of invalid state–event pairs (negative tests). The student's own test sequences are run from
 * the start: each covers the transitions and pairs it passes through, and stops at the first event
 * that has no transition in the current state. A short suite covering every reachable transition
 * is built greedily: from the current state take the shortest path to the nearest uncovered
 * transition; when none is reachable, start a new test from the start state.
 * Deterministic, no AI.
 */

export const STTEST_LIMITS = { maxStates: 10, maxTransitions: 20, maxTests: 8, maxEvents: 20 } as const;

export interface StTransition {
  /** t1, t2, … in input order. */
  id: string;
  from: string;
  event: string;
  to: string;
}

export interface StTestInput {
  transitions: StTransition[];
  /** Each test: a list of events applied from the start state. */
  tests: string[][];
}

export interface StTestRun {
  events: string[];
  /** Transition ids taken, in order. */
  path: string[];
  /** States visited, starting with the start state. */
  states: string[];
  /** The 1-based step whose event had no transition, or null when the whole test ran. */
  stoppedAt: number | null;
  note: string;
}

export interface StTestResult {
  input: StTestInput;
  start: string;
  states: string[];
  events: string[];
  /** table[state][event] = the next state, or null. */
  table: (string | null)[][];
  invalidPairs: number;
  /** Every pair of consecutive transitions (1-switch), as "t1→t3". */
  pairs: string[];
  unreachable: string[];
  runs: StTestRun[];
  coveredTransitions: string[];
  coveredPairs: string[];
  /** A greedy suite of event sequences covering every reachable transition. */
  suite: string[][];
  answer: string;
}

export const STTEST_EXAMPLES = [
  {
    label: 'PIN entry (ATM)',
    machine: 'Idle card PIN\nPIN ok Menu\nPIN wrong Retry\nRetry ok Menu\nRetry wrong Blocked\nMenu eject Idle',
    tests: 'card ok eject\ncard wrong ok eject',
  },
  { label: 'Turnstile', machine: 'Locked coin Unlocked\nLocked push Locked\nUnlocked push Locked\nUnlocked coin Unlocked', tests: 'coin push' },
  {
    label: 'Order life cycle',
    machine: 'New pay Paid\nNew cancel Cancelled\nPaid ship Shipped\nPaid cancel Refunded\nShipped deliver Delivered',
    tests: 'pay ship deliver\ncancel pay',
  },
  {
    label: 'Media player',
    machine: 'Stopped play Playing\nPlaying pause Paused\nPaused play Playing\nPlaying stop Stopped\nPaused stop Stopped',
    tests: 'play pause play stop',
  },
] as const;

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const sig = (x: number) => String(Number(x.toPrecision(4)));
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function parseStTest(machineText: string, testsText: string): { values?: StTestInput; error?: string } {
  const lines = machineText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the transitions, one per line, as From event To (such as Idle card PIN).' };
  if (lines.length > STTEST_LIMITS.maxTransitions) return { error: `Use at most ${STTEST_LIMITS.maxTransitions} transitions.` };
  const transitions: StTransition[] = [];
  for (const [i, line] of lines.entries()) {
    const parts = line.split(/\s*-+>?\s*|[\s,]+/).filter(Boolean);
    if (parts.length !== 3) return { error: `Line ${i + 1}: "${line}" should be three words: From event To.` };
    for (const p of parts) if (!NAME.test(p)) return { error: `Line ${i + 1}: "${p}" is not a name. Use letters, digits and _, starting with a letter.` };
    const [from, event, to] = parts as [string, string, string];
    const twin = transitions.find((t) => t.from === from && t.event === event);
    if (twin) {
      if (twin.to === to) return { error: `Line ${i + 1}: "${from} ${event} ${to}" is listed twice.` };
      return { error: `Line ${i + 1}: ${from} already goes to ${twin.to} on ${event}. A state can have only one transition for each event.` };
    }
    transitions.push({ id: `t${transitions.length + 1}`, from, event, to });
  }
  const states = [...new Set(transitions.flatMap((t) => [t.from, t.to]))];
  if (states.length > STTEST_LIMITS.maxStates) return { error: `Use at most ${STTEST_LIMITS.maxStates} states.` };
  const events = new Set(transitions.map((t) => t.event));
  const testLines = testsText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (testLines.length > STTEST_LIMITS.maxTests) return { error: `Use at most ${STTEST_LIMITS.maxTests} tests.` };
  const tests: string[][] = [];
  for (const [i, line] of testLines.entries()) {
    const evs = line.split(/[\s,]+/).filter(Boolean);
    if (evs.length > STTEST_LIMITS.maxEvents) return { error: `Test ${i + 1}: use at most ${STTEST_LIMITS.maxEvents} events.` };
    for (const e of evs) if (!events.has(e)) return { error: `Test ${i + 1}: "${e}" is not an event of this machine. Its events are ${[...events].join(', ')}.` };
    tests.push(evs);
  }
  return { values: { transitions, tests } };
}

export function solveStTest(input: StTestInput): StTestResult {
  const { transitions, tests } = input;
  const start = transitions[0]!.from;
  const states = [...new Set(transitions.flatMap((t) => [t.from, t.to]))];
  const events = [...new Set(transitions.map((t) => t.event))];
  const next = (s: string, e: string) => transitions.find((t) => t.from === s && t.event === e) ?? null;
  const table = states.map((s) => events.map((e) => next(s, e)?.to ?? null));
  const invalidPairs = states.length * events.length - transitions.length;
  const pairs: string[] = [];
  for (const a of transitions) for (const b of transitions) if (a.to === b.from) pairs.push(`${a.id}→${b.id}`);
  const reach = new Set([start]);
  for (const todo = [start]; todo.length; ) {
    const s = todo.shift()!;
    for (const t of transitions) if (t.from === s && !reach.has(t.to)) (reach.add(t.to), todo.push(t.to));
  }
  const unreachable = states.filter((s) => !reach.has(s));

  const runs: StTestRun[] = tests.map((events, k) => {
    let cur = start;
    const path: string[] = [];
    const visited = [start];
    for (const [j, e] of events.entries()) {
      const t = next(cur, e);
      if (!t) {
        return { events, path, states: visited, stoppedAt: j + 1, note: `Test ${k + 1} stops at event ${j + 1}: ${cur} has no transition for ${e} (a negative test).` };
      }
      path.push(t.id);
      cur = t.to;
      visited.push(cur);
    }
    return { events, path, states: visited, stoppedAt: null, note: `Test ${k + 1} ends in ${cur} after ${plural(path.length, 'transition')}.` };
  });
  const coveredT = new Set(runs.flatMap((r) => r.path));
  const coveredP = new Set(runs.flatMap((r) => r.path.slice(1).map((id, j) => `${r.path[j]}→${id}`)));
  const coveredTransitions = transitions.map((t) => t.id).filter((id) => coveredT.has(id));
  const coveredPairs = pairs.filter((p) => coveredP.has(p));

  // Greedy suite: walk to the nearest uncovered transition, again and again.
  const done = new Set<string>();
  const suite: string[][] = [];
  for (;;) {
    let cur = start;
    const seq: string[] = [];
    for (;;) {
      const prev = new Map<string, StTransition | null>([[cur, null]]);
      let found: StTransition[] | null = null;
      for (const queue = [cur]; queue.length && !found; ) {
        const s = queue.shift()!;
        for (const t of transitions.filter((x) => x.from === s)) {
          if (!done.has(t.id)) {
            const way = [t];
            for (let back = prev.get(s); back; back = prev.get(back.from)) way.unshift(back);
            found = way;
            break;
          }
          if (!prev.has(t.to)) (prev.set(t.to, t), queue.push(t.to));
        }
      }
      if (!found) break;
      for (const t of found) (done.add(t.id), seq.push(t.event));
      cur = found.at(-1)!.to;
    }
    if (!seq.length) break;
    suite.push(seq);
  }

  const pct = (a: number, b: number) => (b ? `${sig((100 * a) / b)}%` : '—');
  const answer = [
    `${plural(states.length, 'state')}, ${plural(transitions.length, 'valid transition')} and ${plural(invalidPairs, 'invalid state–event pair')}.`,
    tests.length
      ? `Your ${plural(tests.length, 'test')} ${tests.length === 1 ? 'covers' : 'cover'} ${coveredTransitions.length} of ${transitions.length} transitions (${pct(coveredTransitions.length, transitions.length)}) and ${coveredPairs.length} of ${pairs.length} transition pairs (1-switch, ${pct(coveredPairs.length, pairs.length)}).`
      : 'Type some tests to measure their coverage.',
    `A suite of ${plural(suite.length, 'test')} covers every ${unreachable.length ? 'reachable ' : ''}transition.`,
    unreachable.length ? `Unreachable from ${start}: ${unreachable.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return { input, start, states, events, table, invalidPairs, pairs, unreachable, runs, coveredTransitions, coveredPairs, suite, answer };
}
