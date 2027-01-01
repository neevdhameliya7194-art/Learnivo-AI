/**
 * Synchronising computer clocks: Cristian's algorithm (one time server), the four time stamps of
 * NTP, and the Berkeley algorithm (an average, with no true clock). Deterministic, no AI.
 */

export type ClockMode = 'cristian' | 'ntp' | 'berkeley';
export const CLOCK_MODES: { id: ClockMode; name: string }[] = [
  { id: 'cristian', name: 'Cristian' },
  { id: 'ntp', name: 'NTP' },
  { id: 'berkeley', name: 'Berkeley' },
];

export type ClockSyncInput =
  /** Milliseconds. Sent and received on the client's clock, server on the server's clock. */
  | { mode: 'cristian'; sent: number; server: number; received: number; minDelay: number }
  /** t1, t4 on the client's clock; t2, t3 on the server's. */
  | { mode: 'ntp'; t1: number; t2: number; t3: number; t4: number }
  /** Minutes. clocks[0] is the coordinator. */
  | { mode: 'berkeley'; clocks: { name: string; time: number }[]; limit: number };

export interface ClockSyncResult {
  input: ClockSyncInput;
  /** Cristian and NTP: what to add to the client's clock, and the largest possible error, ms. */
  offset: number | null;
  delay: number | null;
  error: number | null;
  /** Berkeley. */
  average: number | null;
  adjust: { name: string; time: number; difference: number; used: boolean; change: number }[];
  lines: string[];
  answer: string;
}

export const showClock = (x: number): string => (Math.abs(x) < 1e-9 ? '0' : String(Number(x.toPrecision(7)))).replace('-', '−');
const s = showClock;
const signed = (x: number) => (x > 1e-9 ? `+${s(x)}` : s(x));

/** Minutes after midnight as h:mm, or h:mm:ss when there are seconds. */
export function clockTime(minutes: number): string {
  const total = ((Math.round(minutes * 60) % 86400) + 86400) % 86400;
  const [h, m, sec] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  const two = (n: number) => String(n).padStart(2, '0');
  return `${h}:${two(m)}${sec ? `:${two(sec)}` : ''}`;
}

/** A length of time in minutes, as 5 min or 1 min 20 s. */
export function clockSpan(minutes: number): string {
  const total = Math.round(Math.abs(minutes) * 60);
  const [m, sec] = [Math.floor(total / 60), total % 60];
  return sec ? `${m ? `${m} min ` : ''}${sec} s` : `${m} min`;
}

const num = (t: string) => Number(t.trim().replace('−', '-') || NaN);
const okMs = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1e6;

export function parseClockSync(f: { mode: ClockMode; sent: string; server: string; received: string; minDelay: string; t1: string; t2: string; t3: string; t4: string; clocks: string; limit: string }): { values?: ClockSyncInput; error?: string } {
  if (f.mode === 'cristian') {
    const [sent, server, received] = [num(f.sent), num(f.server), num(f.received)];
    if (![sent, server, received].every(okMs)) return { error: 'Type the three times in milliseconds, from 0 to 1000000.' };
    if (received <= sent) return { error: 'The reply must arrive after the request was sent.' };
    const minDelay = f.minDelay.trim() ? num(f.minDelay) : 0;
    if (!(minDelay >= 0 && 2 * minDelay <= received - sent)) return { error: `The shortest one-way delay must be from 0 to half the round trip, ${s((received - sent) / 2)} ms.` };
    return { values: { mode: 'cristian', sent, server, received, minDelay } };
  }
  if (f.mode === 'ntp') {
    const [t1, t2, t3, t4] = [num(f.t1), num(f.t2), num(f.t3), num(f.t4)];
    if (![t1, t2, t3, t4].every(okMs)) return { error: 'Type the four time stamps in milliseconds, from 0 to 1000000.' };
    if (t3 < t2) return { error: 'The server cannot reply (T3) before the request arrives (T2).' };
    if (t4 <= t1) return { error: 'The reply must arrive (T4) after the request was sent (T1).' };
    if (t4 - t1 < t3 - t2) return { error: 'The server held the request for longer than the whole round trip. Check the time stamps.' };
    return { values: { mode: 'ntp', t1, t2, t3, t4 } };
  }
  const lines = f.clocks
    .split(/[\n,;]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2 || lines.length > 6) return { error: 'Type 2 to 6 clocks, one on each line, like A 3:00.' };
  const clocks: { name: string; time: number }[] = [];
  for (const line of lines) {
    const m = /^(\S{1,6})\s+(\d{1,2}):(\d{2})$/.exec(line);
    if (!m || Number(m[2]) > 23 || Number(m[3]) > 59) return { error: `“${line}” should be a name and a time, like A 3:00.` };
    if (clocks.some((c) => c.name === m[1])) return { error: `${m[1]} is listed twice.` };
    clocks.push({ name: m[1]!, time: Number(m[2]) * 60 + Number(m[3]) });
  }
  const limit = num(f.limit);
  if (!(limit >= 1 && limit <= 1440)) return { error: 'The largest difference to accept must be 1 to 1440 minutes.' };
  return { values: { mode: 'berkeley', clocks, limit } };
}

export function solveClockSync(input: ClockSyncInput): ClockSyncResult {
  const none = { input, offset: null, delay: null, error: null, average: null, adjust: [] };
  if (input.mode === 'cristian') {
    const { sent, server, received, minDelay } = input;
    const rtt = received - sent;
    const set = server + rtt / 2;
    const offset = set - received;
    const error = rtt / 2 - minDelay;
    return {
      ...none,
      offset,
      delay: rtt,
      error,
      lines: [
        `Round trip = ${s(received)} − ${s(sent)} = ${s(rtt)} ms, measured on the client’s own clock.`,
        `Suppose the reply took half of it, ${s(rtt / 2)} ms. Then the server’s clock shows ${s(server)} + ${s(rtt / 2)} = ${s(set)} ms when the reply arrives.`,
        `The client’s clock shows ${s(received)} ms at that moment, so it must change by ${s(set)} − ${s(received)} = ${signed(offset)} ms.`,
        `The reply really took between ${s(minDelay)} and ${s(rtt - minDelay)} ms, so the error is at most ${s(rtt / 2)} − ${s(minDelay)} = ${s(error)} ms either way.`,
      ],
      answer: `Set the client’s clock to ${s(set)} ms, a change of ${signed(offset)} ms, correct to within ±${s(error)} ms.`,
    };
  }
  if (input.mode === 'ntp') {
    const { t1, t2, t3, t4 } = input;
    const offset = (t2 - t1 + (t3 - t4)) / 2;
    const delay = t4 - t1 - (t3 - t2);
    return {
      ...none,
      offset,
      delay,
      error: delay / 2,
      lines: [
        `Going out: T2 − T1 = ${s(t2)} − ${s(t1)} = ${signed(t2 - t1)} ms, the offset plus the delay out.`,
        `Coming back: T3 − T4 = ${s(t3)} − ${s(t4)} = ${signed(t3 - t4)} ms, the offset minus the delay back.`,
        `Offset θ = half their sum = (${signed(t2 - t1)} ${t3 - t4 < 0 ? '−' : '+'} ${s(Math.abs(t3 - t4))}) ÷ 2 = ${signed(offset)} ms.`,
        `Delay δ = (T4 − T1) − (T3 − T2) = ${s(t4 - t1)} − ${s(t3 - t2)} = ${s(delay)} ms. The server’s own ${s(t3 - t2)} ms does not count.`,
        `The two delays may differ, so the true offset is somewhere from ${signed(offset - delay / 2)} to ${signed(offset + delay / 2)} ms.`,
      ],
      answer: `The server’s clock is ${Math.abs(offset) < 1e-9 ? 'level with' : `${s(Math.abs(offset))} ms ${offset > 0 ? 'ahead of' : 'behind'}`} the client’s, correct to within ±${s(delay / 2)} ms. The network delay is ${s(delay)} ms.`,
    };
  }
  const { clocks, limit } = input;
  const base = clocks[0]!;
  const diffs = clocks.map((c) => ({ ...c, difference: c.time - base.time, used: Math.abs(c.time - base.time) <= limit }));
  const used = diffs.filter((d) => d.used);
  const shift = used.reduce((t, d) => t + d.difference, 0) / used.length;
  const average = base.time + shift;
  const adjust = diffs.map((d) => ({ ...d, change: shift - d.difference }));
  const out = diffs.filter((d) => !d.used);
  const sum = used.map((d, i) => (i ? `${d.difference < 0 ? '− ' : '+ '}${Math.abs(d.difference)}` : s(d.difference))).join(' ');
  return {
    ...none,
    average,
    adjust,
    lines: [
      `${base.name} is the coordinator. It asks every clock how far it is from its own: ${diffs.map((d) => `${d.name} ${signed(d.difference)}`).join(', ')} minutes.`,
      ...(out.length ? [`${out.map((d) => d.name).join(' and ')} ${out.length === 1 ? 'is' : 'are'} more than ${s(limit)} minutes away, so the average leaves ${out.length === 1 ? 'it' : 'them'} out.`] : []),
      `Average difference = (${sum}) ÷ ${used.length} = ${signed(shift)} min, so the agreed time is ${clockTime(average)}.`,
      `Each clock is told its own change, not the time, so the delay of that message does no harm: ${adjust.map((d) => `${d.name} ${Math.abs(d.change) < 1 / 120 ? 'none' : `${d.change > 0 ? '+' : '−'}${clockSpan(d.change)}`}`).join(', ')}.`,
    ],
    answer: `The clocks agree on ${clockTime(average)}${out.length ? `, ignoring ${out.map((d) => d.name).join(' and ')}` : ''}.`,
  };
}
