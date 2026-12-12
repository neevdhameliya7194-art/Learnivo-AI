/**
 * Deadlock prevention with timestamps. Each transaction keeps the timestamp it first started with
 * (smaller = older). When Ti asks for a lock that a holder Tj has in a conflicting mode:
 *   wait-die   (non-preemptive): an older Ti waits; a younger Ti dies (is rolled back).
 *   wound-wait (preemptive):     an older Ti wounds Tj (Tj is rolled back); a younger Ti waits.
 * Steps are S1(A) (T1 asks for a shared lock on A), X2(B) (exclusive) and C1 (T1 commits and
 * releases everything). A waiting request is checked again, by the same rule, after every step,
 * so that every wait always points the way the scheme allows and no cycle of waits can form.
 * A rolled-back transaction's remaining steps are skipped. Deterministic, no AI.
 */

export type DeadPrevScheme = 'wait-die' | 'wound-wait';
export type DeadPrevStatus = 'active' | 'waiting' | 'aborted' | 'committed';

export const DEADPREV_LIMITS = { maxTxns: 6, maxSteps: 30 } as const;

export interface DeadPrevStep {
  txn: string;
  op: 'S' | 'X' | 'C';
  item: string;
  text: string;
}

export interface DeadPrevInput {
  scheme: DeadPrevScheme;
  /** Transactions oldest first: timestamp 1, 2, 3 … */
  order: string[];
  steps: DeadPrevStep[];
}

export interface DeadPrevRow {
  step: number;
  text: string;
  txn: string;
  note: string;
  /** Lock table after the step, such as "A: S(T1, T3); B: X(T2)". */
  locks: string;
  status: Record<string, DeadPrevStatus>;
  /** Waits after the step: waiter → the holders it waits for. */
  waits: { from: string; to: string[]; item: string }[];
}

export interface DeadPrevResult {
  input: DeadPrevInput;
  rows: DeadPrevRow[];
  committed: string[];
  aborted: string[];
  waiting: string[];
  /** Rolled back under the other scheme, for comparison. */
  otherAborted: string[];
  answer: string;
}

const SCHEMES: Record<DeadPrevScheme, string> = { 'wait-die': 'Wait-die', 'wound-wait': 'Wound-wait' };
const tname = (n: string) => `T${Number(n)}`;

export function parseDeadPrev(scheme: DeadPrevScheme, orderText: string, stepsText: string): { values?: DeadPrevInput; error?: string } {
  const tokens = stepsText
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the steps, such as S1(A) X2(A) C1 C2.' };
  if (tokens.length > DEADPREV_LIMITS.maxSteps) return { error: `Use at most ${DEADPREV_LIMITS.maxSteps} steps.` };
  const steps: DeadPrevStep[] = [];
  for (const tok of tokens) {
    const lock = /^([SXsx])(\d{1,2})\(([A-Za-z][A-Za-z0-9]{0,7})\)$/.exec(tok);
    const commit = /^[Cc](\d{1,2})$/.exec(tok);
    if (lock) steps.push({ txn: tname(lock[2]!), op: lock[1]!.toUpperCase() as 'S' | 'X', item: lock[3]!, text: `${lock[1]!.toUpperCase()}${Number(lock[2])}(${lock[3]})` });
    else if (commit) steps.push({ txn: tname(commit[1]!), op: 'C', item: '', text: `C${Number(commit[1])}` });
    else return { error: `"${tok}" is not a step. Write S1(A) for a shared lock, X1(A) for an exclusive lock, C1 for a commit.` };
  }
  const txns = [...new Set(steps.map((s) => s.txn))];
  if (txns.length > DEADPREV_LIMITS.maxTxns) return { error: `Use at most ${DEADPREV_LIMITS.maxTxns} transactions.` };
  const order: string[] = [];
  for (const tok of orderText.split(/[\s,;<]+/).map((s) => s.trim()).filter(Boolean)) {
    if (!/^[Tt]?\d{1,2}$/.test(tok)) return { error: `"${tok}" is not a transaction. List them oldest first, such as T1 T2 T3.` };
    const t = tname(tok.replace(/^[Tt]/, ''));
    if (order.includes(t)) return { error: `${t} is listed twice in the age order.` };
    if (!txns.includes(t)) return { error: `${t} is in the age order but has no steps.` };
    order.push(t);
  }
  for (const t of txns) if (!order.includes(t)) return { error: `Put ${t} in the age order too (oldest first).` };
  return { values: { scheme, order, steps } };
}

export function solveDeadPrev(input: DeadPrevInput): DeadPrevResult {
  const { scheme, order, steps } = input;
  const ts = (t: string) => order.indexOf(t) + 1;
  const status: Record<string, DeadPrevStatus> = Object.fromEntries(order.map((t) => [t, 'active' as DeadPrevStatus]));
  const locks = new Map<string, Map<string, 'S' | 'X'>>();
  const queue: { txn: string; mode: 'S' | 'X'; item: string }[] = [];
  const rows: DeadPrevRow[] = [];

  const holders = (item: string) => locks.get(item) ?? new Map<string, 'S' | 'X'>();
  const conflicts = (txn: string, mode: 'S' | 'X', item: string) =>
    [...holders(item)].filter(([t, m]) => t !== txn && (mode === 'X' || m === 'X')).map(([t]) => t);
  const grant = (txn: string, mode: 'S' | 'X', item: string) => {
    if (!locks.has(item)) locks.set(item, new Map());
    locks.get(item)!.set(txn, mode);
  };
  const release = (txn: string) => {
    for (const [item, m] of locks) {
      m.delete(txn);
      if (!m.size) locks.delete(item);
    }
    const i = queue.findIndex((q) => q.txn === txn);
    if (i >= 0) queue.splice(i, 1);
  };
  const abort = (txn: string, events: string[], why: string) => {
    release(txn);
    status[txn] = 'aborted';
    events.push(`${txn} is rolled back (${why}) and releases its locks.`);
  };
  const ts1 = (t: string) => `${t} (ts ${ts(t)})`;

  /** Apply the scheme to a conflicting request; true if the request is granted. */
  const decide = (txn: string, mode: 'S' | 'X', item: string, events: string[], again: boolean): boolean => {
    const c = conflicts(txn, mode, item);
    if (!c.length) {
      grant(txn, mode, item);
      return true;
    }
    if (scheme === 'wait-die') {
      const older = c.filter((h) => ts(h) < ts(txn));
      if (older.length) {
        abort(txn, events, `${again ? 'still waiting, ' : ''}it is younger than ${older.map(ts1).join(', ')}, which holds ${item}, so it dies`);
        return false;
      }
      if (!again) events.push(`${ts1(txn)} is older than ${c.map(ts1).join(', ')}, so it waits for ${item}.`);
      return false;
    }
    const younger = c.filter((h) => ts(h) > ts(txn));
    for (const y of younger) abort(y, events, `wounded by the older ${ts1(txn)}, which wants ${item}`);
    const left = conflicts(txn, mode, item);
    if (!left.length) {
      grant(txn, mode, item);
      return true;
    }
    if (!again) events.push(`${ts1(txn)} is younger than ${left.map(ts1).join(', ')}, so it waits for ${item}.`);
    return false;
  };

  /** Check every waiting request again until nothing changes. */
  const settle = (events: string[]) => {
    for (let changed = true; changed; ) {
      changed = false;
      for (const q of [...queue]) {
        if (status[q.txn] !== 'waiting') continue;
        const before = events.length;
        if (decide(q.txn, q.mode, q.item, events, true)) {
          queue.splice(queue.indexOf(q), 1);
          status[q.txn] = 'active';
          events.push(`${q.txn}'s waiting request ${q.mode}(${q.item}) is now granted.`);
          changed = true;
        } else if (events.length !== before) changed = true;
      }
    }
  };

  steps.forEach((s, i) => {
    const events: string[] = [];
    const st = status[s.txn]!;
    if (st === 'aborted') events.push(`${s.txn} was rolled back, so this step is skipped (it restarts later with its old timestamp).`);
    else if (st === 'committed') events.push(`${s.txn} has already committed, so this step is skipped.`);
    else if (st === 'waiting') events.push(`${s.txn} is still waiting, so it cannot do anything else yet.`);
    else if (s.op === 'C') {
      release(s.txn);
      status[s.txn] = 'committed';
      events.push(`${s.txn} commits and releases all its locks.`);
    } else {
      const held = holders(s.item).get(s.txn);
      if (held === 'X' || held === s.op) events.push(`${s.txn} already holds ${held === 'X' ? 'an exclusive' : 'a shared'} lock on ${s.item}.`);
      else if (decide(s.txn, s.op, s.item, events, false)) events.push(`${s.txn} gets ${s.op === 'S' ? 'a shared' : 'an exclusive'} lock on ${s.item}${held ? ' (upgraded from shared)' : ''}.`);
      else if (status[s.txn] !== 'aborted') {
        status[s.txn] = 'waiting';
        queue.push({ txn: s.txn, mode: s.op, item: s.item });
      }
    }
    settle(events);
    const table = [...locks]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([item, m]) => {
        const x = [...m].filter(([, v]) => v === 'X').map(([t]) => t);
        const sh = [...m].filter(([, v]) => v === 'S').map(([t]) => t);
        return `${item}: ${x.length ? `X(${x.join(', ')})` : `S(${sh.join(', ')})`}`;
      })
      .join('; ');
    rows.push({
      step: i + 1,
      text: s.text,
      txn: s.txn,
      note: events.join(' '),
      locks: table || 'no locks held',
      status: { ...status },
      waits: queue.map((q) => ({ from: q.txn, to: conflicts(q.txn, q.mode, q.item), item: q.item })),
    });
  });

  const by = (st: DeadPrevStatus) => order.filter((t) => status[t] === st);
  const committed = by('committed');
  const aborted = by('aborted');
  const waiting = by('waiting');
  const otherAborted: string[] = [];
  const list = (xs: string[]) => (xs.length === 1 ? xs[0]! : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  const running = by('active');
  const parts = [
    aborted.length ? `${list(aborted)} ${aborted.length === 1 ? 'is' : 'are'} rolled back` : 'no transaction is rolled back',
    committed.length ? `${list(committed)} commit${committed.length === 1 ? 's' : ''}` : '',
    waiting.length ? `${list(waiting)} ${waiting.length === 1 ? 'is' : 'are'} still waiting` : '',
    running.length ? `${list(running)} ${running.length === 1 ? 'has' : 'have'} not committed yet` : '',
  ].filter(Boolean);
  const answer = `${SCHEMES[scheme]}: ${parts.join('; ')}.`;
  return { input, rows, committed, aborted, waiting, otherAborted, answer };
}

/** Both schemes on the same steps: the result for the chosen one, with the other's roll-backs for comparison. */
export function compareDeadPrev(input: DeadPrevInput): DeadPrevResult {
  const r = solveDeadPrev(input);
  const other = solveDeadPrev({ ...input, scheme: input.scheme === 'wait-die' ? 'wound-wait' : 'wait-die' });
  return { ...r, otherAborted: other.aborted };
}
