/**
 * Go-Back-N and Selective Repeat with lost frames, transmission by transmission.
 * A teaching model used in exam questions: ACKs are never lost and arrive at once, and the
 * sender keeps sending new frames while its window allows. When it cannot send (the window is
 * full, or every frame has been sent) the oldest unacknowledged frame times out:
 *   Go-Back-N resends that frame and every frame after it (the receiver threw them away);
 *   Selective Repeat resends only that frame (the receiver kept the later ones).
 * Lost transmissions are given by number ("every 5th" or a list). Deterministic, no AI.
 */

export const ARQSIM_LIMITS = { maxFrames: 30, maxWindow: 15, maxTransmissions: 400 } as const;

export interface ArqSimInput {
  frames: number;
  window: number;
  /** Lose every k-th transmission, or the listed transmission numbers. */
  every: number | null;
  lost: number[];
}

export interface ArqSimTx {
  /** Transmission number, from 1. */
  n: number;
  frame: number;
  lost: boolean;
  resend: boolean;
  /** Go-Back-N only: received but thrown away, because an earlier frame is missing. */
  discarded: boolean;
  /** First unacknowledged frame after this transmission (frames + 1 when all are done). */
  base: number;
  note: string;
}

export interface ArqSimRun {
  protocol: 'gbn' | 'sr';
  txs: ArqSimTx[];
  total: number;
  resent: number;
  /** False when the losses line up with the resends so that the same state comes back for ever. */
  finished: boolean;
}

export interface ArqSimResult {
  input: ArqSimInput;
  gbn: ArqSimRun;
  sr: ArqSimRun;
  /** Smallest sequence-number field for this window: W ≤ 2^m − 1 for GBN, W ≤ 2^(m−1) for SR. */
  gbnBits: number;
  srBits: number;
  answer: string;
}

export function parseArqSim(framesText: string, windowText: string, lostText: string): { values?: ArqSimInput; error?: string } {
  const frames = Number(framesText.trim());
  if (!Number.isInteger(frames) || frames < 1 || frames > ARQSIM_LIMITS.maxFrames) return { error: `Send 1 to ${ARQSIM_LIMITS.maxFrames} frames (a whole number).` };
  const window = Number(windowText.trim());
  if (!Number.isInteger(window) || window < 1 || window > ARQSIM_LIMITS.maxWindow) return { error: `The window is 1 to ${ARQSIM_LIMITS.maxWindow} frames (a whole number; 1 is stop-and-wait).` };
  const t = lostText.trim().toLowerCase();
  const every = /^every\s+(\d+)(?:st|nd|rd|th)?$/.exec(t);
  if (every) {
    const k = Number(every[1]);
    if (k < 2 || k > 50) return { error: 'For "every k", k must be 2 to 50 (every 1st would lose everything).' };
    return { values: { frames, window, every: k, lost: [] } };
  }
  if (!t || t === 'none') return { values: { frames, window, every: null, lost: [] } };
  const parts = t.split(/[\s,]+/).filter(Boolean);
  const lost: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p) || Number(p) < 1 || Number(p) > ARQSIM_LIMITS.maxTransmissions) return { error: `"${p}" is not a transmission number. Write lost transmissions such as 5, 9 or "every 5".` };
    if (!lost.includes(Number(p))) lost.push(Number(p));
  }
  return { values: { frames, window, every: null, lost: lost.sort((a, b) => a - b) } };
}

/** 2nd, 3rd, 4th, 11th, 21st… */
export function ordinal(k: number): string {
  const t = k % 100;
  if (t >= 11 && t <= 13) return `${k}th`;
  return `${k}${k % 10 === 1 ? 'st' : k % 10 === 2 ? 'nd' : k % 10 === 3 ? 'rd' : 'th'}`;
}

function run(input: ArqSimInput, protocol: 'gbn' | 'sr'): ArqSimRun {
  const { frames: N, window: W } = input;
  const isLost = (n: number) => (input.every ? n % input.every === 0 : input.lost.includes(n));
  const txs: ArqSimTx[] = [];
  const received = new Set<number>();
  const everSent = new Set<number>();
  let base = 1;
  let next = 1;
  let n = 0;
  const send = (frame: number, why: string) => {
    n++;
    const lost = isLost(n);
    const resend = everSent.has(frame);
    everSent.add(frame);
    let discarded = false;
    let note: string;
    if (lost) note = `${why}frame ${frame} is lost.`;
    else if (protocol === 'gbn' && frame !== base) {
      discarded = true;
      note = `${why}frame ${frame} arrives, but frame ${base} is missing, so the receiver throws it away.`;
    } else {
      received.add(frame);
      const before = base;
      while (received.has(base)) base++;
      note =
        protocol === 'sr' && frame !== before
          ? `${why}frame ${frame} arrives out of order; the receiver keeps it and acknowledges it.`
          : `${why}frame ${frame} arrives and is acknowledged${base > before + 1 ? `, with the buffered frames up to ${base - 1}` : ''}; the window slides to start at ${base}.`;
    }
    txs.push({ n, frame, lost, resend, discarded, base: Math.min(base, N + 1), note });
  };
  const seen = new Set<string>();
  let looping = false;
  while (base <= N && n < ARQSIM_LIMITS.maxTransmissions) {
    if (input.every) {
      // With periodic losses the run is a function of this state, so a repeat means it never ends.
      const key = `${base},${next},${n % input.every},${[...received].filter((f) => f >= base).sort((a, b) => a - b).join('.')}`;
      if (seen.has(key)) {
        looping = true;
        break;
      }
      seen.add(key);
    }
    if (protocol === 'gbn' && next < base) next = base;
    if (protocol === 'sr') while (next <= N && received.has(next)) next++;
    if (next <= N && next < base + W) {
      const frame = next;
      next++;
      send(frame, everSent.has(frame) ? 'Resend: ' : '');
      continue;
    }
    // Blocked: the oldest unacknowledged frame times out.
    if (protocol === 'gbn') {
      next = base;
      const last = Math.min(N, base + W - 1);
      const frame = next;
      next++;
      send(frame, `Timeout of frame ${frame}: go back and resend ${frame === last ? 'it' : `frames ${frame} to ${last}`}. `);
    } else {
      const frame = base;
      send(frame, `Timeout of frame ${frame}: resend only it. `);
    }
  }
  return { protocol, txs, total: txs.length, resent: txs.filter((t) => t.resend).length, finished: !looping && base > N };
}

export function solveArqSim(input: ArqSimInput): ArqSimResult {
  const gbn = run(input, 'gbn');
  const sr = run(input, 'sr');
  let gbnBits = 1;
  while (2 ** gbnBits - 1 < input.window) gbnBits++;
  let srBits = 1;
  while (2 ** (srBits - 1) < input.window) srBits++;
  const lossText = input.every ? `every ${ordinal(input.every)} transmission lost` : input.lost.length ? `transmission${input.lost.length === 1 ? '' : 's'} ${input.lost.join(', ')} lost` : 'nothing lost';
  const part = (r: ArqSimRun, name: string, unit: string) =>
    r.finished ? `${name} makes ${r.total}${unit} (${r.resent} resent)` : `${name} never finishes: its resends keep landing on lost transmissions (the same state came back after ${r.total})`;
  const answer = `${input.frames} frames, window ${input.window}, ${lossText}: ${part(gbn, 'Go-Back-N', ' transmissions')}; ${part(sr, 'Selective Repeat', '')}.`;
  return { input, gbn, sr, gbnBits, srBits, answer };
}
