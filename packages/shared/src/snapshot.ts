/**
 * Global snapshot of a distributed system (Chandy and Lamport). Processes send money to each
 * other over channels that keep the order. One process starts the snapshot; markers travel with the
 * money and tell everybody when to save. Deterministic, no AI.
 */

export const SNAP_LIMITS = { maxProcesses: 4, maxTransfers: 10, maxTime: 60 } as const;

export interface SnapTransfer {
  from: number;
  to: number;
  amount: number;
  sent: number;
  takes: number;
}

export interface SnapInput {
  names: string[];
  start: number[];
  transfers: SnapTransfer[];
  /** Process that starts the snapshot, and when. */
  first: number;
  at: number;
  /** How long a marker is on its way. */
  marker: number;
}

export interface SnapMessage {
  kind: 'money' | 'marker';
  from: number;
  to: number;
  amount: number;
  sent: number;
  arrives: number;
  /** It was held back so as not to overtake the message before it. */
  waited: boolean;
  /** For money: 'before' (sent and received before the cut), 'channel' (saved as on its way), 'after' (sent after the sender saved). */
  side: 'before' | 'channel' | 'after' | 'marker';
}

export interface SnapEvent {
  time: number;
  process: number;
  text: string;
  /** Balance of every process after this event. */
  balance: number[];
}

export interface SnapResult {
  input: SnapInput;
  messages: SnapMessage[];
  events: SnapEvent[];
  savedAt: number[];
  saved: number[];
  /** Money saved for each channel that had any. */
  channels: { from: number; to: number; amounts: number[] }[];
  inChannels: number;
  total: number;
  /** Everybody looks at the same moment, `at`, and forgets the money on its way. */
  naive: number;
  end: number;
  lines: string[];
  answer: string;
}

const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : NaN);

export function parseSnap(f: { start: string; transfers: string; first: string; at: string; marker: string }): { values?: SnapInput; error?: string } {
  const parts = f.start.trim().split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > SNAP_LIMITS.maxProcesses) return { error: `Give from 2 to ${SNAP_LIMITS.maxProcesses} processes, such as P 100, Q 50.` };
  const names: string[] = [];
  const start: number[] = [];
  for (const p of parts) {
    const m = /^([A-Za-z][A-Za-z0-9]{0,3})[\s:=]+(\d{1,6})$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 16)}" must be a short name and a whole amount, such as P 100.` };
    if (names.includes(m[1]!)) return { error: `Process ${m[1]} is there twice.` };
    names.push(m[1]!);
    start.push(Number(m[2]));
  }
  const rows = f.transfers.split('\n').map((x) => x.trim()).filter(Boolean);
  if (rows.length > SNAP_LIMITS.maxTransfers) return { error: `Use at most ${SNAP_LIMITS.maxTransfers} transfers.` };
  const transfers: SnapTransfer[] = [];
  for (const row of rows) {
    const m = /^([A-Za-z]\w*)\s*(?:->|→|>)\s*([A-Za-z]\w*)\s*:?\s*(\d+)\s+at\s+(\d+)\s+takes\s+(\d+)$/i.exec(row);
    if (!m) return { error: `"${row.slice(0, 24)}" is not a transfer. Write it like P > Q 20 at 1 takes 4.` };
    const [from, to] = [names.indexOf(m[1]!), names.indexOf(m[2]!)];
    if (from < 0 || to < 0) return { error: `There is no process ${from < 0 ? m[1] : m[2]}.` };
    if (from === to) return { error: `${m[1]} cannot send money to itself.` };
    const [amount, sent, takes] = [Number(m[3]), Number(m[4]), Number(m[5])];
    if (amount < 1 || amount > 999999) return { error: 'Every transfer must be from 1 to 999999.' };
    if (sent < 1 || sent > SNAP_LIMITS.maxTime || takes < 1 || takes > SNAP_LIMITS.maxTime) return { error: `Times must be from 1 to ${SNAP_LIMITS.maxTime}.` };
    transfers.push({ from, to, amount, sent, takes });
  }
  const first = names.indexOf(f.first.trim());
  if (first < 0) return { error: `The snapshot must be started by one of ${names.join(', ')}.` };
  const [at, marker] = [num(f.at.trim()), num(f.marker.trim())];
  if (!(at >= 1 && at <= SNAP_LIMITS.maxTime)) return { error: `The start of the snapshot must be a whole number from 1 to ${SNAP_LIMITS.maxTime}.` };
  if (!(marker >= 1 && marker <= SNAP_LIMITS.maxTime)) return { error: `The travel time of a marker must be a whole number from 1 to ${SNAP_LIMITS.maxTime}.` };
  const values = { names, start, transfers, first, at, marker };
  const low = simulate(values).poor;
  if (low) return { error: low };
  return { values };
}

function simulate(input: SnapInput) {
  const { names, start, transfers, first, at, marker } = input;
  const n = names.length;
  const balance = start.slice();
  const messages: SnapMessage[] = [];
  const events: SnapEvent[] = [];
  const savedAt = names.map(() => -1);
  const saved = names.map(() => 0);
  // For each channel (from · n + to): is it still being recorded, and what came in.
  const recording = new Set<number>();
  const kept = new Map<number, number[]>();
  const lastArrival = new Map<number, number>();
  let naive = 0;
  let poor: string | null = null;
  const log = (time: number, process: number, text: string) => events.push({ time, process, text, balance: balance.slice() });
  const put = (m: Omit<SnapMessage, 'arrives' | 'waited'>, takes: number) => {
    const ch = m.from * n + m.to;
    const free = m.sent + takes;
    // Channels keep the order: nothing arrives before the message that was sent earlier.
    const arrives = Math.max(free, lastArrival.get(ch) ?? 0);
    lastArrival.set(ch, arrives);
    messages.push({ ...m, arrives, waited: arrives > free });
  };
  const save = (p: number, time: number, came: number | null) => {
    savedAt[p] = time;
    saved[p] = balance[p]!;
    for (let q = 0; q < n; q++) if (q !== p && q !== came) recording.add(q * n + p);
    const others = names.filter((_, q) => q !== p).join(' and ');
    log(time, p, came === null ? `${names[p]} starts the snapshot: it saves its balance ${balance[p]} and sends a marker to ${others}.` : `The first marker reaches ${names[p]}, from ${names[came]}. ${names[p]} saves its balance ${balance[p]}, notes the channel from ${names[came]} as empty and sends a marker to ${others}.`);
    for (let q = 0; q < n; q++) if (q !== p) put({ kind: 'marker', from: p, to: q, amount: 0, sent: time, side: 'marker' }, marker);
  };
  const last = SNAP_LIMITS.maxTime * 12;
  for (let time = 1; time <= last; time++) {
    // At one moment: first everything that arrives (in the order sent), then sending, then the snapshot.
    for (let k = 0; k < messages.length; k++) {
      const m = messages[k]!;
      if (m.arrives !== time) continue;
      const ch = m.from * n + m.to;
      if (m.kind === 'money') {
        balance[m.to]! += m.amount;
        const keep = recording.has(ch);
        if (keep) {
          kept.set(ch, [...(kept.get(ch) ?? []), m.amount]);
          m.side = 'channel';
        }
        log(time, m.to, `${names[m.to]} receives ${m.amount} from ${names[m.from]}${keep ? ` and notes it as money on its way from ${names[m.from]}, because no marker has come from there yet` : ''}.`);
      } else if (savedAt[m.to]! < 0) save(m.to, time, m.from);
      else {
        recording.delete(ch);
        log(time, m.to, `${names[m.to]} gets the marker from ${names[m.from]} and stops watching that channel.`);
      }
    }
    for (const t of transfers) {
      if (t.sent !== time) continue;
      if (balance[t.from]! < t.amount) poor ??= `${names[t.from]} has only ${balance[t.from]} at time ${time} and cannot send ${t.amount}.`;
      balance[t.from]! -= t.amount;
      put({ kind: 'money', from: t.from, to: t.to, amount: t.amount, sent: time, side: savedAt[t.from]! < 0 ? 'before' : 'after' }, t.takes);
      log(time, t.from, `${names[t.from]} sends ${t.amount} to ${names[t.to]}.`);
    }
    if (time === at) {
      naive = balance.reduce((a, v) => a + v, 0);
      save(first, time, null);
    }
    if (time >= at && transfers.every((t) => t.sent <= time) && messages.every((m) => m.arrives <= time)) break;
  }
  return { messages, events, savedAt, saved, kept, naive, poor };
}

export function solveSnap(input: SnapInput): SnapResult {
  const { names, start, at } = input;
  const n = names.length;
  const { messages, events, savedAt, saved, kept, naive } = simulate(input);
  const total = start.reduce((a, v) => a + v, 0);
  const channels = [...kept.entries()].map(([ch, amounts]) => ({ from: Math.floor(ch / n), to: ch % n, amounts }));
  const inChannels = channels.reduce((a, c) => a + c.amounts.reduce((x, y) => x + y, 0), 0);
  const sum = saved.reduce((a, v) => a + v, 0);
  const lines = [
    `Saved balances: ${names.map((x, i) => `${x} ${saved[i]} (at time ${savedAt[i]})`).join(', ')}. Together ${sum}.`,
    channels.length ? `Money on its way: ${channels.map((c) => `${names[c.from]} → ${names[c.to]} ${c.amounts.join(' + ')}`).join(', ')}. Together ${inChannels}.` : 'No money was on its way: every channel is empty in the snapshot.',
    `${sum} + ${inChannels} = ${sum + inChannels}, just as much as at the start (${total}).`,
    `If everybody only read the balance at time ${at}, the sum would be ${naive}${naive === total ? ', because nothing is on its way at that moment.' : `: the ${total - naive} on its way would be missing.`}`,
  ];
  const answer = `The snapshot is consistent: ${sum} in the processes + ${inChannels} in the channels = ${total}.`;
  return { input, messages, events, savedAt, saved, channels, inChannels, total, naive, end: events.at(-1)!.time, lines, answer };
}
