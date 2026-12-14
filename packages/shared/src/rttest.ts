/**
 * TCP round-trip time estimation and the retransmission timeout (Jacobson/Karels, RFC 6298):
 *   EstimatedRTT = (1 − α)·EstimatedRTT + α·SampleRTT
 *   DevRTT       = (1 − β)·DevRTT + β·|SampleRTT − EstimatedRTT|
 *   Timeout      = EstimatedRTT + K·DevRTT
 * RFC 6298 updates DevRTT first, with the old estimate; many textbooks update the estimate first
 * and use the new one. Without starting values the first sample sets EstimatedRTT = R and
 * DevRTT = R/2. An "x" is a timeout: by Karn's rule a retransmitted segment gives no sample, and
 * the timeout doubles (exponential backoff) until the next valid sample. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const RTT_LIMITS = { maxEntries: 30, maxSample: 100000 } as const;

export type RttOrder = 'rfc' | 'textbook';

export interface RttInput {
  /** Each entry: a SampleRTT in ms, or null for a timeout. */
  entries: (number | null)[];
  alpha: number;
  beta: number;
  k: number;
  order: RttOrder;
  /** Starting EstimatedRTT and DevRTT; null = set from the first sample. */
  start: { est: number; dev: number } | null;
}

export interface RttRow {
  index: number;
  sample: number | null;
  est: number | null;
  dev: number | null;
  timeout: number | null;
  note: string;
}

export interface RttResult {
  input: RttInput;
  rows: RttRow[];
  est: number | null;
  dev: number | null;
  timeout: number | null;
  samples: number;
  timeouts: number;
  answer: string;
}

const num = (t: string) => (t.trim() === '' ? NaN : Number(t.trim()));

export function parseRtt(samplesText: string, alphaText: string, betaText: string, kText: string, order: RttOrder, estText: string, devText: string): { values?: RttInput; error?: string } {
  const tokens = samplesText.split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) return { error: 'Type the SampleRTT values in ms, such as 106 120 140; use x for a timeout.' };
  if (tokens.length > RTT_LIMITS.maxEntries) return { error: `Use at most ${RTT_LIMITS.maxEntries} entries.` };
  const entries: (number | null)[] = [];
  for (const t of tokens) {
    if (/^x$/i.test(t)) {
      entries.push(null);
      continue;
    }
    const v = Number(t);
    if (!Number.isFinite(v) || v <= 0 || v > RTT_LIMITS.maxSample) return { error: `"${t}" is not a sample. Each SampleRTT is a number of ms above 0 and at most ${RTT_LIMITS.maxSample}, or x for a timeout.` };
    entries.push(v);
  }
  const alpha = num(alphaText);
  if (!(alpha > 0 && alpha <= 1)) return { error: 'α must be above 0 and at most 1 (TCP uses 0.125).' };
  const beta = num(betaText);
  if (!(beta > 0 && beta <= 1)) return { error: 'β must be above 0 and at most 1 (TCP uses 0.25).' };
  const k = num(kText);
  if (!(k >= 1 && k <= 10)) return { error: 'K must be from 1 to 10 (TCP uses 4).' };
  let start: RttInput['start'] = null;
  if (estText.trim() || devText.trim()) {
    const est = num(estText);
    const dev = num(devText);
    if (!(est > 0 && est <= RTT_LIMITS.maxSample) || !(dev >= 0 && dev <= RTT_LIMITS.maxSample))
      return { error: 'Give both starting values (EstimatedRTT above 0, DevRTT 0 or more, in ms), or leave both empty to start from the first sample.' };
    start = { est, dev };
  } else if (entries[0] === null) return { error: 'Without starting values the first entry must be a sample, not x.' };
  return { values: { entries, alpha, beta, k, order, start } };
}

export function solveRtt(input: RttInput): RttResult {
  const { entries, alpha, beta, k, order, start } = input;
  let est: number | null = start ? start.est : null;
  let dev: number | null = start ? start.dev : null;
  let timeout: number | null = est === null ? null : est + k * dev!;
  const rows: RttRow[] = [];
  let samples = 0;
  let timeouts = 0;
  for (const [i, s] of entries.entries()) {
    let note: string;
    if (s === null) {
      timeouts++;
      if (timeout === null) {
        note = 'Timeout before any sample: there is no timeout value to double yet.';
      } else {
        timeout *= 2;
        note = `Timeout: the segment is sent again and the timeout doubles to ${sig4(timeout)} ms. Its ACK gives no sample (Karn).`;
      }
    } else {
      samples++;
      if (est === null || dev === null) {
        est = s;
        dev = s / 2;
        note = `First sample: EstimatedRTT = ${sig4(s)}, DevRTT = ${sig4(s)}/2 = ${sig4(dev)}.`;
      } else if (order === 'rfc') {
        const old = est;
        dev = (1 - beta) * dev + beta * Math.abs(s - old);
        est = (1 - alpha) * old + alpha * s;
        note = `DevRTT = ${sig4(1 - beta)}·DevRTT + ${sig4(beta)}·|${sig4(s)} − ${sig4(old)}|, then EstimatedRTT = ${sig4(1 - alpha)}·${sig4(old)} + ${sig4(alpha)}·${sig4(s)}.`;
      } else {
        const old = est;
        est = (1 - alpha) * old + alpha * s;
        dev = (1 - beta) * dev + beta * Math.abs(s - est);
        note = `EstimatedRTT = ${sig4(1 - alpha)}·${sig4(old)} + ${sig4(alpha)}·${sig4(s)}, then DevRTT = ${sig4(1 - beta)}·DevRTT + ${sig4(beta)}·|${sig4(s)} − ${sig4(est)}|.`;
      }
      timeout = est + k * dev;
    }
    rows.push({ index: i + 1, sample: s, est, dev, timeout, note });
  }
  const answer =
    est === null || dev === null || timeout === null
      ? 'No sample yet, so there is no estimate.'
      : `After ${samples} sample${samples === 1 ? '' : 's'}${timeouts ? ` and ${timeouts} timeout${timeouts === 1 ? '' : 's'}` : ''}: EstimatedRTT = ${sig4(est)} ms, DevRTT = ${sig4(dev)} ms, timeout = ${sig4(timeout)} ms${rows[rows.length - 1]!.sample === null ? ' (backed off)' : ` (${sig4(est)} + ${sig4(k)} × ${sig4(dev)})`}.`;
  return { input, rows, est, dev, timeout, samples, timeouts, answer };
}
