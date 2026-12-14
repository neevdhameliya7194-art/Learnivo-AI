/**
 * The readers–writers problem as a step-by-step script. Each step is one process asking to come in
 * (R1+, W2+) or leaving (R1−, W2−). Many readers may read together; a writer needs the shared data
 * to itself. Three admission policies:
 *   readers first (the first readers–writers problem): a reader waits only while a writer is
 *     writing, so a steady stream of readers can starve writers;
 *   writers first (the second problem): once a writer is waiting, new readers wait too, so readers
 *     can starve;
 *   fair (arrival order): nobody overtakes an earlier waiting process; readers at the head of the
 *     queue go in together.
 * When someone leaves, waiting processes are let in by the same policy. This is the behaviour the
 * classic semaphore and monitor solutions aim for, not a line-by-line semaphore trace.
 * Deterministic, no AI.
 */

export type RwPolicy = 'readers' | 'writers' | 'fair';

export const RW_POLICIES: { id: RwPolicy; label: string }[] = [
  { id: 'readers', label: 'Readers first' },
  { id: 'writers', label: 'Writers first' },
  { id: 'fair', label: 'Fair (arrival order)' },
];

export const RW_LIMITS = { maxSteps: 40, maxId: 9 } as const;

export interface RwStep {
  who: string;
  /** true = asks to come in, false = leaves. */
  enter: boolean;
}

export interface RwInput {
  steps: RwStep[];
}

export interface RwRow {
  step: number;
  token: string;
  reading: string[];
  writing: string | null;
  waiting: string[];
  /** Processes let in at this step. */
  admitted: string[];
  note: string;
}

export interface RwRun {
  policy: RwPolicy;
  rows: RwRow[];
  /** Steps each process spent waiting, summed over its requests. */
  waited: Record<string, number>;
  /** Number of times a process got in. */
  entries: number;
  stillWaiting: string[];
  /** Readers inside at the same time, at most. */
  maxReaders: number;
}

export interface RwResult {
  input: RwInput;
  runs: Record<RwPolicy, RwRun>;
  processes: string[];
}

export function parseRw(text: string): { values?: RwInput; error?: string } {
  const tokens = text
    .replace(/−/g, '-')
    .split(/[\s,]+/)
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the steps, such as R1+ W1+ R1- W1-: + asks to come in, − leaves.' };
  if (tokens.length > RW_LIMITS.maxSteps) return { error: `Use at most ${RW_LIMITS.maxSteps} steps.` };
  const steps: RwStep[] = [];
  for (const t of tokens) {
    const m = /^([RW])([1-9])([+-])$/i.exec(t);
    if (!m) return { error: `"${t}" is not a step. Write a reader R1 to R9 or a writer W1 to W9 followed by + (asks to come in) or − (leaves).` };
    steps.push({ who: `${m[1]!.toUpperCase()}${m[2]}`, enter: m[3] === '+' });
  }
  if (!steps.some((s) => s.enter)) return { error: 'No process asks to come in: add a step with +, such as R1+.' };
  return { values: { steps } };
}

const label = (s: RwStep) => `${s.who}${s.enter ? '+' : '−'}`;

function simulate(steps: RwStep[], policy: RwPolicy): RwRun {
  const reading: string[] = [];
  let writing: string | null = null;
  const waiting: string[] = [];
  const since: Record<string, number> = {};
  const waited: Record<string, number> = {};
  let entries = 0;
  let maxReaders = 0;
  const rows: RwRow[] = [];
  const isReader = (p: string) => p[0] === 'R';
  const writerWaiting = () => waiting.some((p) => !isReader(p));
  const admit = (p: string, step: number, admitted: string[]) => {
    waiting.splice(waiting.indexOf(p), 1);
    waited[p] = (waited[p] ?? 0) + (step - since[p]!);
    if (isReader(p)) reading.push(p);
    else writing = p;
    entries++;
    admitted.push(p);
  };
  /** Let waiting processes in after someone leaves (or arrives to an empty room). */
  const release = (step: number, admitted: string[]) => {
    if (writing) return;
    if (policy === 'fair') {
      while (waiting.length && !writing) {
        const head = waiting[0]!;
        if (isReader(head)) admit(head, step, admitted);
        else if (!reading.length) admit(head, step, admitted);
        else break;
        if (!isReader(head)) break;
      }
      return;
    }
    const readersWaiting = waiting.filter(isReader);
    if (policy === 'readers') {
      if (readersWaiting.length) for (const p of readersWaiting) admit(p, step, admitted);
      else if (!reading.length && waiting.length) admit(waiting[0]!, step, admitted);
      return;
    }
    // Writers first.
    const w = waiting.find((p) => !isReader(p));
    if (w) {
      if (!reading.length) admit(w, step, admitted);
      return;
    }
    for (const p of readersWaiting) admit(p, step, admitted);
  };
  for (const [i, s] of steps.entries()) {
    const step = i + 1;
    const admitted: string[] = [];
    let note: string;
    const p = s.who;
    const inside = reading.includes(p) || writing === p;
    if (s.enter) {
      if (inside) note = `${p} is already ${isReader(p) ? 'reading' : 'writing'}, so nothing changes.`;
      else if (waiting.includes(p)) note = `${p} is already waiting, so nothing changes.`;
      else {
        waiting.push(p);
        since[p] = step;
        const blockers = writing ? `${writing} is writing` : '';
        let can: boolean;
        if (isReader(p)) {
          if (policy === 'readers') can = !writing;
          else if (policy === 'writers') can = !writing && !writerWaiting();
          else can = !writing && waiting.length === 1;
        } else can = !writing && !reading.length && (policy !== 'fair' || waiting.length === 1);
        if (can) {
          admit(p, step, admitted);
          note = `${p} ${isReader(p) ? `starts reading${reading.length > 1 ? ` with ${reading.filter((x) => x !== p).join(', ')}` : ''}` : 'starts writing alone'}.`;
        } else {
          const why = blockers
            ? blockers
            : isReader(p) && policy === 'writers' && writerWaiting()
              ? `writer ${waiting.find((x) => !isReader(x))} is waiting and writers go first`
              : !isReader(p) && reading.length
                ? `${reading.join(', ')} ${reading.length === 1 ? 'is' : 'are'} reading`
                : `${waiting.slice(0, -1).join(', ')} came first`;
          note = `${p} must wait: ${why}.`;
        }
      }
    } else if (!inside) {
      note = waiting.includes(p) ? `${p} is still waiting, so it cannot leave yet. Nothing changes.` : `${p} is not inside, so nothing changes.`;
    } else {
      if (writing === p) writing = null;
      else reading.splice(reading.indexOf(p), 1);
      release(step, admitted);
      note = `${p} leaves.${admitted.length ? ` ${admitted.join(', ')} ${admitted.length === 1 ? 'goes' : 'go'} in.` : ''}`;
    }
    maxReaders = Math.max(maxReaders, reading.length);
    rows.push({ step, token: label(s), reading: reading.slice(), writing, waiting: waiting.slice(), admitted, note });
  }
  const end = steps.length + 1;
  for (const p of waiting) waited[p] = (waited[p] ?? 0) + (end - since[p]!);
  return { policy, rows, waited, entries, stillWaiting: waiting.slice(), maxReaders };
}

export function solveRw(input: RwInput): RwResult {
  const processes = [...new Set(input.steps.map((s) => s.who))].sort((a, b) => (a[0] === b[0] ? Number(a.slice(1)) - Number(b.slice(1)) : a[0] === 'R' ? -1 : 1));
  const runs = Object.fromEntries(RW_POLICIES.map((p) => [p.id, simulate(input.steps, p.id)])) as Record<RwPolicy, RwRun>;
  return { input, runs, processes };
}

/** One-sentence summary of a policy's run. */
export function rwAnswer(run: RwRun): string {
  const total = Object.values(run.waited).reduce((a, x) => a + x, 0);
  const name = RW_POLICIES.find((p) => p.id === run.policy)!.label;
  return `${name}: ${run.entries} entr${run.entries === 1 ? 'y' : 'ies'}, ${total} step${total === 1 ? '' : 's'} of waiting in all; ${run.stillWaiting.length ? `still waiting at the end: ${run.stillWaiting.join(', ')}.` : 'nobody left waiting.'}`;
}
