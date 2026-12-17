/**
 * Hamming distance and the minimum distance of a block code. The distance between two words is the
 * number of bit positions where they differ (the 1s in their XOR). A code with minimum distance
 * d_min detects every pattern of up to d_min − 1 bit errors and corrects up to t = ⌊(d_min − 1)/2⌋
 * by decoding a received word to the nearest codeword. The Hamming (sphere-packing) bound
 * M · Σ_{i=0..t} C(n, i) ≤ 2^n holds for every code; equality means a perfect code.
 * Deterministic, no AI.
 */

export const CODEDIST_LIMITS = { minWords: 2, maxWords: 12, maxLength: 16 } as const;

export interface CodeDistInput {
  words: string[];
  /** A received word to decode, or '' for none. */
  received: string;
}

export interface CodeDistPair {
  a: number;
  b: number;
  xor: string;
  distance: number;
}

export interface CodeDistResult {
  input: CodeDistInput;
  n: number;
  pairs: CodeDistPair[];
  /** Distance matrix, matrix[i][j]. */
  matrix: number[][];
  dmin: number;
  detect: number;
  correct: number;
  /** Σ_{i=0..t} C(n, i): words within distance t of one codeword. */
  sphere: number;
  /** M × sphere, against 2^n. */
  packed: number;
  perfect: boolean;
  rate: number;
  /** Distances from the received word to each codeword, or null if there is none. */
  toReceived: number[] | null;
  /** Index of the single nearest codeword, or null when there is no received word or a tie. */
  nearest: number | null;
  verdict: string | null;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showCodeDist = s4;

export function hammingDistance(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

const listAnd = (xs: string[]) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

const xorOf = (a: string, b: string) => [...a].map((ch, i) => (ch === b[i] ? '0' : '1')).join('');

function choose(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

export function parseCodeDist(words: string, received: string): { values?: CodeDistInput; error?: string } {
  const L = CODEDIST_LIMITS;
  const ws = words.split(/[\s,;]+/).filter(Boolean);
  if (ws.length < L.minWords) return { error: `Enter at least ${L.minWords} codewords, such as 00000, 01011, 10101, 11110.` };
  if (ws.length > L.maxWords) return { error: `Use at most ${L.maxWords} codewords.` };
  for (const w of ws) if (!/^[01]+$/.test(w)) return { error: `"${w}" is not a binary word: use only 0 and 1.` };
  const n = ws[0]!.length;
  if (n > L.maxLength) return { error: `Keep codewords to ${L.maxLength} bits or fewer.` };
  const bad = ws.find((w) => w.length !== n);
  if (bad) return { error: `Every codeword must have the same length: ${ws[0]} has ${n} bits but ${bad} has ${bad.length}.` };
  const seen = new Set<string>();
  for (const w of ws) {
    if (seen.has(w)) return { error: `${w} is listed twice. Codewords must be different.` };
    seen.add(w);
  }
  const r = received.trim();
  if (r !== '') {
    if (!/^[01]+$/.test(r)) return { error: 'The received word must use only 0 and 1 (or leave it empty).' };
    if (r.length !== n) return { error: `The received word must have ${n} bits, like the codewords.` };
  }
  return { values: { words: ws, received: r } };
}

export function solveCodeDist(input: CodeDistInput): CodeDistResult {
  const { words, received } = input;
  const M = words.length;
  const n = words[0]!.length;
  const matrix = words.map((a) => words.map((b) => hammingDistance(a, b)));
  const pairs: CodeDistPair[] = [];
  for (let a = 0; a < M; a++) for (let b = a + 1; b < M; b++) pairs.push({ a, b, xor: xorOf(words[a]!, words[b]!), distance: matrix[a]![b]! });
  const dmin = Math.min(...pairs.map((p) => p.distance));
  const detect = dmin - 1;
  const correct = Math.floor((dmin - 1) / 2);
  let sphere = 0;
  for (let i = 0; i <= correct; i++) sphere += choose(n, i);
  const packed = M * sphere;
  const perfect = packed === 2 ** n;
  const rate = Math.log2(M) / n;
  const closest = pairs.filter((p) => p.distance === dmin);

  let toReceived: number[] | null = null;
  let nearest: number | null = null;
  let verdict: string | null = null;
  if (received !== '') {
    toReceived = words.map((w) => hammingDistance(w, received));
    const best = Math.min(...toReceived);
    const at = toReceived.flatMap((d, i) => (d === best ? [i] : []));
    nearest = at.length === 1 ? at[0]! : null;
    if (best === 0) verdict = `${received} is codeword ${words[at[0]!]}: no error seen.`;
    else if (nearest === null) verdict = `${received} is not a codeword, so an error is detected; ${listAnd(at.map((i) => words[i]!))} are equally near (distance ${best}), so it cannot be corrected.`;
    else if (best <= correct) verdict = `${received} is not a codeword: error detected. The nearest codeword is ${words[nearest]} (distance ${best} ≤ t = ${correct}), so it is corrected to ${words[nearest]}.`;
    else verdict = `${received} is not a codeword: error detected. The nearest codeword is ${words[nearest]} at distance ${best}, more than t = ${correct}, so decoding to it may be wrong.`;
  }

  const lines = [
    `${M} codewords of n = ${n} bits; rate = log₂(${M}) ÷ ${n} = ${s4(rate)}`,
    `${pairs.length} pair${pairs.length === 1 ? '' : 's'}; the closest ${closest.length === 1 ? 'pair is' : 'pairs are'} ${closest.map((p) => `${words[p.a]} and ${words[p.b]}`).join(', ')} at distance ${dmin}`,
    `d_min = ${dmin}: detects up to d_min − 1 = ${detect} bit error${detect === 1 ? '' : 's'}`,
    `Corrects up to t = ⌊(d_min − 1) ÷ 2⌋ = ${correct} bit error${correct === 1 ? '' : 's'}`,
    correct === 0
      ? `Hamming bound with t = 0: ${M} ≤ 2^${n} = ${2 ** n}${perfect ? ' (every word is a codeword)' : ''}`
      : `Hamming bound: ${M} × (${Array.from({ length: correct + 1 }, (_, i) => `C(${n},${i})`).join(' + ')}) = ${M} × ${sphere} = ${packed} ≤ 2^${n} = ${2 ** n}${perfect ? ': equal, a perfect code' : ''}`,
  ];
  if (verdict && toReceived) lines.push(`Distances from ${received}: ${toReceived.map((d, i) => `${words[i]} → ${d}`).join(', ')}`);
  const answer = `d_min = ${dmin}: the code detects up to ${detect} and corrects up to ${correct} bit error${correct === 1 ? '' : 's'}.${verdict ? ` ${verdict}` : ''}`;
  return { input, n, pairs, matrix, dmin, detect, correct, sphere, packed, perfect, rate, toReceived, nearest, verdict, lines, answer };
}
