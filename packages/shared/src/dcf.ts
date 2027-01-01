/**
 * Wi-Fi (802.11 DCF) backoff. Every station has a frame to send and draws a number from 0 to CW.
 * After the channel has been idle for DIFS, all counters go down by 1 per idle slot and stop while it is busy.
 * One station at 0: success. Two or more at 0: collision, and each of them uses CW ← min(2·CW + 1, 1023) for its next number.
 * The "random" numbers are typed, so a run can be repeated. Deterministic, no AI.
 */

export const DCF_LIMITS = { stations: 6, draws: 8, maxCw: 1023 } as const;
/** 802.11a/g times in microseconds; the ACK at 6 Mbit/s. */
export const DCF_TIMES = { slot: 9, sifs: 16, difs: 34, ack: 44 } as const;

export interface DcfStation {
  name: string;
  draws: number[];
}

export interface DcfInput {
  stations: DcfStation[];
  cwMin: number;
  /** Time on air of one data frame, µs. */
  data: number;
}

export interface DcfRound {
  /** Counters when the countdown starts; null = the station has nothing more to send. */
  before: (number | null)[];
  idle: number;
  senders: number[];
  /** Counters when the sending starts. */
  after: (number | null)[];
  start: number;
  end: number;
  ok: boolean;
  note: string;
}

export interface DcfResult {
  input: DcfInput;
  rounds: DcfRound[];
  delivered: number[];
  collisions: number;
  /** Frames whose last typed number ended in a collision. */
  unsent: string[];
  total: number;
  /** Share of the time that carries data which arrives. */
  useful: number;
  answer: string;
}

export function dcfWindow(cwMin: number, failures: number): number {
  return Math.min(DCF_LIMITS.maxCw, (cwMin + 1) * 2 ** failures - 1);
}

function joinNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function play(input: DcfInput): { result?: DcfResult; error?: string } {
  const { stations, cwMin, data } = input;
  const n = stations.length;
  const pos = stations.map(() => 0);
  const fails = stations.map(() => 0);
  const counter: (number | null)[] = stations.map(() => null);
  const delivered = stations.map(() => 0);
  const unsent: string[] = [];
  let bad: string | undefined;
  /** Takes the next typed number of station i, or null when there is none. */
  const draw = (i: number) => {
    const v = stations[i]!.draws[pos[i]!];
    if (v === undefined) return (counter[i] = null);
    const cw = dcfWindow(cwMin, fails[i]!);
    if (v > cw) bad ??= `${stations[i]!.name}: number ${pos[i]! + 1} is ${v}, but the window is 0 to ${cw} ${fails[i] ? `after ${fails[i]} collision${fails[i] === 1 ? '' : 's'}` : 'for a new frame'}.`;
    pos[i]!++;
    return (counter[i] = v);
  };
  for (let i = 0; i < n; i++) draw(i);
  const rounds: DcfRound[] = [];
  let time = 0;
  let collisions = 0;
  while (!bad && counter.some((v) => v !== null)) {
    const before = counter.slice();
    const idle = Math.min(...before.filter((v) => v !== null));
    const senders = before.flatMap((v, i) => (v === idle ? [i] : []));
    const after = before.map((v) => (v === null ? null : v - idle));
    const start = time;
    time += DCF_TIMES.difs + idle * DCF_TIMES.slot + data + DCF_TIMES.sifs + DCF_TIMES.ack;
    const ok = senders.length === 1;
    after.forEach((v, i) => (counter[i] = v));
    const who = joinNames(senders.map((i) => stations[i]!.name));
    const waiting = after.flatMap((v, i) => (v !== null && !senders.includes(i) ? [`${stations[i]!.name} at ${v}`] : []));
    const slots = idle === 0 ? 'at once' : `after ${idle} idle slot${idle === 1 ? '' : 's'}`;
    let note: string;
    if (ok) {
      const i = senders[0]!;
      delivered[i]!++;
      fails[i] = 0;
      const next = draw(i);
      note = `${who} reaches 0 ${slots} and sends alone: success.${waiting.length ? ` Frozen: ${joinNames(waiting)}.` : ''}${next === null ? ` ${who} has nothing more to send.` : ` For its next frame ${who} draws ${next} from 0 to ${cwMin}.`}`;
    } else {
      collisions++;
      const news = senders.map((i) => {
        fails[i]!++;
        const cw = dcfWindow(cwMin, fails[i]!);
        const next = draw(i);
        if (next === null) unsent.push(stations[i]!.name);
        return next === null ? `${stations[i]!.name} has no number left` : `${stations[i]!.name} draws ${next} from 0 to ${cw}`;
      });
      note = `${who} reach 0 together ${slots}: collision, nobody gets an ACK.${waiting.length ? ` Frozen: ${joinNames(waiting)}.` : ''} The window doubles: ${joinNames(news)}.`;
    }
    rounds.push({ before, idle, senders, after, start, end: time, ok, note });
  }
  if (bad) return { error: bad };
  const sent = delivered.reduce((a, b) => a + b, 0);
  const useful = (sent * data) / time;
  const answer = `${sent} frame${sent === 1 ? '' : 's'} delivered and ${collisions} collision${collisions === 1 ? '' : 's'} in ${time} µs. ${(useful * 100).toFixed(1)}% of the time carries data that arrives.${unsent.length ? ` Not delivered: the last frame of ${joinNames(unsent)}.` : ''}`;
  return { result: { input, rounds, delivered, collisions, unsent, total: time, useful, answer } };
}

export function parseDcf(stationText: string, cwText: string, dataText: string): { values?: DcfInput; error?: string } {
  const lines = stationText.split(/[\n;]/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type one station per line, such as A: 3 7.' };
  if (lines.length > DCF_LIMITS.stations) return { error: `Use at most ${DCF_LIMITS.stations} stations.` };
  const cwMin = Number(cwText.trim() || NaN);
  if (![1, 3, 7, 15, 31].includes(cwMin)) return { error: 'The first window CWmin must be 1, 3, 7, 15 or 31.' };
  const data = Number(dataText.trim() || NaN);
  if (!Number.isInteger(data) || data < 20 || data > 6000) return { error: 'The data frame lasts 20 to 6000 µs (a whole number).' };
  const stations: DcfStation[] = [];
  for (const l of lines) {
    const m = /^([A-Za-z][A-Za-z0-9]{0,3})\s*:\s*(.*)$/.exec(l);
    if (!m) return { error: `"${l}" is not a station. Write a short name, a colon and its numbers, such as A: 3 7.` };
    const name = m[1]!;
    if (stations.some((s) => s.name === name)) return { error: `Station ${name} is there twice.` };
    const parts = m[2]!.split(/[\s,]+/).filter(Boolean);
    if (!parts.length || parts.length > DCF_LIMITS.draws || parts.some((p) => !/^\d{1,4}$/.test(p))) return { error: `${name} needs 1 to ${DCF_LIMITS.draws} whole numbers, 0 or more.` };
    stations.push({ name, draws: parts.map(Number) });
  }
  const values = { stations, cwMin, data };
  const { error } = play(values);
  return error ? { error } : { values };
}

export function solveDcf(input: DcfInput): DcfResult {
  const { result, error } = play(input);
  if (!result) throw new Error(error);
  return result;
}
