/**
 * The Internet checksum (used by IPv4, TCP and UDP): the one's complement of the one's complement
 * sum of the data taken as 16-bit words. An 8-bit version is offered for textbook questions.
 * Sender side (work out the checksum) and receiver side (check a received message).
 * Deterministic, no AI.
 */

export const CHECKSUM_WIDTHS = [8, 16] as const;
export type ChecksumWidth = (typeof CHECKSUM_WIDTHS)[number];
export const MAX_CHECKSUM_WORDS = 20;

export interface ChecksumResult {
  bits: ChecksumWidth;
  mode: 'send' | 'receive';
  words: number[];
  wordTexts: string[];
  /** The plain sum of all words, before any carry is wrapped round. */
  total: number;
  /** The sum after the carries are wrapped round (end-around carry). */
  sum: number;
  /** The complement of the sum: the checksum to send, or the receiver's result. */
  result: number;
  resultText: string;
  /** Receiver only: true when the result is zero. */
  ok?: boolean;
  /** Each word with the running one's complement sum after it is added. */
  rows: { word: string; running: string; wrapped: boolean }[];
  lines: { id: 'total' | 'fold' | 'not' | 'verdict'; text: string }[];
  answer: string;
}

export const checksumHex = (x: number, bits: number) => x.toString(16).toUpperCase().padStart(bits / 4, '0');

/** Hexadecimal words separated by spaces, commas or new lines; an 0x prefix is allowed. */
export function parseChecksumWords(text: string, bits: ChecksumWidth): { words?: number[]; error?: string } {
  const parts = text.trim().split(/[\s,;]+/).filter(Boolean);
  const digits = bits / 4;
  if (parts.length === 0) return { error: `Type the ${bits}-bit words in hexadecimal, such as ${bits === 16 ? '4500 0073' : '4A 6F'}.` };
  if (parts.length > MAX_CHECKSUM_WORDS) return { error: `That is ${parts.length} words; use ${MAX_CHECKSUM_WORDS} or fewer.` };
  const words: number[] = [];
  for (const p of parts) {
    const h = p.replace(/^0x/i, '');
    if (!/^[0-9a-f]+$/i.test(h)) return { error: `"${p}" is not a hexadecimal number. Use the digits 0 to 9 and A to F.` };
    if (h.length > digits) return { error: `"${p}" does not fit in ${bits} bits (${digits} hexadecimal digits). Put a space between words.` };
    words.push(parseInt(h, 16));
  }
  return { words };
}

export function solveChecksum(bits: ChecksumWidth, mode: 'send' | 'receive', words: number[]): ChecksumResult {
  const mask = 2 ** bits - 1;
  const hex = (x: number) => checksumHex(x, bits);
  const rows: ChecksumResult['rows'] = [];
  let running = 0;
  let total = 0;
  for (const w of words) {
    total += w;
    let next = running + w;
    const wrapped = next > mask;
    if (wrapped) next = (next & mask) + 1;
    running = next;
    rows.push({ word: hex(w), running: hex(running), wrapped });
  }
  const lines: ChecksumResult['lines'] = [];
  const wordTexts = words.map(hex);
  lines.push({ id: 'total', text: words.length === 1 ? `There is only one word, so the sum is ${wordTexts[0]}` : `Add the ${words.length} words as ordinary numbers: ${wordTexts.join(' + ')} = ${total.toString(16).toUpperCase()}` });
  let folded = total;
  const steps: string[] = [];
  while (folded > mask) {
    const carry = Math.floor(folded / (mask + 1));
    const low = folded % (mask + 1);
    steps.push(`${hex(low)} + ${carry.toString(16).toUpperCase()} = ${low + carry > mask ? (low + carry).toString(16).toUpperCase() : hex(low + carry)}`);
    folded = low + carry;
  }
  lines.push({
    id: 'fold',
    text:
      steps.length === 0
        ? `The sum fits in ${bits} bits, so there is no carry to wrap round: sum = ${hex(folded)}`
        : `Wrap the carry round (add what overflowed past ${bits} bits back in at the bottom): ${steps.join(', then ')}. Sum = ${hex(folded)}`,
  });
  const result = ~folded & mask;
  const resultText = hex(result);
  if (mode === 'send') {
    lines.push({ id: 'not', text: `Checksum = complement of the sum (every bit flipped) = NOT ${hex(folded)} = ${resultText}` });
    lines.push({ id: 'verdict', text: `The sender puts ${resultText} in the checksum field. At the receiver the words and the checksum then add up to ${hex(mask)}.` });
    return { bits, mode, words, wordTexts, total, sum: folded, result, resultText, rows, lines, answer: `Checksum = ${resultText}` };
  }
  const ok = result === 0;
  lines.push({ id: 'not', text: `Complement of the sum = NOT ${hex(folded)} = ${resultText}` });
  lines.push({
    id: 'verdict',
    text: ok
      ? `The result is ${hex(0)}, so no error is detected and the message is accepted.`
      : `The result is not ${hex(0)}, so the message was damaged on the way and is discarded.`,
  });
  return { bits, mode, words, wordTexts, total, sum: folded, result, resultText, ok, rows, lines, answer: ok ? `Result ${resultText}: no error detected` : `Result ${resultText}: error detected` };
}
