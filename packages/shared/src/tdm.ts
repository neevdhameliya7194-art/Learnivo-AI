/**
 * Time-division multiplexing: several slow sources share one fast link by taking turns.
 *   Synchronous: every source owns a slot in every frame, so idle slots are wasted.
 *     frames/s = source rate ÷ bits per slot;  link rate = frames/s × (n × slot + framing bits)
 *   Statistical: only sources with data get a slot, but each slot must carry an address.
 * Deterministic, no AI.
 */

export const TDM_LIMITS = { maxSources: 8, maxRate: 1e6, maxSlot: 64, maxSync: 32, maxPattern: 12 } as const;

export interface TdmInput {
  /** Rate of each source, kbps. */
  rate: number;
  slot: number;
  sync: number;
  /** One row for each source: true where it has a unit of data ready. */
  active: boolean[][];
}

export interface StatSlot {
  source: number;
  /** Frame time in which the data arrived, from 0. */
  arrived: number;
  /** Extra frame times spent waiting. */
  waited: number;
}

export interface TdmResult {
  input: TdmInput;
  n: number;
  frames: number;
  framesPerSec: number;
  frameMs: number;
  frameBits: number;
  /** Link rate in kbps. */
  link: number;
  /** Duration of one bit on the link, µs. */
  bitUs: number;
  slotUs: number;
  overhead: number;
  usedSlots: number;
  totalSlots: number;
  efficiency: number;
  /** Statistical TDM: bits of address in every slot and slots in each frame. */
  addressBits: number;
  statSlots: number;
  statFrames: StatSlot[][];
  statLink: number;
  maxWait: number;
  maxQueue: number;
  answer: string;
}

export const TDM_EXAMPLES = [
  { label: 'Four modems', rate: '1', slot: '1', sync: '0', pattern: '110100\n011010\n000011\n101001' },
  { label: 'Characters + sync bit', rate: '2', slot: '8', sync: '1', pattern: '100110\n110000\n100101\n100010' },
  { label: 'Everyone busy', rate: '64', slot: '8', sync: '1', pattern: '1111\n1111\n1111\n1111' },
] as const;

export function fmtTdm(v: number): string {
  return String(Number(v.toPrecision(4)));
}

/** A rate in kbps, written in bps, kbps or Mbps. */
export function tdmRate(kbps: number): string {
  if (kbps < 1) return `${fmtTdm(kbps * 1000)} bps`;
  return kbps >= 1000 ? `${fmtTdm(kbps / 1000)} Mbps` : `${fmtTdm(kbps)} kbps`;
}

export function parseTdm(t: { rate: string; slot: string; sync: string; pattern: string }): { values?: TdmInput; error?: string } {
  const L = TDM_LIMITS;
  const rate = /^(\d+\.?\d*|\.\d+)$/.test(t.rate.trim()) ? Number(t.rate) : NaN;
  if (!(rate > 0 && rate <= L.maxRate)) return { error: 'The rate of each source is a number of kbps above 0, up to 1000000.' };
  const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const slot = whole(t.slot);
  if (!(slot >= 1 && slot <= L.maxSlot)) return { error: `A slot holds 1 to ${L.maxSlot} bits (a whole number).` };
  const sync = whole(t.sync);
  if (!(sync >= 0 && sync <= L.maxSync)) return { error: `The framing bits are a whole number from 0 to ${L.maxSync}.` };
  const lines = t.pattern.split('\n').map((s) => s.replace(/\s+/g, '')).filter(Boolean);
  if (lines.length < 2 || lines.length > L.maxSources) return { error: `Give 2 to ${L.maxSources} sources, one on each line.` };
  if (lines.some((s) => !/^[01]+$/.test(s))) return { error: 'Use only 1 (data ready) and 0 (nothing to send) in the pattern.' };
  if (lines.some((s) => s.length !== lines[0]!.length)) return { error: 'Every source needs the same number of 0s and 1s.' };
  if (lines[0]!.length > L.maxPattern) return { error: `Use at most ${L.maxPattern} frames.` };
  return { values: { rate, slot, sync, active: lines.map((s) => [...s].map((x) => x === '1')) } };
}

export function solveTdm(input: TdmInput): TdmResult {
  const { rate, slot, sync, active } = input;
  const n = active.length;
  const frames = active[0]!.length;
  const framesPerSec = (rate * 1000) / slot;
  const frameBits = n * slot + sync;
  const link = (framesPerSec * frameBits) / 1000;
  const usedSlots = active.reduce((s, row) => s + row.filter(Boolean).length, 0);
  const totalSlots = n * frames;
  // Statistical TDM: just enough slots in each frame for the average load.
  const addressBits = Math.ceil(Math.log2(n));
  const statSlots = Math.max(1, Math.ceil(usedSlots / frames));
  const queue: { source: number; arrived: number }[] = [];
  const statFrames: StatSlot[][] = [];
  let maxWait = 0;
  let maxQueue = 0;
  for (let f = 0; f < frames || queue.length; f++) {
    if (f < frames) for (let s = 0; s < n; s++) if (active[s]![f]) queue.push({ source: s, arrived: f });
    const sent = queue.splice(0, statSlots).map((x) => ({ ...x, waited: f - x.arrived }));
    for (const x of sent) maxWait = Math.max(maxWait, x.waited);
    maxQueue = Math.max(maxQueue, queue.length);
    statFrames.push(sent);
  }
  const statLink = (framesPerSec * (statSlots * (slot + addressBits) + sync)) / 1000;
  const wasted = totalSlots - usedSlots;
  const answer = `The link must run at ${tdmRate(link)}: ${fmtTdm(framesPerSec)} frames a second of ${frameBits} bits. ${wasted ? `${wasted} of the ${totalSlots} slots travel empty.` : 'No slot is wasted.'}`;
  return { input, n, frames, framesPerSec, frameMs: 1000 / framesPerSec, frameBits, link, bitUs: 1000 / link, slotUs: (1000 * slot) / link, overhead: (sync / frameBits) * 100, usedSlots, totalSlots, efficiency: ((usedSlots * slot) / (frames * frameBits)) * 100, addressBits, statSlots, statFrames, statLink, maxWait, maxQueue, answer };
}
