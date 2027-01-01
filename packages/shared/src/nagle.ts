/**
 * Nagle's algorithm and delayed acknowledgements: an application writes small pieces into a TCP
 * connection. With Nagle a piece smaller than a full segment waits while older data is still
 * unacknowledged. The receiver acknowledges every second segment at once and a single one only
 * after a timer. Both runs, with and without Nagle, are worked out event by event.
 * Deterministic, no AI.
 */

export interface NagleFields {
  /** "time:bytes" pairs, in ms. */
  writes: string;
  mss: string;
  rtt: string;
  /** Delayed-ACK timer in ms; 0 = every segment is acknowledged at once. */
  timer: string;
}

export interface NagleInput {
  writes: { t: number; bytes: number }[];
  mss: number;
  rtt: number;
  timer: number;
}

export interface NagleSegment {
  sent: number;
  arrives: number;
  bytes: number;
  why: string;
}

export interface NagleAck {
  sent: number;
  arrives: number;
  /** Bytes acknowledged so far. */
  upTo: number;
  why: string;
}

export interface NagleRun {
  nagle: boolean;
  segments: NagleSegment[];
  acks: NagleAck[];
  /** When the last byte reaches the receiver. */
  done: number;
  headers: number;
  /** Data ÷ (data + 40 bytes of headers for each segment). */
  efficiency: number;
  /** The longest time that a written byte waits in the sender. */
  longestWait: number;
}

export interface NagleResult {
  input: NagleInput;
  data: number;
  on: NagleRun;
  off: NagleRun;
  notes: string[];
  answer: string;
}

export const NAGLE_HEADER = 40;

const n4 = (v: number) => String(Number(v.toPrecision(4)));

export function parseNagle(f: NagleFields): { values?: NagleInput; error?: string } {
  const parts = f.writes.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type at least one write, such as 0:1 for 1 byte at 0 ms.' };
  if (parts.length > 12) return { error: 'Use at most 12 writes.' };
  const writes: NagleInput['writes'] = [];
  for (const p of parts) {
    const m = p.match(/^(\d+(?:\.\d+)?)\s*:\s*(\d+)$/);
    if (!m) return { error: `"${p.slice(0, 16)}" is not readable. Write time:bytes, such as 30:1.` };
    const w = { t: Number(m[1]), bytes: Number(m[2]) };
    if (w.t > 5000) return { error: 'The times can be 0 to 5000 ms.' };
    if (w.bytes < 1 || w.bytes > 6000) return { error: 'Each write can have 1 to 6000 bytes.' };
    if (writes.length && w.t < writes.at(-1)!.t) return { error: 'Put the writes in the order of their times.' };
    writes.push(w);
  }
  const num = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s) : NaN);
  const [mss, rtt, timer] = [num(f.mss), num(f.rtt), num(f.timer)];
  if (!(Number.isInteger(mss) && mss >= 100 && mss <= 9000)) return { error: 'The largest segment (MSS) must be a whole number from 100 to 9000 bytes.' };
  if (!(rtt >= 1 && rtt <= 1000)) return { error: 'The round-trip time must be 1 to 1000 ms.' };
  if (!(timer >= 0 && timer <= 500)) return { error: 'The delayed-ACK timer must be 0 to 500 ms.' };
  if (writes.reduce((a, w) => a + w.bytes, 0) > 14 * mss) return { error: 'That is more than 14 full segments. Write less data or use a larger MSS.' };
  return { values: { writes, mss, rtt, timer } };
}

function runNagle(input: NagleInput, nagle: boolean): NagleRun {
  const { writes, mss, rtt, timer } = input;
  const segments: NagleSegment[] = [];
  const acks: NagleAck[] = [];
  // At the same moment: writes, then segments, then ACKs, then the timer.
  type Ev = { t: number; order: 0 | 1 | 2 | 3; seq: number; go: () => void };
  const events: Ev[] = [];
  let seq = 0;
  const at = (t: number, order: Ev['order'], go: () => void) => events.push({ t, order, seq: seq++, go });
  let now = 0;
  let buffered = 0;
  let sentBytes = 0;
  let ackedBytes = 0;
  let received = 0;
  let waiting = 0;
  let timerId = 0;
  let longestWait = 0;
  // Bytes still in the sender with the time of their write.
  const queue: { t: number; bytes: number }[] = [];

  const sendAck = (why: string) => {
    waiting = 0;
    timerId++;
    const upTo = received;
    acks.push({ sent: now, arrives: now + rtt / 2, upTo, why });
    at(now + rtt / 2, 2, () => {
      ackedBytes = upTo;
      push(true);
    });
  };
  const send = (bytes: number, why: string) => {
    const seg = { sent: now, arrives: now + rtt / 2, bytes, why };
    segments.push(seg);
    buffered -= bytes;
    sentBytes += bytes;
    let left = bytes;
    while (left > 0) {
      const head = queue[0]!;
      longestWait = Math.max(longestWait, now - head.t);
      const take = Math.min(left, head.bytes);
      head.bytes -= take;
      left -= take;
      if (!head.bytes) queue.shift();
    }
    at(seg.arrives, 1, () => {
      received += bytes;
      waiting++;
      if (timer === 0) sendAck('sent at once');
      else if (waiting >= 2) sendAck('second segment: sent at once');
      else {
        const id = ++timerId;
        at(now + timer, 3, () => {
          if (id === timerId && waiting) sendAck(`timer of ${n4(timer)} ms ran out`);
        });
      }
    });
  };
  const push = (afterAck: boolean) => {
    while (buffered > 0) {
      if (buffered >= mss) send(mss, 'a full segment never waits');
      else if (!nagle) send(buffered, 'sent at once');
      else if (sentBytes === ackedBytes) send(buffered, afterAck ? 'everything was acknowledged' : 'nothing was on the way');
      else break;
    }
  };
  for (const w of writes) at(w.t, 0, () => {
    buffered += w.bytes;
    queue.push({ ...w });
    push(false);
  });
  while (events.length) {
    let k = 0;
    events.forEach((e, i) => {
      const b = events[k]!;
      if (e.t < b.t - 1e-9 || (Math.abs(e.t - b.t) <= 1e-9 && (e.order - b.order || e.seq - b.seq) < 0)) k = i;
    });
    const e = events.splice(k, 1)[0]!;
    now = e.t;
    e.go();
  }
  const data = writes.reduce((a, w) => a + w.bytes, 0);
  const headers = segments.length * NAGLE_HEADER;
  return { nagle, segments, acks, done: Math.max(...segments.map((s) => s.arrives)), headers, efficiency: data / (data + headers), longestWait };
}

export function solveNagle(input: NagleInput): NagleResult {
  const on = runNagle(input, true);
  const off = runNagle(input, false);
  const data = input.writes.reduce((a, w) => a + w.bytes, 0);
  const segs = (n: number) => `${n} segment${n === 1 ? '' : 's'}`;
  const notes = [
    `Data: ${data} byte${data === 1 ? '' : 's'}. Each segment adds ${NAGLE_HEADER} bytes of IP and TCP headers: ${on.headers} with Nagle, ${off.headers} without.`,
    `Of all bytes sent forward, ${n4(on.efficiency * 100)}% are data with Nagle and ${n4(off.efficiency * 100)}% without.`,
    on.longestWait > 0 ? `With Nagle the longest wait of a byte in the sender is ${n4(on.longestWait)} ms.` : 'Here Nagle never has to hold anything back.',
  ];
  const later = on.done - off.done;
  const timerActed = on.acks.some((a) => a.why.startsWith('timer') && on.segments.some((s) => s.why.startsWith('everything') && Math.abs(s.sent - a.arrives) < 1e-9));
  if (timerActed) notes.push('Nagle waits for an ACK while the receiver holds the ACK back and hopes for more data. Both wait for each other until the timer runs out.');
  else if (later <= 1e-9 && on.segments.length < off.segments.length) notes.push('Fewer segments and no later finish: here Nagle costs nothing.');
  const same = on.segments.length === off.segments.length && Math.abs(later) < 1e-9;
  return {
    input, data, on, off, notes,
    answer: same
      ? `Nagle changes nothing here: ${segs(on.segments.length)}, and the last byte arrives at ${n4(on.done)} ms.`
      : `With Nagle: ${segs(on.segments.length)}, last byte at ${n4(on.done)} ms. Without: ${segs(off.segments.length)}, last byte at ${n4(off.done)} ms.`,
  };
}
