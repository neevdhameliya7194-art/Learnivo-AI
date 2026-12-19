/**
 * TCP on fast, long links: the bandwidth-delay product, the 16-bit window limit and the window
 * scale option (RFC 7323), and how fast the 32-bit byte sequence numbers wrap around compared
 * with the maximum segment lifetime (MSL), which is why fast links need timestamps (PAWS).
 * Decimal units: 1 Mbps = 10⁶ bit/s, 1 kB = 1000 bytes. Deterministic, no AI.
 */

export const TCPWIN_LIMITS = { maxShift: 14, maxWindow: 65535 } as const;

export interface TcpWinInput {
  /** Link rate in Mbps. */
  mbps: number;
  /** Round-trip time in ms. */
  rttMs: number;
  /** Maximum segment lifetime in s. */
  mslS: number;
}

export interface TcpWinResult {
  input: TcpWinInput;
  bytesPerSec: number;
  /** Bandwidth-delay product in bytes. */
  bdp: number;
  /** Throughput with the plain 65,535-byte window, in Mbps (never above the link rate). */
  plainMbps: number;
  plainUse: number;
  /** Smallest shift whose window covers the BDP, or null when even 14 is not enough. */
  shift: number | null;
  scaledWindow: number;
  scaledMbps: number;
  /** Seconds for 2³² bytes to be sent. */
  wrapS: number;
  wrapBeforeMsl: boolean;
  /** Fewest sequence-number bits that do not wrap within one MSL. */
  bitsNeeded: number;
  lines: string[];
  answer: string;
}

export function fmtTcpWin(v: number): string {
  if (!Number.isFinite(v)) return '∞';
  if (v !== 0 && (Math.abs(v) >= 1e6 || Math.abs(v) < 1e-4)) {
    const e = Math.floor(Math.log10(Math.abs(v)));
    const m = Number((v / 10 ** e).toPrecision(4));
    return `${m}×10^${String(e).replace('-', '−')}`;
  }
  const s = String(Number(v.toPrecision(4)));
  return s === '-0' ? '0' : s.replace('-', '−');
}

/** Bytes in decimal units. */
export function showTcpBytes(b: number): string {
  if (b < 1e4) return `${fmtTcpWin(b)} bytes`;
  if (b < 1e7) return `${fmtTcpWin(b / 1e3)} kB`;
  if (b < 1e10) return `${fmtTcpWin(b / 1e6)} MB`;
  return `${fmtTcpWin(b / 1e9)} GB`;
}

/** Seconds as s, min or h. */
export function showTcpTime(s: number): string {
  if (s < 1) return `${fmtTcpWin(s * 1000)} ms`;
  if (s < 120) return `${fmtTcpWin(s)} s`;
  if (s < 7200) return `${fmtTcpWin(s / 60)} min`;
  return `${fmtTcpWin(s / 3600)} h`;
}

function num(text: string, name: string, lo: number, hi: number, unit: string): { v?: number; error?: string } {
  const t = text.trim().replace(/,/g, '');
  const v = /^\d+(\.\d+)?$|^\.\d+$/.test(t) ? Number(t) : NaN;
  if (!Number.isFinite(v) || v < lo || v > hi) return { error: `The ${name} must be a number from ${lo} to ${hi.toLocaleString('en-US')} ${unit}.` };
  return { v };
}

export function parseTcpWin(mbpsText: string, rttText: string, mslText: string): { values?: TcpWinInput; error?: string } {
  const b = num(mbpsText, 'link rate', 0.001, 1000000, 'Mbps');
  if (b.error) return { error: b.error };
  const r = num(rttText, 'round-trip time', 0.01, 10000, 'ms');
  if (r.error) return { error: r.error };
  const m = num(mslText, 'MSL', 1, 600, 's');
  if (m.error) return { error: m.error };
  return { values: { mbps: b.v!, rttMs: r.v!, mslS: m.v! } };
}

export function solveTcpWin(input: TcpWinInput): TcpWinResult {
  const { mbps, rttMs, mslS } = input;
  const bytesPerSec = (mbps * 1e6) / 8;
  const rtt = rttMs / 1000;
  const bdp = bytesPerSec * rtt;
  const W = TCPWIN_LIMITS.maxWindow;
  const plainMbps = Math.min(mbps, (W * 8) / rtt / 1e6);
  const plainUse = plainMbps / mbps;
  let shift: number | null = null;
  for (let s = 0; s <= TCPWIN_LIMITS.maxShift; s++)
    if (W * 2 ** s >= bdp) {
      shift = s;
      break;
    }
  const scaledWindow = W * 2 ** (shift ?? TCPWIN_LIMITS.maxShift);
  const scaledMbps = Math.min(mbps, (scaledWindow * 8) / rtt / 1e6);
  const wrapS = 2 ** 32 / bytesPerSec;
  const wrapBeforeMsl = wrapS < mslS;
  const bitsNeeded = Math.max(1, Math.ceil(Math.log2(bytesPerSec * mslS)));
  const f = fmtTcpWin;
  const lines = [
    `Rate = ${f(mbps)} × 10⁶ ÷ 8 = ${f(bytesPerSec)} bytes/s. Bandwidth-delay product = rate × RTT = ${f(bytesPerSec)} × ${f(rtt)} s = ${showTcpBytes(bdp)}.`,
    `With the plain 16-bit window of 65,535 bytes: throughput ≤ 65,535 × 8 ÷ ${f(rtt)} s = ${f((W * 8) / rtt / 1e6)} Mbps${plainMbps < mbps ? `, so only ${f(plainUse * 100)}% of the link is used.` : ', more than the link rate, so the link is full.'}`,
    shift === null
      ? `Even the largest shift, 14 (window ${showTcpBytes(scaledWindow)}), is smaller than the pipe, so the link cannot be filled.`
      : shift === 0
        ? 'No window scaling is needed: 65,535 bytes already covers the pipe.'
        : `Window scale shift S = ⌈log₂(${f(bdp)} ÷ 65,535)⌉ = ${shift}: window 65,535 × 2^${shift} = ${showTcpBytes(scaledWindow)} ≥ the pipe.`,
    `Sequence numbers wrap after 2³² bytes: 4,294,967,296 ÷ ${f(bytesPerSec)} = ${showTcpTime(wrapS)}, ${wrapBeforeMsl ? 'less' : 'more'} than the MSL of ${showTcpTime(mslS)}.`,
    `Bits needed so numbers do not repeat within one MSL: ⌈log₂(${f(bytesPerSec)} × ${f(mslS)})⌉ = ${bitsNeeded}.`,
  ];
  const scaleText = shift === null ? 'even the largest window scale (14) cannot fill the link' : shift === 0 ? 'no window scaling is needed' : `a window scale shift of ${shift} fills the link`;
  const answer = `The pipe holds ${showTcpBytes(bdp)}; the plain 64 KB window gives ${f(plainMbps)} Mbps and ${scaleText}. Sequence numbers wrap in ${showTcpTime(wrapS)}${wrapBeforeMsl ? ', within one MSL, so TCP needs timestamps (PAWS) to tell old segments from new.' : ', longer than one MSL, so wrap-around is safe.'}`;
  return { input, bytesPerSec, bdp, plainMbps, plainUse, shift, scaledWindow, scaledMbps, wrapS, wrapBeforeMsl, bitsNeeded, lines, answer };
}
