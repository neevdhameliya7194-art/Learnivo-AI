/**
 * TCP congestion control, round by round: slow start, congestion avoidance, and the reaction
 * to a timeout or three duplicate ACKs in TCP Tahoe and TCP Reno. Deterministic, no AI.
 * The window is counted in segments (MSS), as in textbook questions.
 */

export const TCP_LIMITS = { maxRounds: 40, maxThreshold: 512, maxLosses: 8 } as const;

export type TcpVariant = 'tahoe' | 'reno';
export const TCP_INFO: Record<TcpVariant, { name: string; rule: string }> = {
  tahoe: { name: 'TCP Tahoe', rule: 'Any loss (timeout or 3 duplicate ACKs): threshold = half the window, window back to 1, slow start again.' },
  reno: { name: 'TCP Reno', rule: 'Timeout: as Tahoe. 3 duplicate ACKs: threshold = half the window, window = the new threshold (fast recovery), then congestion avoidance.' },
};

export type LossKind = 'timeout' | 'dup';
export interface TcpLoss {
  round: number;
  kind: LossKind;
}
export const lossName = (k: LossKind) => (k === 'timeout' ? 'Timeout' : '3 duplicate ACKs');

/** "8 timeout, 14 dup" → losses. Also "8:t", "14 3dup", "14 triple". Empty text means no loss. */
export function parseLosses(text: string): { losses?: TcpLoss[]; error?: string } {
  const parts = text.split(/[\n,;]+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > TCP_LIMITS.maxLosses) return { error: `Use at most ${TCP_LIMITS.maxLosses} losses.` };
  const losses: TcpLoss[] = [];
  for (const p of parts) {
    const m = /^(\d{1,3})\s*[:\s]\s*(.+)$/.exec(p);
    const word = m?.[2]!.toLowerCase().replace(/[\s-]+/g, '') ?? '';
    const kind: LossKind | null = /^(t|to|timeout|rto)$/.test(word) ? 'timeout' : /^(d|dup|3dup|dupack|dupacks|3dupack|3dupacks|3duplicateacks|duplicate|triple|tripledup|tripleduplicate|tripleduplicateack|tripleduplicateacks)$/.test(word) ? 'dup' : null;
    if (!m || !kind) return { error: `"${p.slice(0, 20)}" is not a loss. Write the round and then timeout or dup, like 8 timeout, 14 dup.` };
    const round = Number(m[1]);
    if (round < 1) return { error: 'Rounds are numbered from 1.' };
    if (losses.some((l) => l.round === round)) return { error: `Round ${round} is listed twice.` };
    losses.push({ round, kind });
  }
  return { losses: losses.sort((a, b) => a.round - b.round) };
}

export type TcpPhase = 'Slow start' | 'Congestion avoidance';
export interface TcpRound {
  round: number;
  /** Congestion window during this round, in segments. */
  cwnd: number;
  /** Threshold in force during this round. */
  ssthresh: number;
  phase: TcpPhase;
  /** A loss detected in this round. */
  event?: LossKind;
  /** Why the window has this size. */
  why: string;
}
export interface TcpResult {
  rounds: TcpRound[];
  /** Segments sent over all rounds (the sum of the windows). */
  total: number;
  maxCwnd: number;
  /** Threshold after the last round's events. */
  finalThreshold: number;
  notes: string[];
}

/**
 * The window starts at 1 segment. Below the threshold it doubles every round (but stops at the
 * threshold); from the threshold on it grows by 1 per round. A loss in a round sets the
 * threshold to half that round's window (rounded down, never below 2).
 */
export function tcpTrace(threshold: number, rounds: number, losses: TcpLoss[], variant: TcpVariant): TcpResult | { error: string } {
  if (!Number.isInteger(threshold) || threshold < 2 || threshold > TCP_LIMITS.maxThreshold) return { error: `The starting threshold must be a whole number of segments from 2 to ${TCP_LIMITS.maxThreshold}.` };
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > TCP_LIMITS.maxRounds) return { error: `The number of rounds must be a whole number from 1 to ${TCP_LIMITS.maxRounds}.` };
  const late = losses.find((l) => l.round > rounds);
  if (late) return { error: `The loss in round ${late.round} is after the last round (${rounds}).` };
  const at = new Map(losses.map((l) => [l.round, l.kind]));
  const out: TcpRound[] = [];
  let cwnd = 1;
  let ss = threshold;
  let why = 'A connection starts with a window of 1 segment.';
  for (let t = 1; t <= rounds; t++) {
    const phase: TcpPhase = cwnd < ss ? 'Slow start' : 'Congestion avoidance';
    const event = at.get(t);
    out.push({ round: t, cwnd, ssthresh: ss, phase, why, ...(event ? { event } : {}) });
    if (event) {
      const half = Math.max(Math.floor(cwnd / 2), 2);
      const halfText = `threshold = ${cwnd} ÷ 2 = ${cwnd / 2}${Math.floor(cwnd / 2) !== cwnd / 2 ? `, rounded down to ${Math.floor(cwnd / 2)}` : ''}${half !== Math.floor(cwnd / 2) ? ', but never below 2' : ''}`;
      if (event === 'dup' && variant === 'reno') {
        why = `3 duplicate ACKs in round ${t} with a window of ${cwnd}: ${halfText}. Reno continues from the new threshold (fast recovery).`;
        cwnd = half;
      } else {
        why = `${lossName(event)} in round ${t} with a window of ${cwnd}: ${halfText}. The window goes back to 1.`;
        cwnd = 1;
      }
      ss = half;
    } else if (cwnd < ss) {
      const next = Math.min(cwnd * 2, ss);
      why = next < cwnd * 2 ? `Slow start would double ${cwnd} to ${cwnd * 2}, but it stops at the threshold, ${ss}.` : `Slow start: below the threshold (${ss}), so the window doubles from ${cwnd}.`;
      cwnd = next;
    } else {
      why = `Congestion avoidance: at or above the threshold (${ss}), so the window grows by 1 from ${cwnd}.`;
      cwnd += 1;
    }
  }
  const notes: string[] = [];
  if (variant === 'reno' && losses.some((l) => l.kind === 'dup')) notes.push('Some books start Reno’s fast recovery at threshold + 3 and deflate afterwards. Exam questions usually use window = new threshold, as here.');
  if (!losses.length) notes.push('With no loss the window keeps growing by 1 per round. In real TCP the receiver’s advertised window also caps it.');
  return { rounds: out, total: out.reduce((a, r) => a + r.cwnd, 0), maxCwnd: Math.max(...out.map((r) => r.cwnd)), finalThreshold: ss, notes };
}
