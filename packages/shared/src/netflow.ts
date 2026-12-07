/**
 * Data link numericals: transmission and propagation delay, the efficiency of stop-and-wait,
 * Go-Back-N and Selective Repeat, sequence-number bits and the CSMA/CD minimum frame.
 * Deterministic, no AI. Model: error-free link, acknowledgements of negligible size, no
 * processing or queueing delay. The screen states this.
 */

export type Arq = 'saw' | 'gbn' | 'sr';
export const ARQ_INFO: Record<Arq, { name: string; rule: string }> = {
  saw: { name: 'Stop-and-wait', rule: 'Send one frame, then wait for its acknowledgement before sending the next.' },
  gbn: { name: 'Go-Back-N', rule: 'Keep up to N frames in flight. If one is lost, send it and every frame after it again. The receiver window is 1.' },
  sr: { name: 'Selective Repeat', rule: 'Keep up to N frames in flight. Only a lost frame is sent again. The receiver window equals the sender window.' },
};

const UNITS = {
  size: { bit: 1, bits: 1, b: 1, byte: 8, bytes: 8, kb: 1000, kbit: 1000, kbits: 1000, mb: 1e6, mbit: 1e6, mbits: 1e6 },
  rate: { bps: 1, 'b/s': 1, kbps: 1e3, 'kb/s': 1e3, mbps: 1e6, 'mb/s': 1e6, gbps: 1e9, 'gb/s': 1e9 },
  distance: { m: 1, km: 1000 },
  speed: { 'm/s': 1, 'km/s': 1000 },
} as const;
export type Quantity = keyof typeof UNITS;
const DEFAULT_UNIT: Record<Quantity, string> = { size: 'bits', rate: 'bps', distance: 'm', speed: 'm/s' };
const EXAMPLE: Record<Quantity, string> = { size: '1000 bits or 125 bytes', rate: '1 Mbps or 56 kbps', distance: '2000 km or 500 m', speed: '2e8 m/s or 2×10^8 m/s' };

/** "10 Mbps", "1000 bytes", "2×10^8 m/s", "3e5 km/s". A bare number is in the base unit. */
export function parseQuantity(text: string, kind: Quantity): { value?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-').replace(/,/g, '');
  const bad = { error: `Type a value such as ${EXAMPLE[kind]}.` };
  if (!t) return bad;
  const m = /^(\d+(?:\.\d+)?)(?:\s*(?:e|[x×*]\s*10\s*\^)\s*(-?\d+))?\s*([a-z/]*)$/i.exec(t);
  if (!m) return bad;
  const unit = (m[3] || DEFAULT_UNIT[kind]).toLowerCase();
  const table = UNITS[kind] as Record<string, number>;
  if (!(unit in table)) return { error: `"${m[3]}" is not a unit this field knows. ${bad.error}` };
  const value = Number(m[1]) * 10 ** Number(m[2] ?? 0) * table[unit]!;
  if (!Number.isFinite(value) || value <= 0) return { error: 'The value must be more than 0.' };
  if (value > 1e15) return { error: 'That is too large for this lab.' };
  return { value };
}

const sig = (v: number, n = 4) => String(Number(v.toPrecision(n)));

/** A time in the unit that reads best. */
export function fmtTime(seconds: number): string {
  if (seconds === 0) return '0 s';
  if (seconds >= 1) return `${sig(seconds)} s`;
  if (seconds >= 1e-3) return `${sig(seconds * 1e3)} ms`;
  if (seconds >= 1e-6) return `${sig(seconds * 1e6)} µs`;
  return `${sig(seconds * 1e9)} ns`;
}

export function fmtRate(bps: number): string {
  if (bps >= 1e9) return `${sig(bps / 1e9)} Gbps`;
  if (bps >= 1e6) return `${sig(bps / 1e6)} Mbps`;
  if (bps >= 1e3) return `${sig(bps / 1e3)} kbps`;
  return `${sig(bps)} bps`;
}

export interface LinkInput {
  /** Frame size in bits. */
  bits: number;
  /** Bit rate in bits per second. */
  rate: number;
  /** Link length in metres. */
  distance: number;
  /** Signal speed in metres per second. */
  speed: number;
}

export interface LinkResult {
  tt: number;
  tp: number;
  a: number;
  /** One frame and its acknowledgement: Tt + 2·Tp. */
  cycle: number;
  /** Smallest window that keeps the sender busy all the time: ⌈1 + 2a⌉. */
  fullWindow: number;
  /** CSMA/CD: the smallest frame, in bits, that is still being sent when a collision comes back. */
  minFrameBits: number;
  steps: string[];
}

export function analyseLink(x: LinkInput): LinkResult {
  const tt = x.bits / x.rate;
  const tp = x.distance / x.speed;
  const a = tp / tt;
  const cycle = tt + 2 * tp;
  const fullWindow = Math.ceil(1 + 2 * a - 1e-9);
  const minFrameBits = 2 * tp * x.rate;
  return {
    tt,
    tp,
    a,
    cycle,
    fullWindow,
    minFrameBits,
    steps: [
      `Transmission time Tt = frame size ÷ bit rate = ${sig(x.bits, 6)} bits ÷ ${fmtRate(x.rate)} = ${fmtTime(tt)}.`,
      `Propagation time Tp = distance ÷ speed = ${sig(x.distance, 6)} m ÷ ${sig(x.speed)} m/s = ${fmtTime(tp)}.`,
      `a = Tp ÷ Tt = ${sig(a)}.`,
      `One frame and its acknowledgement take Tt + 2·Tp = ${fmtTime(cycle)}.`,
    ],
  };
}

export interface ArqResult {
  protocol: Arq;
  window: number;
  efficiency: number;
  /** Useful bits per second. */
  throughput: number;
  /** Distinct sequence numbers needed, and the bits to hold them. */
  sequenceNumbers: number;
  sequenceBits: number;
  steps: string[];
}

export function checkWindow(window: number): string | null {
  if (!Number.isInteger(window) || window < 1 || window > 1024) return 'The window size must be a whole number from 1 to 1024.';
  return null;
}

export function analyseArq(link: LinkResult, rate: number, protocol: Arq, window: number): ArqResult {
  const n = protocol === 'saw' ? 1 : window;
  const raw = n / (1 + 2 * link.a);
  const efficiency = Math.min(1, raw);
  const sequenceNumbers = protocol === 'saw' ? 2 : protocol === 'gbn' ? n + 1 : 2 * n;
  const sequenceBits = Math.max(1, Math.ceil(Math.log2(sequenceNumbers) - 1e-9));
  const steps: string[] = [];
  if (protocol === 'saw') steps.push(`Efficiency = Tt ÷ (Tt + 2·Tp) = 1 ÷ (1 + 2a) = 1 ÷ ${sig(1 + 2 * link.a)} = ${sig(efficiency * 100)}%.`);
  else steps.push(`In one cycle of Tt + 2·Tp the sender can send N = ${n} frames. Efficiency = N ÷ (1 + 2a) = ${n} ÷ ${sig(1 + 2 * link.a)} = ${sig(raw * 100)}%${raw > 1 ? ', which is capped at 100%: the window is larger than the link needs' : ''}.`);
  steps.push(`Throughput = efficiency × bit rate = ${sig(efficiency * 100)}% × ${fmtRate(rate)} = ${fmtRate(efficiency * rate)}.`);
  steps.push(protocol === 'saw' ? 'Sequence numbers: 0 and 1 are enough, so 1 bit.' : protocol === 'gbn' ? `Sequence numbers: Go-Back-N needs at least N + 1 = ${sequenceNumbers}, so ⌈log₂ ${sequenceNumbers}⌉ = ${sequenceBits} bit${sequenceBits === 1 ? '' : 's'}.` : `Sequence numbers: Selective Repeat needs at least 2N = ${sequenceNumbers}, so ⌈log₂ ${sequenceNumbers}⌉ = ${sequenceBits} bit${sequenceBits === 1 ? '' : 's'}.`);
  return { protocol, window: n, efficiency, throughput: efficiency * rate, sequenceNumbers, sequenceBits, steps };
}
