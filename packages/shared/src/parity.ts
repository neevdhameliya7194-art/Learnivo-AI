/**
 * Parity generator and checker.
 *   even parity: P = d1 ⊕ d2 ⊕ … ⊕ dn, so the word sent holds an even number of 1s
 *   odd parity:  P = NOT (d1 ⊕ … ⊕ dn), so the word sent holds an odd number of 1s
 *   checker: E = XOR of every received bit (inverted for odd parity); E = 1 flags an error
 * A single parity bit catches any odd number of flipped bits and misses any even number.
 * Deterministic, no AI.
 */

export const PARITY_LIMITS = { minBits: 2, maxBits: 8 } as const;

export type ParityKind = 'even' | 'odd';

export interface ParityGenInput {
  /** Data bits, first bit sent first. */
  data: number[];
  kind: ParityKind;
  /** Word that arrives: the data bits followed by the parity bit. */
  received: number[];
}

export interface ParityGenResult {
  input: ParityGenInput;
  /** Number of 1s in the data. */
  ones: number;
  /** XOR of all the data bits. */
  xor: number;
  parityBit: number;
  /** Data bits followed by the parity bit. */
  sent: number[];
  /** XOR tree of the generator: level 0 is the data, each next level pairs neighbours (a spare bit passes down). */
  levels: number[][];
  /** Two-input XOR gates in the generator (n − 1). */
  generatorGates: number;
  /** Two-input XOR gates in the checker (n). */
  checkerGates: number;
  /** Number of 1s in the received word. */
  receivedOnes: number;
  /** Positions (1-based) where the received word differs from the word sent. */
  flipped: number[];
  /** Checker output: 1 means the received word has the wrong parity. */
  errorFlag: number;
  verdict: 'clean' | 'detected' | 'missed';
  steps: string[];
  answer: string;
}

const BITS = /^[01]+$/;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** XOR of a list of bits. */
export function parityXor(bits: number[]): number {
  return bits.reduce((t, b) => t ^ b, 0);
}

/** The parity bit that goes with the data. */
export function parityBitFor(data: number[], kind: ParityKind): number {
  const x = parityXor(data);
  return kind === 'even' ? x : 1 - x;
}

export function parseParity(dataText: string, kind: ParityKind, receivedText: string): { values?: ParityGenInput; error?: string } {
  const d = dataText.replace(/[\s,]+/g, '');
  if (!BITS.test(d)) return { error: 'Type the data bits using only 0 and 1, such as 1011001.' };
  if (d.length < PARITY_LIMITS.minBits || d.length > PARITY_LIMITS.maxBits) return { error: `Use ${PARITY_LIMITS.minBits} to ${PARITY_LIMITS.maxBits} data bits; you typed ${d.length}.` };
  const data = [...d].map(Number);
  const rt = receivedText.replace(/[\s,]+/g, '');
  if (rt === '') return { values: { data, kind, received: [...data, parityBitFor(data, kind)] } };
  if (!BITS.test(rt)) return { error: 'Type the received word using only 0 and 1, or leave it empty for no errors.' };
  if (rt.length !== data.length + 1) return { error: `The received word must have ${data.length + 1} bits (the ${data.length} data bits and then the parity bit); you typed ${rt.length}.` };
  return { values: { data, kind, received: [...rt].map(Number) } };
}

export function solveParity(input: ParityGenInput): ParityGenResult {
  const { data, kind, received } = input;
  const n = data.length;
  const ones = data.filter((b) => b === 1).length;
  const xor = parityXor(data);
  const parityBit = parityBitFor(data, kind);
  const sent = [...data, parityBit];

  const levels: number[][] = [data];
  while (levels[levels.length - 1]!.length > 1) {
    const prev = levels[levels.length - 1]!;
    const next: number[] = [];
    for (let i = 0; i < prev.length; i += 2) next.push(i + 1 < prev.length ? prev[i]! ^ prev[i + 1]! : prev[i]!);
    levels.push(next);
  }

  const receivedOnes = received.filter((b) => b === 1).length;
  const flipped = received.map((b, i) => (b === sent[i] ? 0 : i + 1)).filter((p) => p > 0);
  const all = parityXor(received);
  const errorFlag = kind === 'even' ? all : 1 - all;
  const verdict = flipped.length === 0 ? 'clean' : errorFlag === 1 ? 'detected' : 'missed';

  const sentText = sent.join('');
  const recText = received.join('');
  const wanted = kind === 'even' ? 'an even' : 'an odd';
  const steps = [
    `Data ${data.join('')} has ${plural(ones, 'one')}, so ${data.join(' ⊕ ')} = ${xor}`,
    kind === 'even' ? `Even parity: P = the XOR of the data = ${parityBit}` : `Odd parity: P = NOT ${xor} = ${parityBit}`,
    `Word sent = data then P = ${sentText}, with ${plural(ones + parityBit, 'one')} (${wanted} number)`,
    `Generator: ${n - 1} two-input XOR ${n - 1 === 1 ? 'gate' : 'gates'}${kind === 'odd' ? ' and an inverter' : ''}; checker: ${n} XOR gates${kind === 'odd' ? ' and an inverter' : ''}`,
    flipped.length === 0 ? `Word received = ${recText}, the same as the word sent` : `Word received = ${recText}, changed at bit ${flipped.join(', ')} (${plural(flipped.length, 'bit')} flipped)`,
    `Checker: ${plural(receivedOnes, 'one')} in the received word, ${receivedOnes % 2 === 0 ? 'an even' : 'an odd'} number, so E = ${errorFlag}`,
  ];
  const tail =
    verdict === 'clean'
      ? `The word received, ${recText}, is the same and the checker gives E = 0: no error is flagged.`
      : verdict === 'detected'
        ? `The word received, ${recText}, differs in ${plural(flipped.length, 'bit')}; it has ${plural(receivedOnes, 'one')} and the checker gives E = 1: the error is detected.`
        : `The word received, ${recText}, differs in ${plural(flipped.length, 'bit')}; it has ${plural(receivedOnes, 'one')} and the checker gives E = 0: the error is missed.`;
  const answer = `The data ${data.join('')} has ${plural(ones, 'one')}, so the ${kind} parity bit is ${parityBit} and the word sent is ${sentText}. ${tail}`;
  return { input, ones, xor, parityBit, sent, levels, generatorGates: n - 1, checkerGates: n, receivedOnes, flipped, errorFlag, verdict, steps, answer };
}
