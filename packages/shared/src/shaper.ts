/**
 * Traffic shaping with a leaky bucket or a token bucket, one tick at a time.
 *  - Leaky bucket: a queue of at most B packets that lets out at most r per tick. In each tick the
 *    arriving packets enter if there is room (the rest overflow and are dropped), then up to r leave.
 *    The output never goes above r, whatever the input.
 *  - Token bucket: a bucket of at most B tokens that gains r tokens per tick and starts full. Packets
 *    wait in the host (no limit); in each tick the tokens are topped up, the arrivals join the queue,
 *    and up to min(waiting, tokens, M) packets leave, one token each, where M is the link speed. Saved
 *    tokens let a burst through; over any t ticks at most B + r·t packets leave.
 *  - Fluid burst formula: a full token bucket lets the host send at M for S = B / (M − r), sending M·S.
 * Deterministic, no AI.
 */

export const SHAPER_LIMITS = { maxTicks: 40, maxValue: 1000 } as const;

export type ShaperMode = 'leaky' | 'token';

export const SHAPER_MODES: { id: ShaperMode; name: string }[] = [
  { id: 'leaky', name: 'Leaky bucket' },
  { id: 'token', name: 'Token bucket' },
];

export interface ShaperInput {
  mode: ShaperMode;
  /** Packets arriving at the start of each tick. */
  arrivals: number[];
  /** Bucket size B: packets (leaky) or tokens (token). */
  capacity: number;
  /** Output rate r (leaky) or token rate r (token), per tick. */
  rate: number;
  /** Link speed M per tick (token bucket only). */
  peak: number;
}

export interface ShaperTick {
  tick: number;
  arrived: number;
  /** Packets that got into the bucket (leaky) or the host queue (token). */
  accepted: number;
  dropped: number;
  sent: number;
  /** Packets waiting after the tick. */
  queue: number;
  /** Tokens left after the tick (token bucket), or null. */
  tokens: number | null;
  note: string;
}

export interface ShaperResult {
  input: ShaperInput;
  ticks: ShaperTick[];
  totalIn: number;
  totalSent: number;
  totalDropped: number;
  waiting: number;
  maxSent: number;
  /** Fluid-model burst length B/(M − r) and amount M·S (token bucket only). */
  burst: { length: number; amount: number } | null;
  lines: string[];
  answer: string;
}

const sig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) ? 0 : v).toString().replace('-', '−');
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function whole(text: string, label: string, min: number): { value?: number; error?: string } {
  const t = text.trim();
  if (!t) return { error: `Enter the ${label}.` };
  const v = Number(t);
  if (!Number.isFinite(v) || !Number.isInteger(v)) return { error: `The ${label} must be a whole number.` };
  if (v < min) return { error: `The ${label} must be at least ${min}.` };
  if (v > SHAPER_LIMITS.maxValue) return { error: `Keep the ${label} at ${SHAPER_LIMITS.maxValue} or less.` };
  return { value: v };
}

export function parseShaper(mode: ShaperMode, arrivalsText: string, capacityText: string, rateText: string, peakText: string): { values?: ShaperInput; error?: string } {
  const parts = arrivalsText.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the packets arriving in each tick, separated by spaces, such as 8 0 0 5 0.' };
  if (parts.length > SHAPER_LIMITS.maxTicks) return { error: `Use at most ${SHAPER_LIMITS.maxTicks} ticks.` };
  const arrivals: number[] = [];
  for (const [i, p] of parts.entries()) {
    const v = Number(p);
    if (!Number.isInteger(v) || v < 0) return { error: `Tick ${i} ("${p}"): arrivals must be whole numbers of 0 or more.` };
    if (v > SHAPER_LIMITS.maxValue) return { error: `Tick ${i}: keep arrivals at ${SHAPER_LIMITS.maxValue} or less.` };
    arrivals.push(v);
  }
  const cap = whole(capacityText, 'bucket size B', 1);
  if (cap.error) return { error: cap.error };
  const rate = whole(rateText, mode === 'leaky' ? 'output rate r' : 'token rate r', 1);
  if (rate.error) return { error: rate.error };
  let peak = rate.value!;
  if (mode === 'token') {
    const p = whole(peakText, 'link speed M', 1);
    if (p.error) return { error: p.error };
    if (p.value! <= rate.value!) return { error: `The link speed M (${p.value}) must be faster than the token rate r (${rate.value}), or there is never a burst.` };
    peak = p.value!;
  }
  return { values: { mode, arrivals, capacity: cap.value!, rate: rate.value!, peak } };
}

export function solveShaper(input: ShaperInput): ShaperResult {
  const { mode, arrivals, capacity: B, rate: r, peak: M } = input;
  const ticks: ShaperTick[] = [];
  let queue = 0;
  let tokens = B;
  arrivals.forEach((a, tick) => {
    if (mode === 'leaky') {
      const room = B - queue;
      const accepted = Math.min(a, room);
      const dropped = a - accepted;
      queue += accepted;
      const sent = Math.min(queue, r);
      queue -= sent;
      let note: string;
      if (a === 0 && sent === 0) note = `Tick ${tick}: nothing arrives and the bucket is empty, so nothing is sent.`;
      else {
        const inPart = a === 0 ? 'nothing arrives' : dropped > 0 ? `${plural(a, 'arrives', 'arrive')}, ${accepted} fit in the bucket and ${dropped} ${dropped === 1 ? 'overflows and is' : 'overflow and are'} dropped` : `${plural(a, 'arrives and fits', 'arrive and all fit')} in the bucket`;
        note = `Tick ${tick}: ${inPart}; ${plural(sent, 'leaks', 'leak')} out, ${queue} left in the bucket.`;
      }
      ticks.push({ tick, arrived: a, accepted, dropped, sent, queue, tokens: null, note });
    } else {
      tokens = Math.min(B, tokens + r);
      queue += a;
      const waitingNow = queue;
      const tokensNow = tokens;
      const sent = Math.min(queue, tokens, M);
      queue -= sent;
      tokens -= sent;
      // Which of waiting packets, tokens and link speed limits this tick (tokens are at least r here).
      const limit = waitingNow === 0 ? 'nothing is waiting' : sent === waitingNow ? 'every waiting packet can go' : sent === tokensNow ? 'tokens run out' : `the link takes at most ${M}`;
      const head = a === 0 ? 'nothing arrives' : plural(a, 'arrives', 'arrive');
      const note = `Tick ${tick}: ${head}; ${plural(tokensNow, 'token', 'tokens')} and ${waitingNow} waiting, and ${limit}, so ${sent} sent; ${plural(tokens, 'token', 'tokens')} and ${queue} waiting left.`;
      ticks.push({ tick, arrived: a, accepted: a, dropped: 0, sent, queue, tokens, note });
    }
  });
  const totalIn = arrivals.reduce((s, x) => s + x, 0);
  const totalSent = ticks.reduce((s, x) => s + x.sent, 0);
  const totalDropped = ticks.reduce((s, x) => s + x.dropped, 0);
  const maxSent = Math.max(0, ...ticks.map((x) => x.sent));
  const n = arrivals.length;
  const burst = mode === 'token' ? { length: B / (M - r), amount: (M * B) / (M - r) } : null;
  const lines: string[] = [];
  if (mode === 'leaky') {
    lines.push(`Leaky bucket: holds at most B = ${B} packets and lets out at most r = ${r} per tick, so the output is smooth whatever the input.`);
    lines.push(`In: ${totalIn} packets over ${plural(n, 'tick', 'ticks')}. Sent: ${totalSent}. Dropped (bucket full): ${totalDropped}. Still in the bucket: ${queue}.`);
    lines.push(`Largest output in one tick: ${maxSent}, never more than r = ${r}.`);
  } else {
    lines.push(`Token bucket: up to B = ${B} tokens, r = ${plural(r, 'new token', 'new tokens')} per tick, the link sends at most M = ${M} per tick; one token per packet, and the bucket starts full.`);
    lines.push(`In: ${totalIn} packets over ${plural(n, 'tick', 'ticks')}. Sent: ${totalSent}. Still waiting: ${queue}. Nothing is dropped: packets wait for tokens.`);
    lines.push(maxSent > r ? `Largest output in one tick: ${maxSent}, more than r = ${r}, because saved tokens let a burst through.` : `Largest output in one tick: ${maxSent}; no burst above r = ${r} happened with this input.`);
    lines.push(`Burst formula (fluid model): a full bucket lets the host send at M for S = B / (M − r) = ${B} / (${M} − ${r}) = ${sig(burst!.length)} ticks, sending M·S = ${sig(burst!.amount)} packets.`);
    lines.push(`Over any t ticks at most B + r·t packets leave, so the long-run rate is r = ${r} per tick.`);
  }
  const answer =
    mode === 'leaky'
      ? `Leaky bucket: at most ${r} out per tick; ${totalSent} of ${totalIn} sent, ${totalDropped ? `${totalDropped} dropped when the bucket was full` : 'none dropped'}, ${queue} still in the bucket.`
      : `Token bucket: up to ${maxSent} sent in one tick; ${totalSent} of ${totalIn} sent, ${queue} still waiting; a full bucket allows a burst of S = B/(M − r) = ${sig(burst!.length)} ticks.`;
  return { input, ticks, totalIn, totalSent, totalDropped, waiting: queue, maxSent, burst, lines, answer };
}

/** Fluid-model burst length S = B/(M − r) for a full token bucket. */
export function tokenBurstLength(capacity: number, rate: number, peak: number): number {
  return capacity / (peak - rate);
}
