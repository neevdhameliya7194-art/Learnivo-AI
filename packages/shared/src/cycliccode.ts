/**
 * Binary cyclic (n, k) codes from a generator polynomial g(x) of degree r = n − k that divides xⁿ + 1.
 *   Bit strings are written highest power first: 1011 is x³ + x + 1; bit 1 is the leftmost.
 *   Systematic encoding: c(x) = xʳ·m(x) + (xʳ·m(x) mod g(x)): the message followed by r parity bits.
 *   Non-systematic encoding: c(x) = m(x)·g(x).
 *   Syndrome s(x) = r(x) mod g(x); s = 0 means no detectable error. A single error in the xⁱ term gives the
 *   syndrome xⁱ mod g(x), so a table of those syndromes corrects one error when d_min ≥ 3.
 *   d_min is the smallest weight of a non-zero codeword (found by listing all 2ᵏ codewords).
 * Arithmetic is modulo 2 (XOR). Deterministic, no AI.
 */

export const CYCLIC_LIMITS = { minN: 3, maxN: 15 } as const;

export interface CyclicCodeInput {
  n: number;
  /** Generator, highest power first, e.g. '1011'. */
  g: string;
  /** k message bits. */
  msg: string;
  /** n received bits, or '' to receive the codeword unchanged. */
  received: string;
}

export interface CyclicDivisionStep {
  /** Bits of the running remainder before this subtraction, highest power first. */
  value: string;
  /** The generator shifted to line up under the leading 1. */
  subtract: string;
  /** The result after XOR. */
  result: string;
}

export interface CyclicSyndromeRow {
  /** Error bit position counted from the left, 1 … n. */
  bit: number;
  /** Power of x of that bit. */
  power: number;
  /** Syndrome of a single error there, r bits. */
  syndrome: string;
}

export interface CyclicCodeResult {
  input: CyclicCodeInput;
  k: number;
  r: number;
  gText: string;
  /** xʳ·m(x) as n bits. */
  shifted: string;
  parity: string;
  codeword: string;
  /** m(x)·g(x) as n bits. */
  nonSystematic: string;
  /** Long division of xʳ·m(x) by g(x). */
  steps: CyclicDivisionStep[];
  received: string;
  /** received XOR codeword: the errors that were actually added. */
  errorPattern: string;
  errors: number;
  syndrome: string;
  table: CyclicSyndromeRow[];
  dmin: number;
  detect: number;
  correct: number;
  /** clean: syndrome 0; corrected: one error located; detected: error seen but not located. */
  status: 'clean' | 'corrected' | 'detected';
  /** Bit (from the left) the decoder flips, or 0. */
  flipBit: number;
  decoded: string;
  /** Message bits taken from the decoded word. */
  decodedMsg: string;
  /** True when the decoder's output differs from the codeword sent. */
  decodedWrong: boolean;
  /** The codeword rotated left by one place (also a codeword). */
  rotated: string;
  answer: string;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (e: number) => String(e).split('').map((d) => SUP[Number(d)]).join('');

export function cyclicPolyText(bits: string): string {
  const deg = bits.length - 1;
  const terms: string[] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] !== '1') continue;
    const e = deg - i;
    terms.push(e === 0 ? '1' : e === 1 ? 'x' : `x${sup(e)}`);
  }
  return terms.length ? terms.join(' + ') : '0';
}

const toBits = (v: number, width: number) => v.toString(2).padStart(width, '0');
const degree = (v: number) => (v === 0 ? -1 : 31 - Math.clz32(v));

/** Remainder of a ÷ g over GF(2), as a number. */
export function cyclicMod(a: number, g: number): number {
  const dg = degree(g);
  let v = a;
  while (degree(v) >= dg) v ^= g << (degree(v) - dg);
  return v;
}

function mulGf2(a: number, b: number): number {
  let out = 0;
  for (let i = 0; b >> i; i++) if ((b >> i) & 1) out ^= a << i;
  return out;
}

const weight = (v: number) => {
  let c = 0;
  for (let x = v; x; x &= x - 1) c++;
  return c;
};

export function parseCyclicCode(nText: string, gText: string, msgText: string, recvText: string): { values?: CyclicCodeInput; error?: string } {
  const L = CYCLIC_LIMITS;
  const nt = nText.trim();
  const n = /^\d+$/.test(nt) ? Number(nt) : NaN;
  if (!Number.isInteger(n) || n < L.minN || n > L.maxN) return { error: `The code length n is a whole number from ${L.minN} to ${L.maxN}.` };
  const g = gText.replace(/\s+/g, '');
  if (!/^1[01]*1$/.test(g)) return { error: 'The generator g(x) is a string of 0s and 1s, highest power first, that starts and ends with 1 (for example 1011 for x³ + x + 1).' };
  const r = g.length - 1;
  if (r >= n) return { error: `The degree of g(x) must be less than n = ${n}, so that at least one message bit is left.` };
  if (cyclicMod(2 ** n + 1, parseInt(g, 2)) !== 0) return { error: `g(x) = ${cyclicPolyText(g)} does not divide x${sup(n)} + 1, so it does not generate a cyclic code of length ${n}. For n = 7 try 1011 or 1101.` };
  const k = n - r;
  const msg = msgText.replace(/\s+/g, '');
  if (!/^[01]+$/.test(msg) || msg.length !== k) return { error: `The message is k = n − deg g(x) = ${k} bits of 0 and 1.` };
  const received = recvText.replace(/\s+/g, '');
  if (received !== '' && (!/^[01]+$/.test(received) || received.length !== n)) return { error: `The received word is blank (sent without errors) or ${n} bits of 0 and 1.` };
  return { values: { n, g, msg, received } };
}

export function solveCyclicCode(input: CyclicCodeInput): CyclicCodeResult {
  const { n, g: gStr, msg } = input;
  const g = parseInt(gStr, 2);
  const r = gStr.length - 1;
  const k = n - r;
  const m = parseInt(msg, 2);
  const shiftedV = m << r;
  const parityV = cyclicMod(shiftedV, g);
  const codeV = shiftedV ^ parityV;
  const steps: CyclicDivisionStep[] = [];
  let v = shiftedV;
  while (degree(v) >= r) {
    const sub = g << (degree(v) - r);
    steps.push({ value: toBits(v, n), subtract: toBits(sub, n), result: toBits(v ^ sub, n) });
    v ^= sub;
  }
  const recvV = input.received === '' ? codeV : parseInt(input.received, 2);
  const errV = recvV ^ codeV;
  const synV = cyclicMod(recvV, g);
  const table: CyclicSyndromeRow[] = [];
  for (let bit = 1; bit <= n; bit++) {
    const power = n - bit;
    table.push({ bit, power, syndrome: toBits(cyclicMod(2 ** power, g), r) });
  }
  let dmin = n + 1;
  for (let x = 1; x < 2 ** k; x++) dmin = Math.min(dmin, weight(mulGf2(x, g)));
  const detect = dmin - 1;
  const correct = Math.floor((dmin - 1) / 2);
  const syndrome = toBits(synV, r);
  const matches = synV === 0 ? [] : table.filter((t) => t.syndrome === syndrome);
  let status: CyclicCodeResult['status'] = 'clean';
  let flipBit = 0;
  let decodedV = recvV;
  if (synV !== 0) {
    if (correct >= 1 && matches.length === 1) {
      status = 'corrected';
      flipBit = matches[0]!.bit;
      decodedV = recvV ^ (1 << matches[0]!.power);
    } else status = 'detected';
  }
  const codeword = toBits(codeV, n);
  const decoded = toBits(decodedV, n);
  const decodedMsg = decoded.slice(0, k);
  const decodedWrong = status !== 'detected' && decodedV !== codeV;
  const received = toBits(recvV, n);
  const rotated = codeword.slice(1) + codeword[0];
  const parity = toBits(parityV, r);
  const errors = weight(errV);
  const gText = cyclicPolyText(gStr);

  let decode: string;
  if (input.received === '') decode = `Sent without errors, the syndrome is ${syndrome}.`;
  else if (status === 'clean')
    decode = errors === 0 ? `Received ${received}: syndrome ${syndrome}, so it is accepted and the message is ${decodedMsg}.` : `Received ${received}: syndrome ${syndrome}, so it is accepted as message ${decodedMsg}, but ${errors} bits were flipped: the error pattern ${toBits(errV, n)} is itself a codeword, so the error goes unnoticed.`;
  else if (status === 'corrected')
    decode =
      `Received ${received}: syndrome ${syndrome} matches a single error in bit ${flipBit} (the x${sup(n - flipBit)} term), so the decoder flips it to ${decoded}, message ${decodedMsg}.` +
      (decodedWrong ? ` That is wrong: ${errors} bits were flipped, more than the ${correct} this code can correct.` : '');
  else decode = `Received ${received}: syndrome ${syndrome} is not 0, so an error is detected, but ${correct === 0 ? 'with d_min = ' + dmin + ' the code cannot correct any error' : 'no single-bit error gives this syndrome, so more than one bit is wrong'}; ask for the word again.`;

  const answer =
    `(${n}, ${k}) cyclic code with g(x) = ${gText}. Systematic codeword: message ${msg} followed by parity ${parity}, the remainder of x${sup(r)}·m(x) ÷ g(x), giving ${codeword}. ` +
    `d_min = ${dmin}, so it detects ${detect} and corrects ${correct} bit error${correct === 1 ? '' : 's'}. ${decode}`;

  return {
    input,
    k,
    r,
    gText,
    shifted: toBits(shiftedV, n),
    parity,
    codeword,
    nonSystematic: toBits(mulGf2(m, g), n),
    steps,
    received,
    errorPattern: toBits(errV, n),
    errors,
    syndrome,
    table,
    dmin,
    detect,
    correct,
    status,
    flipBit,
    decoded,
    decodedMsg,
    decodedWrong,
    rotated,
    answer,
  };
}
