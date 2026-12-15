/**
 * Operations on a discrete-time signal, as in signals and systems courses.
 *   y[n] = x[k n + m], k a non-zero whole number, m a whole number.
 *   Done in two steps: shift v[n] = x[n + m] (m > 0 moves the signal left), then scale and fold
 *   y[n] = v[k n] (k < 0 time-reverses it; |k| > 1 keeps every |k|-th sample: compression).
 *   Even part xe[n] = (x[n] + x[−n])/2, odd part xo[n] = (x[n] − x[−n])/2, x = xe + xo.
 *   Energy E = Σ x[n]².
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const SIGOPS_LIMITS = { maxSamples: 12, maxIndex: 20, maxK: 3, maxM: 10 } as const;

export interface SigOpsInput {
  /** x[start], x[start + 1], … */
  samples: number[];
  start: number;
  k: number;
  m: number;
}

export interface SigSeq {
  start: number;
  values: number[];
}

export interface SigOpsResult {
  input: SigOpsInput;
  shifted: SigSeq;
  y: SigSeq;
  even: SigSeq;
  odd: SigSeq;
  energyX: number;
  energyY: number;
  steps: string[];
  answer: string;
}

export const SIGOPS_EXAMPLES = [
  { label: 'Fold and shift', samples: '1 2 3 4', start: '0', k: '−1', m: '2' },
  { label: 'Shift right', samples: '1 2 3 4', start: '−1', k: '1', m: '−2' },
  { label: 'Compress by 2', samples: '1 2 3 4 5 6 7', start: '−3', k: '2', m: '0' },
  { label: 'Fold and compress', samples: '2 −1 3 0 1 4 −2', start: '−3', k: '−2', m: '1' },
] as const;

const S = (v: number) => sig4(v);
const int = (t: string) => {
  const s = t.trim().replace(/[−–]/g, '-');
  return /^-?\d+$/.test(s) ? Number(s) : null;
};

export function parseSigOps(samples: string, start: string, k: string, m: string): { values?: SigOpsInput; error?: string } {
  const parts = samples
    .replace(/[−–]/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (!parts.length) return { error: 'Type the samples of x[n], such as 1 2 3 4.' };
  if (parts.length > SIGOPS_LIMITS.maxSamples) return { error: `Use at most ${SIGOPS_LIMITS.maxSamples} samples.` };
  for (const p of parts) if (!/^-?(\d+\.?\d*|\.\d+)$/.test(p)) return { error: `"${p.replace('-', '−')}" is not a number.` };
  const s0 = int(start);
  if (s0 === null || Math.abs(s0) > SIGOPS_LIMITS.maxIndex) return { error: `The index of the first sample is a whole number from −${SIGOPS_LIMITS.maxIndex} to ${SIGOPS_LIMITS.maxIndex}.` };
  if (Math.abs(s0 + parts.length - 1) > SIGOPS_LIMITS.maxIndex) return { error: `The last sample would be at n = ${s0 + parts.length - 1}; keep every sample between −${SIGOPS_LIMITS.maxIndex} and ${SIGOPS_LIMITS.maxIndex}.`.replace('= -', '= −') };
  const kk = int(k);
  if (kk === null || kk === 0 || Math.abs(kk) > SIGOPS_LIMITS.maxK) return { error: 'k is a whole number from −3 to 3, not 0 (negative k folds the signal, |k| > 1 compresses it).' };
  const mm = int(m);
  if (mm === null || Math.abs(mm) > SIGOPS_LIMITS.maxM) return { error: `The shift m is a whole number from −${SIGOPS_LIMITS.maxM} to ${SIGOPS_LIMITS.maxM}.` };
  return { values: { samples: parts.map(Number), start: s0, k: kk, m: mm } };
}

/** x[n], zero outside the given samples. */
export function sigAt(x: SigSeq, n: number): number {
  const i = n - x.start;
  return i >= 0 && i < x.values.length ? x.values[i]! : 0;
}

/** Drops zero samples at both ends (keeps at least one sample). */
function trim(seq: SigSeq): SigSeq {
  let a = 0;
  let b = seq.values.length - 1;
  while (a < b && seq.values[a] === 0) a++;
  while (b > a && seq.values[b] === 0) b--;
  return { start: seq.start + a, values: seq.values.slice(a, b + 1) };
}

export function fmtSeq(seq: SigSeq): string {
  const end = seq.start + seq.values.length - 1;
  return `${seq.values.map(S).join(', ')} for n = ${S(seq.start)}${end === seq.start ? '' : ` to ${S(end)}`}`;
}

const term = (k: number, m: number) => {
  const kn = k === 1 ? 'n' : k === -1 ? '−n' : `${S(k)}n`;
  if (m === 0) return kn;
  // Textbooks write x[2 − n] rather than x[−n + 2].
  if (k < 0 && m > 0) return `${m} − ${k === -1 ? 'n' : `${Math.abs(k)}n`}`;
  return `${kn} ${m > 0 ? '+' : '−'} ${Math.abs(m)}`;
};

export function solveSigOps(input: SigOpsInput): SigOpsResult {
  const { samples, start, k, m } = input;
  const x: SigSeq = { start, values: samples };
  const end = start + samples.length - 1;
  // v[n] = x[n + m]: support shifts by −m.
  const shifted: SigSeq = { start: start - m, values: [...samples] };
  // y[n] = x[k n + m] for every n with k n + m inside the support.
  // + 0 turns −0 (from Math.ceil of a small negative) into 0.
  const lo = Math.min(Math.ceil((start - m) / k), Math.ceil((end - m) / k)) + 0;
  const hi = Math.max(Math.floor((start - m) / k), Math.floor((end - m) / k));
  const ys: number[] = [];
  for (let n = lo; n <= hi; n++) ys.push(sigAt(x, k * n + m));
  const y: SigSeq = ys.length ? { start: lo, values: ys } : { start: 0, values: [0] };
  const N = Math.max(Math.abs(start), Math.abs(end));
  const ev: number[] = [];
  const od: number[] = [];
  for (let n = -N; n <= N; n++) {
    ev.push((sigAt(x, n) + sigAt(x, -n)) / 2);
    od.push((sigAt(x, n) - sigAt(x, -n)) / 2);
  }
  const even = trim({ start: -N, values: ev });
  const odd = trim({ start: -N, values: od });
  const energyX = samples.reduce((a, v) => a + v * v, 0);
  const energyY = y.values.reduce((a, v) => a + v * v, 0);
  const t = term(k, m);
  const shiftText = m === 0 ? 'No shift (m = 0): v[n] = x[n].' : `Shift first: v[n] = x[n ${m > 0 ? '+' : '−'} ${Math.abs(m)}] moves x ${Math.abs(m)} step${Math.abs(m) === 1 ? '' : 's'} to the ${m > 0 ? 'left' : 'right'}: ${fmtSeq(shifted)}.`;
  const scaleText =
    k === 1
      ? `Then y[n] = v[n]: nothing more to do.`
      : k === -1
        ? `Then fold: y[n] = v[−n] mirrors v about n = 0: ${fmtSeq(y)}.`
        : `Then y[n] = v[${S(k)}n] keeps only the samples of v at multiples of ${Math.abs(k)}${k < 0 ? ' and mirrors them' : ''} (compression; the others are lost): ${fmtSeq(y)}.`;
  const steps = [
    `x[n] = ${fmtSeq(x)}, zero elsewhere. The target is y[n] = x[${t}].`,
    shiftText,
    scaleText,
    `Check one sample: y[${S(y.start)}] = x[${S(k * y.start + m)}] = ${S(y.values[0]!)}.`,
    `Even part xe[n] = (x[n] + x[−n])/2 = ${fmtSeq(even)}; odd part xo[n] = (x[n] − x[−n])/2 = ${fmtSeq(odd)}. Adding them gives x back.`,
    `Energy of x = Σ x[n]² = ${S(energyX)}; energy of y = ${S(energyY)}${Math.abs(k) === 1 ? ' (shifting and folding never change it)' : ' (compression drops samples, so it can fall)'}.`,
  ];
  const answer = `y[n] = x[${t}] = ${fmtSeq(y)}.`;
  return { input, shifted, y, even, odd, energyX, energyY, steps, answer };
}
