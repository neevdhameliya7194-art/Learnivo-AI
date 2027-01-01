/**
 * Suzuki–Kasami mutual exclusion with a token. N processes, no shared memory.
 *   RN_i[j]  the highest request number of Pj that Pi has heard of
 *   token    LN[j] (the last request number of Pj that was served) and a queue Q
 * A process without the token raises its own number and sends REQUEST(j, n) to all others. The
 * holder passes the token on when it is idle and RN[j] = LN[j] + 1. On leaving the critical
 * section (CS) it sets LN[i] = RN[i], adds everyone with RN[j] = LN[j] + 1 to Q and sends the token
 * to the head of Q. Every message takes the same time here. Deterministic, no AI.
 */

export const SUZUKI_LIMITS = { minProcs: 2, maxProcs: 6, maxTime: 60, maxRequests: 10, maxDelay: 10, maxCs: 20 } as const;

export interface SuzukiRequest {
  /** Process number, from 1. */
  proc: number;
  at: number;
}

export interface SuzukiInput {
  n: number;
  delay: number;
  cs: number;
  requests: SuzukiRequest[];
}

export interface SuzukiRow {
  t: number;
  note: string;
  /** Process with the token, or 0 while the token travels. */
  holder: number;
  /** Process in the critical section, or 0. */
  inside: number;
  queue: number[];
  ln: number[];
  /** rn[i][j]: what process i + 1 knows about process j + 1. */
  rn: number[][];
}

export interface SuzukiVisit {
  proc: number;
  asked: number;
  enter: number;
  leave: number;
  /** Messages this visit needed: N, or 0 when the process already had the token. */
  messages: number;
}

export interface SuzukiMove {
  from: number;
  to: number;
  sent: number;
  arrives: number;
}

export interface SuzukiResult {
  input: SuzukiInput;
  rows: SuzukiRow[];
  visits: SuzukiVisit[];
  moves: SuzukiMove[];
  messages: number;
  end: number;
  answer: string;
}

const whole = (s: string, lo: number, hi: number) => (/^\d+$/.test(s.trim()) && Number(s) >= lo && Number(s) <= hi ? Number(s) : null);

export function parseSuzuki(nText: string, delayText: string, csText: string, reqText: string): { values?: SuzukiInput; error?: string } {
  const L = SUZUKI_LIMITS;
  const n = whole(nText, L.minProcs, L.maxProcs);
  if (n === null) return { error: `Use ${L.minProcs} to ${L.maxProcs} processes (a whole number).` };
  const delay = whole(delayText, 1, L.maxDelay);
  if (delay === null) return { error: `A message takes 1 to ${L.maxDelay} time units (a whole number).` };
  const cs = whole(csText, 1, L.maxCs);
  if (cs === null) return { error: `A visit to the critical section takes 1 to ${L.maxCs} time units (a whole number).` };
  const parts = reqText.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type who asks and when, such as P2@0, P3@1.' };
  if (parts.length > L.maxRequests) return { error: `Use at most ${L.maxRequests} requests.` };
  const requests: SuzukiRequest[] = [];
  for (const p of parts) {
    const m = /^P?(\d{1,2})\s*@\s*(\d{1,3})$/i.exec(p);
    if (!m) return { error: `"${p}" is not a request. Write the process and the time, such as P2@0.` };
    const proc = Number(m[1]);
    const at = Number(m[2]);
    if (proc < 1 || proc > n) return { error: `"${p}": there is no P${proc}. The processes are P1 to P${n}.` };
    if (at > L.maxTime) return { error: `"${p}": the time can be 0 to ${L.maxTime}.` };
    if (requests.some((r) => r.proc === proc && r.at === at)) return { error: `P${proc} asks twice at time ${at}. Give each request its own time.` };
    requests.push({ proc, at });
  }
  requests.sort((a, b) => a.at - b.at || a.proc - b.proc);
  return { values: { n, delay, cs, requests } };
}

type Event = { t: number; rank: number; seq: number } & ({ kind: 'request'; to: number; from: number; num: number } | { kind: 'token'; to: number } | { kind: 'exit'; who: number } | { kind: 'ask'; who: number });

export function solveSuzuki(input: SuzukiInput): SuzukiResult {
  const { n, delay, cs } = input;
  const name = (i: number) => `P${i + 1}`;
  const names = (xs: number[]) => xs.map(name).join(', ');
  const rn = Array.from({ length: n }, () => Array<number>(n).fill(0));
  const ln = Array<number>(n).fill(0);
  let queue: number[] = [];
  // P1 starts with the token.
  let holder = 0;
  let inside = -1;
  let messages = 0;
  const askedAt: (number | null)[] = Array(n).fill(null);
  const cost = Array<number>(n).fill(0);
  const later: number[] = Array(n).fill(0);
  const rows: SuzukiRow[] = [];
  const visits: SuzukiVisit[] = [];
  const moves: SuzukiMove[] = [];
  const events: Event[] = [];
  let seq = 0;
  // At one moment: messages arrive first, then a visit ends, then new requests are made.
  const add = (e: { t: number; rank: number } & Record<string, unknown>) => events.push({ ...e, seq: seq++ } as Event);
  const row = (t: number, note: string) => rows.push({ t, note, holder: holder + 1, inside: inside + 1, queue: queue.map((x) => x + 1), ln: ln.slice(), rn: rn.map((r) => r.slice()) });
  const enter = (i: number, t: number) => {
    inside = i;
    visits.push({ proc: i + 1, asked: askedAt[i]!, enter: t, leave: t + cs, messages: cost[i]! });
    messages += cost[i]!;
    add({ t: t + cs, rank: 1, kind: 'exit', who: i });
  };
  const pass = (from: number, to: number, t: number) => {
    holder = -1;
    moves.push({ from: from + 1, to: to + 1, sent: t, arrives: t + delay });
    add({ t: t + delay, rank: 0, kind: 'token', to });
  };
  const ask = (i: number, t: number, again: string) => {
    askedAt[i] = t;
    if (holder === i) {
      cost[i] = 0;
      enter(i, t);
      row(t, `${again}${name(i)} wants the CS and has the token already. It enters at once, without a message.`);
      return;
    }
    rn[i]![i]!++;
    cost[i] = n;
    const num = rn[i]![i]!;
    for (let j = 0; j < n; j++) if (j !== i) add({ t: t + delay, rank: 0, kind: 'request', to: j, from: i, num });
    row(t, `${again}${name(i)} wants the CS. It raises its own number to ${num} and sends REQUEST(${name(i)}, ${num}) to ${n === 2 ? 'the other process' : n === 3 ? 'both others' : `all ${n - 1} others`}.`);
  };
  for (const r of input.requests) add({ t: r.at, rank: 2, kind: 'ask', who: r.proc - 1 });

  while (events.length) {
    let k = 0;
    events.forEach((e, i) => {
      const b = events[k]!;
      if (e.t - b.t < 0 || (e.t === b.t && (e.rank < b.rank || (e.rank === b.rank && e.seq < b.seq)))) k = i;
    });
    const e = events.splice(k, 1)[0]!;
    if (e.kind === 'ask') {
      if (askedAt[e.who] !== null) {
        later[e.who]!++;
        row(e.t, `${name(e.who)} wants the CS once more, but its earlier request is not finished. It asks again after leaving.`);
      } else ask(e.who, e.t, '');
    } else if (e.kind === 'request') {
      const me = rn[e.to]!;
      me[e.from] = Math.max(me[e.from]!, e.num);
      // Only the arrival at the token's holder can change anything, so only that one gets a step.
      if (holder === e.to) {
        if (inside === e.to) row(e.t, `REQUEST(${name(e.from)}, ${e.num}) reaches ${name(e.to)}, which is in the CS. It notes the number and keeps the token for now.`);
        else {
          // Every message takes the same time, so a request can never arrive after it was served: RN = LN + 1 here.
          pass(e.to, e.from, e.t);
          row(e.t, `REQUEST(${name(e.from)}, ${e.num}) reaches ${name(e.to)}, which has the token and does not need it. RN = ${me[e.from]} = LN + 1, so the token goes to ${name(e.from)}.`);
        }
      }
    } else if (e.kind === 'token') {
      holder = e.to;
      enter(e.to, e.t);
      row(e.t, `The token reaches ${name(e.to)}, which enters the CS until time ${e.t + cs}.`);
    } else {
      const i = e.who;
      inside = -1;
      askedAt[i] = null;
      ln[i] = rn[i]![i]!;
      const fresh = Array.from({ length: n }, (_, j) => j).filter((j) => !queue.includes(j) && rn[i]![j] === ln[j]! + 1);
      queue = [...queue, ...fresh];
      const said = `${name(i)} leaves the CS and sets LN[${name(i)}] = ${ln[i]}. ${fresh.length ? `Waiting and not yet in the queue: ${names(fresh)}. ` : ''}`;
      if (queue.length) {
        const to = queue.shift()!;
        pass(i, to, e.t);
        row(e.t, `${said}The token goes to ${name(to)}, the head of the queue${queue.length ? `; ${names(queue)} stay${queue.length === 1 ? 's' : ''} in it` : ''}.`);
      } else row(e.t, `${said}Nobody is known to wait, so ${name(i)} keeps the token.`);
      if (later[i]! > 0) {
        later[i]!--;
        ask(i, e.t, 'Now the postponed request: ');
      }
    }
  }
  const end = Math.max(...visits.map((v) => v.leave));
  const count = visits.length;
  const answer = `Order: ${visits.map((v) => `P${v.proc}`).join(', ')}. ${count} ${count === 1 ? 'visit' : 'visits'} with ${messages} ${messages === 1 ? 'message' : 'messages'}, all finished at time ${end}.`;
  return { input, rows, visits, moves, messages, end, answer };
}
