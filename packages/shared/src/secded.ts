/**
 * SEC-DED memory error correction: a Hamming code with one extra overall parity bit
 * (single error correction, double error detection), laid out as in Morris Mano:
 *   check bits C1, C2, C4, C8… sit at the power-of-two positions 1…n, data bits fill the rest
 *   left to right, every check bit makes even parity over the positions whose number has that
 *   bit set, and the overall parity bit P sits at position n + 1 and makes the whole word even.
 * On reading, the syndrome C (the recomputed check bits) and the overall check P decide:
 *   C = 0, P = 0 no error; C ≠ 0, P = 1 single error at bit C; C = 0, P = 1 the P bit itself;
 *   C ≠ 0, P = 0 a double error, detected but not correctable. Deterministic, no AI.
 */

export const SECDED_LIMITS = { maxData: 32, maxFlips: 4 } as const;

export interface SecdedInput {
  /** Data bits d1…dm, left to right. */
  data: number[];
  /** Positions (1 … n + 1) flipped between writing and reading. */
  flips: number[];
}

export interface SecdedCheck {
  /** 1, 2, 4, 8… */
  weight: number;
  /** Positions 1…n this check bit covers (including itself). */
  covers: number[];
  /** The value written. */
  bit: number;
  /** Parity recomputed over the received word: 1 means this check fails. */
  syndromeBit: number;
}

export type SecdedVerdict = 'none' | 'single' | 'overall' | 'double' | 'multiple';

export interface SecdedResult {
  input: SecdedInput;
  m: number;
  /** Hamming check bits. */
  k: number;
  /** Hamming word length m + k. */
  n: number;
  /** Whole SEC-DED word, n + 1. */
  total: number;
  /** Kind of every position 1…total. */
  kinds: ('check' | 'data' | 'overall')[];
  /** Written word, positions 1…total (index 0 = position 1). */
  written: number[];
  received: number[];
  checks: SecdedCheck[];
  overallBit: number;
  syndrome: number;
  /** The overall parity of the received word: 1 means it fails. */
  overallFails: number;
  verdict: SecdedVerdict;
  /** Position fixed (0 when nothing is fixed). */
  fixedAt: number;
  corrected: number[] | null;
  /** Data read out after correction (null when not correctable). */
  dataOut: number[] | null;
  overheadPct: number;
  lines: string[];
  answer: string;
}

const isPow2 = (x: number) => (x & (x - 1)) === 0;
const bits = (xs: number[]) => xs.join('');

/** The fewest check bits k with 2^k ≥ m + k + 1. */
export function secdedCheckBits(m: number): number {
  let k = 0;
  while (2 ** k < m + k + 1) k++;
  return k;
}

export function parseSecded(dataText: string, flipsText: string): { values?: SecdedInput; error?: string } {
  const d = dataText.replace(/[\s_]/g, '');
  if (!d) return { error: 'Type the data bits, such as 11000100.' };
  if (!/^[01]+$/.test(d)) return { error: 'Data may only use the bits 0 and 1.' };
  if (d.length > SECDED_LIMITS.maxData) return { error: `Use at most ${SECDED_LIMITS.maxData} data bits.` };
  const data = [...d].map(Number);
  const total = data.length + secdedCheckBits(data.length) + 1;
  const parts = flipsText.split(/[\s,]+/).filter(Boolean);
  const flips: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isInteger(v) || v < 1 || v > total) return { error: `"${p}" is not a bit position. With ${data.length} data bits the word has positions 1 to ${total}.` };
    if (flips.includes(v)) return { error: `Position ${v} is listed twice. Flipping a bit twice puts it back.` };
    flips.push(v);
  }
  if (flips.length > SECDED_LIMITS.maxFlips) return { error: `Flip at most ${SECDED_LIMITS.maxFlips} bits.` };
  return { values: { data, flips: [...flips].sort((a, b) => a - b) } };
}

export function solveSecded(input: SecdedInput): SecdedResult {
  const { data, flips } = input;
  const m = data.length;
  const k = secdedCheckBits(m);
  const n = m + k;
  const total = n + 1;
  const kinds: SecdedResult['kinds'] = [];
  const written: number[] = [];
  let di = 0;
  for (let p = 1; p <= n; p++) {
    if (isPow2(p)) {
      kinds.push('check');
      written.push(0);
    } else {
      kinds.push('data');
      written.push(data[di++]!);
    }
  }
  const weights = Array.from({ length: k }, (_, i) => 2 ** i);
  const coverOf = (w: number) => Array.from({ length: n }, (_, i) => i + 1).filter((p) => (p & w) !== 0);
  for (const w of weights) written[w - 1] = coverOf(w).filter((p) => p !== w).reduce((s, p) => s ^ written[p - 1]!, 0);
  const overallBit = written.reduce((s, b) => s ^ b, 0);
  kinds.push('overall');
  written.push(overallBit);

  const received = written.slice();
  for (const f of flips) received[f - 1] = 1 - received[f - 1]!;
  const checks: SecdedCheck[] = weights.map((w) => {
    const covers = coverOf(w);
    return { weight: w, covers, bit: written[w - 1]!, syndromeBit: covers.reduce((s, p) => s ^ received[p - 1]!, 0) };
  });
  const syndrome = checks.reduce((s, c) => s + c.syndromeBit * c.weight, 0);
  const overallFails = received.reduce((s, b) => s ^ b, 0);

  let verdict: SecdedVerdict;
  let fixedAt = 0;
  if (syndrome === 0 && overallFails === 0) verdict = 'none';
  else if (syndrome === 0) {
    verdict = 'overall';
    fixedAt = total;
  } else if (overallFails === 0) verdict = 'double';
  else if (syndrome <= n) {
    verdict = 'single';
    fixedAt = syndrome;
  } else verdict = 'multiple';

  let corrected: number[] | null = null;
  if (verdict === 'none' || verdict === 'single' || verdict === 'overall') {
    corrected = received.slice();
    if (fixedAt) corrected[fixedAt - 1] = 1 - corrected[fixedAt - 1]!;
  }
  const dataOut = corrected ? corrected.filter((_, i) => kinds[i] === 'data') : null;
  const overheadPct = ((k + 1) / m) * 100;
  const sig = (x: number) => Number(x.toPrecision(4)).toString();
  const synText = checks
    .map((c) => c.syndromeBit)
    .reverse()
    .join('');

  const lines = [
    `${m} data bit${m === 1 ? '' : 's'}: the fewest check bits k with 2^k ≥ m + k + 1 is k = ${k} (2^${k} = ${2 ** k} ≥ ${m + k + 1}).`,
    `Hamming word ${n} bits, plus the overall parity bit P at position ${total}: ${total} bits stored, ${sig(overheadPct)}% extra.`,
    ...checks.map((c) => `C${c.weight} covers ${c.covers.join(', ')}: written ${c.bit}, recomputed on reading ${c.syndromeBit}.`),
    `P makes all ${total} bits even: written ${overallBit}.`,
    `Written  ${bits(written)}`,
    `Received ${bits(received)}${flips.length ? ` (flipped ${flips.join(', ')})` : ' (no bits flipped)'}`,
    `Syndrome C = ${synText} = ${syndrome}; overall parity check P = ${overallFails}.`,
  ];

  const plural = (x: number) => (x === 1 ? '' : 's');
  const article = /^(8|11|18)$|^8\d$/.test(String(total)) ? 'an' : 'a';
  const head = `${m} data bit${plural(m)} need ${k} check bits and 1 overall parity bit: ${article} ${total}-bit word.`;
  let tail: string;
  if (verdict === 'none') tail = 'Syndrome 0 and overall parity passes: no error.';
  else if (verdict === 'single') tail = `Syndrome ${syndrome} and overall parity fails: single error at bit ${syndrome}, corrected.`;
  else if (verdict === 'overall') tail = `Syndrome 0 but overall parity fails: the error is in P itself (bit ${total}), corrected.`;
  else if (verdict === 'double') tail = `Syndrome ${syndrome} but overall parity passes: a double error, detected but not correctable.`;
  else tail = `Syndrome ${syndrome} points past bit ${n} and overall parity fails: three or more errors, detected but not correctable.`;
  if (dataOut) lines.push(`Data read out ${bits(dataOut)}${verdict === 'none' ? '' : ` after flipping bit ${fixedAt} back`}.`);
  else lines.push('The word cannot be trusted: the memory reports an uncorrectable error.');
  return { input, m, k, n, total, kinds, written, received, checks, overallBit, syndrome, overallFails, verdict, fixedAt, corrected, dataOut, overheadPct, lines, answer: `${head} ${tail}` };
}
