/**
 * Arithmetic coding: a whole message becomes one interval inside [0, 1). Each symbol keeps its
 * own slice of the current interval, and the code is the shortest binary fraction whose every
 * continuation stays inside the last one. Exact fractions (BigInt), so nothing is rounded while
 * coding. Deterministic, no AI.
 */

export const ARITHCODE_LIMITS = { maxMessage: 12, maxSymbols: 6, maxDecimals: 4 } as const;

export interface ArithCodeInput {
  message: string;
  symbols: string[];
  /** Whole-number weights; probability = weight / sum of the weights. */
  weights: number[];
}

export interface ArithCodeSlice {
  symbol: string;
  /** Slice of [0, 1) as fractions, for the picture. */
  from: number;
  to: number;
}

export interface ArithCodeRow {
  symbol: string;
  /** The interval before this symbol. */
  before: [string, string];
  low: string;
  high: string;
  width: string;
  note: string;
}

export interface ArithCodeDecodeRow {
  /** Where the code sits inside the current interval, 0 to 1. */
  position: string;
  symbol: string;
}

export interface ArithCodeResult {
  input: ArithCodeInput;
  slices: ArithCodeSlice[];
  rows: ArithCodeRow[];
  decode: ArithCodeDecodeRow[];
  low: string;
  high: string;
  width: string;
  widthValue: number;
  bits: string;
  bitsValue: string;
  /** −log2 of the width: the information in the message. */
  info: number;
  fixedBits: number;
  lines: string[];
  answer: string;
}

/** n/d as a decimal with at most `places` places, rounded half up, trailing zeros removed. */
export function arithCodeDecimal(n: bigint, d: bigint, places: number): string {
  const scale = BigInt(`1${'0'.repeat(places)}`);
  const scaled = (n * scale * 2n + d) / (2n * d);
  const digits = scaled.toString().padStart(places + 1, '0');
  const whole = digits.slice(0, digits.length - places);
  const rest = digits.slice(digits.length - places).replace(/0+$/, '');
  return rest ? `${whole}.${rest}` : whole;
}

export function parseArithCode(messageText: string, probText: string): { values?: ArithCodeInput; error?: string } {
  const message = messageText.trim();
  if (!message) return { error: 'Type a short message, such as BACA.' };
  if (!/^[A-Za-z0-9]+$/.test(message)) return { error: 'Use only letters and digits in the message, with no spaces.' };
  if (message.length > ARITHCODE_LIMITS.maxMessage) return { error: `Use at most ${ARITHCODE_LIMITS.maxMessage} symbols in the message.` };
  const parts = probText.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return { error: 'Give at least two symbols with their probabilities, such as A 0.5, B 0.25, C 0.25.' };
  if (parts.length > ARITHCODE_LIMITS.maxSymbols) return { error: `Use at most ${ARITHCODE_LIMITS.maxSymbols} different symbols.` };
  const symbols: string[] = [];
  const weights: number[] = [];
  for (const part of parts) {
    const m = /^([A-Za-z0-9])\s*[:=\s]\s*(\d{1,4}(?:\.\d+)?|\.\d+)$/.exec(part);
    if (!m) return { error: `"${part}" is not a symbol with a probability. Write each one like A 0.5.` };
    if (symbols.includes(m[1]!)) return { error: `${m[1]} is listed twice.` };
    if ((m[2]!.split('.')[1] ?? '').length > ARITHCODE_LIMITS.maxDecimals) return { error: `Use at most ${ARITHCODE_LIMITS.maxDecimals} decimal places in a probability.` };
    const w = Math.round(Number(m[2]) * 10 ** ARITHCODE_LIMITS.maxDecimals);
    if (w <= 0) return { error: `The probability of ${m[1]} must be more than 0.` };
    symbols.push(m[1]!);
    weights.push(w);
  }
  for (const ch of message) if (!symbols.includes(ch)) return { error: `${ch} is in the message but has no probability.` };
  let g = weights.reduce((a, b) => {
    while (b) [a, b] = [b, a % b];
    return a;
  });
  if (g < 1) g = 1;
  return { values: { message, symbols, weights: weights.map((w) => w / g) } };
}

export function solveArithCode(input: ArithCodeInput): ArithCodeResult {
  const { message, symbols, weights } = input;
  const total = weights.reduce((a, b) => a + b, 0);
  const starts = weights.map((_, i) => weights.slice(0, i).reduce((a, b) => a + b, 0));
  const slices = symbols.map((symbol, i) => ({ symbol, from: starts[i]! / total, to: (starts[i]! + weights[i]!) / total }));
  const T = BigInt(total);

  // The interval is [low/den, (low + width)/den).
  let low = 0n;
  let width = 1n;
  let den = 1n;
  const raw: { symbol: string; from: bigint; w: bigint; low: bigint; width: bigint; den: bigint; oldDen: bigint; i: number }[] = [];
  for (const symbol of message) {
    const i = symbols.indexOf(symbol);
    const from = low;
    const w = width;
    const oldDen = den;
    low = low * T + width * BigInt(starts[i]!);
    width *= BigInt(weights[i]!);
    den *= T;
    raw.push({ symbol, from, w, low, width, den, oldDen, i });
  }

  // The fewest bits k where a whole block [m/2^k, (m + 1)/2^k) fits inside the interval.
  let k = 1;
  let m = 0n;
  for (; ; k++) {
    const two = 1n << BigInt(k);
    m = (low * two + den - 1n) / den;
    if ((m + 1n) * den <= (low + width) * two) break;
  }
  const bits = m.toString(2).padStart(k, '0');
  const two = 1n << BigInt(k);

  const widthValue = message.split('').reduce((p, ch) => p * (weights[symbols.indexOf(ch)]! / total), 1);
  const info = -Math.log2(widthValue);
  const placesFor = (n: number) => Math.min(24, Math.max(4, Math.ceil(-Math.log10(n)) + 4));
  let running = 1;
  let prev: [string, string] = ['0', '1'];
  const rows: ArithCodeRow[] = raw.map((x) => {
    const p = weights[x.i]! / total;
    running *= p;
    const places = placesFor(running);
    const lowText = arithCodeDecimal(x.low, x.den, places);
    const highText = arithCodeDecimal(x.low + x.width, x.den, places);
    const widthText = arithCodeDecimal(x.width, x.den, places);
    const before = prev;
    prev = [lowText, highText];
    const slice = `[${arithCodeDecimal(BigInt(starts[x.i]!), T, 4)}, ${arithCodeDecimal(BigInt(starts[x.i]! + weights[x.i]!), T, 4)})`;
    return { symbol: x.symbol, before, low: lowText, high: highText, width: widthText, note: `${x.symbol} owns ${slice} of the current interval [${before[0]}, ${before[1]}), so keep [${lowText}, ${highText}), width ${widthText}.` };
  });

  // Decode the code value again with the same slices.
  const decode: ArithCodeDecodeRow[] = [];
  let num = m;
  let dd = two;
  for (let i = 0; i < message.length; i++) {
    const at = symbols.findIndex((_, j) => num * T < BigInt(starts[j]! + weights[j]!) * dd);
    decode.push({ position: arithCodeDecimal(num, dd, 4), symbol: symbols[at]! });
    num = num * T - BigInt(starts[at]!) * dd;
    dd *= BigInt(weights[at]!);
  }

  const fixedBits = message.length * Math.ceil(Math.log2(symbols.length));
  const end = rows.at(-1)!;
  const bitsValue = arithCodeDecimal(m, two, Math.max(4, k));
  const infoText = String(Number(info.toPrecision(4)));
  const plural = (n: number) => `${n} bit${n === 1 ? '' : 's'}`;
  return {
    input,
    slices,
    rows,
    decode,
    low: end.low,
    high: end.high,
    width: end.width,
    widthValue,
    bits,
    bitsValue,
    info,
    fixedBits,
    lines: [
      `The final width is the product of the probabilities: ${end.width}.`,
      `Information in the message: −log2(width) = ${infoText} bits. The code uses ${k}, and never needs more than 2 extra bits for the whole message.`,
      `Every continuation of 0.${bits} in binary stays inside the interval, so it is safe to send more data after it.`,
      `A fixed-length code for ${symbols.length} symbols would use ${message.length} × ${fixedBits / message.length} = ${plural(fixedBits)}.`,
    ],
    answer: `${message} becomes the interval [${end.low}, ${end.high}). Its code is ${bits} (${plural(k)}), which is ${bitsValue}.`,
  };
}
