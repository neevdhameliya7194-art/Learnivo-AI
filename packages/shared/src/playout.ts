/**
 * Playout delay for voice over IP (packet audio). The sender emits one packet every `interval` ms
 * during a talkspurt; the network delays each one by a different amount (jitter). The receiver
 * holds packets in a buffer and plays packet i at a scheduled time p_i; a packet that arrives
 * after p_i is too late and counts as lost.
 *
 *   Fixed delay q:  p_i = t_i + q.
 *   Adaptive (the textbook estimator, updated in sequence order with every packet):
 *     d̂_i = (1 − u)·d̂_{i−1} + u·(r_i − t_i)
 *     v̂_i = (1 − u)·v̂_{i−1} + u·|r_i − t_i − d̂_i|
 *   The first packet of a talkspurt is played at t_i + d̂_i + K·v̂_i and the rest of the talkspurt
 *   keeps the same spacing as at the sender. The first talkspurt has no history yet, so it uses q.
 *   The first packet starts the estimates: d̂ = its delay, v̂ = 0.
 * A "|" in the delay list is a silence of SILENCE_SLOTS packet times. Deterministic, no AI.
 */

export const PLAYOUT_LIMITS = { maxPackets: 60, maxInterval: 1000, maxDelay: 10000, maxK: 10, silenceSlots: 5 } as const;

export interface PlayoutInput {
  interval: number;
  /** Network delay of each packet in ms, talkspurt by talkspurt. */
  spurts: number[][];
  u: number;
  k: number;
  fixed: number;
}

export interface PlayoutRow {
  seq: number;
  spurt: number;
  /** True for the first packet of a talkspurt. */
  first: boolean;
  sent: number;
  delay: number;
  arrive: number;
  dHat: number;
  vHat: number;
  /** Adaptive playout time and whether the packet missed it. */
  play: number;
  late: boolean;
  /** Fixed-delay playout time and whether the packet missed it. */
  fixedPlay: number;
  fixedLate: boolean;
  note: string;
}

export interface PlayoutResult {
  input: PlayoutInput;
  rows: PlayoutRow[];
  /** Playout delay (play − sent) used for each talkspurt by the adaptive method. */
  spurtDelay: number[];
  lateFixed: number;
  lateAdaptive: number;
  meanFixed: number;
  meanAdaptive: number;
  answer: string;
}

export function playoutShow(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parsePlayout(intervalText: string, delaysText: string, uText: string, kText: string, fixedText: string): { values?: PlayoutInput; error?: string } {
  const L = PLAYOUT_LIMITS;
  const num = (s: string) => (s.trim() ? Number(s.trim()) : NaN);
  const interval = num(intervalText);
  if (!Number.isFinite(interval) || interval <= 0 || interval > L.maxInterval) return { error: `The packet interval must be more than 0 and at most ${L.maxInterval} ms.` };
  const tokens = delaysText
    .replace(/\|/g, ' | ')
    .split(/[\s,]+/)
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the network delay of each packet in ms, such as 40 45 60 | 55 70.' };
  const spurts: number[][] = [[]];
  let count = 0;
  for (const tok of tokens) {
    if (tok === '|') {
      if (!spurts[spurts.length - 1]!.length) return { error: 'Each "|" must sit between two packets: a talkspurt cannot be empty.' };
      spurts.push([]);
      continue;
    }
    const d = Number(tok);
    if (!Number.isFinite(d) || d < 0 || d > L.maxDelay) return { error: `"${tok}" is not a delay. Use numbers from 0 to ${L.maxDelay} ms, and "|" for a silence.` };
    spurts[spurts.length - 1]!.push(d);
    count++;
  }
  if (!spurts[spurts.length - 1]!.length) return { error: 'Each "|" must sit between two packets: a talkspurt cannot be empty.' };
  if (count < 2) return { error: 'Give at least two packets.' };
  if (count > L.maxPackets) return { error: `Use at most ${L.maxPackets} packets.` };
  const u = num(uText);
  if (!Number.isFinite(u) || u <= 0 || u > 1) return { error: 'The weight u must be more than 0 and at most 1 (0.01 to 0.2 is usual).' };
  const k = num(kText);
  if (!Number.isFinite(k) || k < 0 || k > L.maxK) return { error: `K must be from 0 to ${L.maxK} (4 is usual).` };
  const fixed = num(fixedText);
  if (!Number.isFinite(fixed) || fixed < 0 || fixed > L.maxDelay) return { error: `The fixed playout delay must be from 0 to ${L.maxDelay} ms.` };
  return { values: { interval, spurts, u, k, fixed } };
}

export function solvePlayout(input: PlayoutInput): PlayoutResult {
  const { interval, spurts, u, k, fixed } = input;
  const show = playoutShow;
  const rows: PlayoutRow[] = [];
  const spurtDelay: number[] = [];
  let dHat = 0;
  let vHat = 0;
  let sent = -interval;
  let seq = 0;
  spurts.forEach((sp, s) => {
    if (s > 0) sent += PLAYOUT_LIMITS.silenceSlots * interval;
    let base = 0;
    sp.forEach((delay, j) => {
      sent += interval;
      seq++;
      const arrive = sent + delay;
      if (seq === 1) {
        dHat = delay;
        vHat = 0;
      } else {
        dHat = (1 - u) * dHat + u * delay;
        vHat = (1 - u) * vHat + u * Math.abs(delay - dHat);
      }
      if (j === 0) {
        base = s === 0 ? fixed : dHat + k * vHat;
        spurtDelay.push(base);
      }
      const play = sent + base;
      const late = arrive > play + 1e-9;
      const fixedPlay = sent + fixed;
      const fixedLate = arrive > fixedPlay + 1e-9;
      const est = seq === 1 ? `starts the estimates: d̂ = ${show(dHat)}, v̂ = 0` : `d̂ = ${show(dHat)}, v̂ = ${show(vHat)}`;
      const plan = j === 0 ? (s === 0 ? ` No history yet, so talkspurt 1 is played with the fixed ${show(fixed)} ms.` : ` New talkspurt: playout delay d̂ + K·v̂ = ${show(base)} ms.`) : '';
      const verdict = late ? `late by ${show(arrive - play)} ms, so it is dropped` : `on time (${show(play - arrive)} ms in the buffer)`;
      const note = `Packet ${seq}: sent at ${show(sent)} ms, arrives at ${show(arrive)} ms (delay ${show(delay)}); ${est}.${plan} Played at ${show(play)} ms: ${verdict}.`;
      rows.push({ seq, spurt: s + 1, first: j === 0, sent, delay, arrive, dHat, vHat, play, late, fixedPlay, fixedLate, note });
    });
  });
  const n = rows.length;
  const lateFixed = rows.filter((r) => r.fixedLate).length;
  const lateAdaptive = rows.filter((r) => r.late).length;
  const meanFixed = fixed;
  const meanAdaptive = rows.reduce((a, r) => a + (r.play - r.sent), 0) / n;
  const pct = (m: number) => show((100 * m) / n);
  const answer = `Fixed ${show(fixed)} ms: ${lateFixed} of ${n} packets late (${pct(lateFixed)} %). Adaptive (u = ${show(u)}, K = ${show(k)}): ${lateAdaptive} late (${pct(lateAdaptive)} %), average playout delay ${show(meanAdaptive)} ms.`;
  return { input, rows, spurtDelay, lateFixed, lateAdaptive, meanFixed, meanAdaptive, answer };
}
