/**
 * Ricart–Agrawala distributed mutual exclusion. N processes, no shared memory and no coordinator.
 * A process that wants the critical section (CS) sends REQUEST(ts, id) to the other N − 1 and
 * enters when all N − 1 have replied. A process that receives a request replies at once unless it
 * is in the CS or is itself requesting with higher priority (smaller timestamp, ties broken by the
 * smaller process number); then it defers the reply until it leaves the CS.
 * Here all requests are outstanding together, so the CS order is the (timestamp, id) order and
 * every request costs 2(N − 1) messages. Deterministic, no AI.
 */

export const RICART_LIMITS = { minProcs: 2, maxProcs: 8, maxTs: 99 } as const;

export interface RicartRequest {
  proc: number;
  ts: number;
}

export interface RicartInput {
  n: number;
  requests: RicartRequest[];
}

export interface RicartEntry {
  /** Position in the CS order, 1-based. */
  turn: number;
  proc: number;
  ts: number;
  /** Processes that reply as soon as the request arrives. */
  immediate: number[];
  /** Processes that defer their reply until they leave the CS (all ahead of this one). */
  deferredBy: number[];
  /** Processes this one owes a deferred reply to, sent when it leaves the CS. */
  repliesOnExit: number[];
  note: string;
}

export interface RicartResult {
  input: RicartInput;
  entries: RicartEntry[];
  /** Total REQUEST + REPLY messages: 2(N − 1) for each request. */
  messages: number;
  deferred: number;
  /** For comparison: Lamport's algorithm 3(N − 1) and a central coordinator 3 per entry. */
  lamport: number;
  central: number;
  answer: string;
}

const P = (i: number) => `P${i}`;
const list = (xs: number[]) => xs.map(P).join(', ');

export function parseRicart(nText: string, reqText: string): { values?: RicartInput; error?: string } {
  const n = Number(nText.trim());
  const { minProcs, maxProcs, maxTs } = RICART_LIMITS;
  if (!Number.isInteger(n) || n < minProcs || n > maxProcs) return { error: `The system has ${minProcs} to ${maxProcs} processes (a whole number).` };
  const parts = reqText
    .split(/[\s,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type at least one request, such as P1:3 P2:5.' };
  const requests: RicartRequest[] = [];
  for (const s of parts) {
    const m = /^P(\d{1,2}):(\d{1,3})$/.exec(s);
    if (!m) return { error: `"${s}" is not a request. Write the process and its timestamp, such as P2:5.` };
    const proc = Number(m[1]);
    const ts = Number(m[2]);
    if (proc < 1 || proc > n) return { error: `P${proc} is not one of the ${n} processes P1 to P${n}.` };
    if (ts < 1 || ts > maxTs) return { error: `Timestamps are whole numbers from 1 to ${maxTs}.` };
    if (requests.some((q) => q.proc === proc)) return { error: `P${proc} asks twice. A process has one request at a time.` };
    requests.push({ proc, ts });
  }
  return { values: { n, requests } };
}

/** True when request a has priority over request b. */
const before = (a: RicartRequest, b: RicartRequest) => a.ts < b.ts || (a.ts === b.ts && a.proc < b.proc);

export function solveRicart(input: RicartInput): RicartResult {
  const { n, requests } = input;
  const order = requests.slice().sort((a, b) => (before(a, b) ? -1 : 1));
  const entries: RicartEntry[] = order.map((q, k) => {
    const others = Array.from({ length: n }, (_, i) => i + 1).filter((p) => p !== q.proc);
    const deferredBy = others.filter((p) => order.slice(0, k).some((x) => x.proc === p));
    const immediate = others.filter((p) => !deferredBy.includes(p));
    const repliesOnExit = order.slice(k + 1).map((x) => x.proc);
    const tie = order.some((x) => x !== q && x.ts === q.ts);
    const how = deferredBy.length
      ? `${list(immediate) || 'nobody'} ${immediate.length === 1 ? 'replies' : 'reply'} at once; ${list(deferredBy)} ${deferredBy.length === 1 ? 'is' : 'are'} ahead and ${deferredBy.length === 1 ? 'defers its reply' : 'defer their replies'} until leaving the CS`
      : others.length === 1 ? 'the other process replies at once' : `all ${others.length} other processes reply at once`;
    const note =
      `${P(q.proc)} (timestamp ${q.ts}${tie ? `, tie broken by process number` : ''}): ${how}. ` +
      `With ${others.length} ${others.length === 1 ? 'reply' : 'replies'} it enters the CS, ${k === 0 ? 'first' : `turn ${k + 1}`}. ` +
      (repliesOnExit.length ? `On exit it sends its deferred replies to ${list(repliesOnExit)}.` : 'On exit it owes no replies.');
    return { turn: k + 1, proc: q.proc, ts: q.ts, immediate, deferredBy, repliesOnExit, note };
  });
  const k = requests.length;
  const messages = 2 * (n - 1) * k;
  const deferred = (k * (k - 1)) / 2;
  const answer =
    `CS order: ${entries.map((e) => `${P(e.proc)} (${e.ts})`).join(', ')}. ` +
    `${k} request${k === 1 ? '' : 's'} × 2(N − 1) = ${messages} messages; ${deferred} ${deferred === 1 ? 'reply was' : 'replies were'} deferred.`;
  return { input, entries, messages, deferred, lamport: 3 * (n - 1) * k, central: 3 * k, answer };
}
