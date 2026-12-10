/**
 * Bloom filters: a bit array of m bits and k hash functions. Adding a word sets k bits; a lookup
 * answers "definitely not in the set" or "possibly in the set" (false positives can happen,
 * false negatives cannot). The hashes are fixed (double hashing from FNV-1a and djb2) so every
 * run gives the same bits. Deterministic, no AI.
 */

export const BLOOM_LIMITS = { minBits: 8, maxBits: 128, minHashes: 1, maxHashes: 8, maxWords: 30, maxWordLength: 30 } as const;

export interface BloomInput {
  bits: number;
  hashes: number;
  added: string[];
  queries: string[];
}

export interface BloomWord {
  word: string;
  positions: number[];
}

export interface BloomQuery extends BloomWord {
  /** Every position was set. */
  possibly: boolean;
  /** The word was really added (so a "possibly" answer is a true positive). */
  member: boolean;
  /** Positions that were 0 (why the answer is "definitely not"). */
  zeros: number[];
}

export interface BloomResult {
  input: BloomInput;
  array: number[];
  added: BloomWord[];
  queries: BloomQuery[];
  setBits: number;
  /** Chance that a word never added still finds all k bits set, (1 − e^(−kn/m))^k. */
  falsePositiveRate: number;
  /** k that would minimise false positives for this m and n: (m/n) ln 2. */
  bestHashes: number;
  falsePositives: number;
  answer: string;
}

/** FNV-1a, 32-bit, over UTF-16 code units. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** djb2, 32-bit. */
function djb2(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) + s.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

/** Bit positions for a word: h_i = (h1 + i·h2) mod m, for i = 0 … k−1. */
export function bloomPositions(word: string, bits: number, hashes: number): number[] {
  const h1 = fnv1a(word);
  const h2 = (djb2(word) | 1) >>> 0;
  return Array.from({ length: hashes }, (_, i) => Number((BigInt(h1) + BigInt(i) * BigInt(h2)) % BigInt(bits)));
}

function words(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
}

export function parseBloom(bitsText: string, hashesText: string, addedText: string, queriesText: string): { values?: BloomInput; error?: string } {
  const m = Number(bitsText.trim());
  if (!Number.isInteger(m) || m < BLOOM_LIMITS.minBits || m > BLOOM_LIMITS.maxBits) return { error: `Use ${BLOOM_LIMITS.minBits} to ${BLOOM_LIMITS.maxBits} bits.` };
  const k = Number(hashesText.trim());
  if (!Number.isInteger(k) || k < BLOOM_LIMITS.minHashes || k > BLOOM_LIMITS.maxHashes) return { error: `Use ${BLOOM_LIMITS.minHashes} to ${BLOOM_LIMITS.maxHashes} hash functions.` };
  const added = words(addedText);
  const queries = words(queriesText);
  if (!added.length) return { error: 'Add at least one word to the set.' };
  if (added.length > BLOOM_LIMITS.maxWords || queries.length > BLOOM_LIMITS.maxWords) return { error: `Use at most ${BLOOM_LIMITS.maxWords} words in each list.` };
  const long = [...added, ...queries].find((w) => w.length > BLOOM_LIMITS.maxWordLength);
  if (long) return { error: `"${long.slice(0, 12)}…" is longer than ${BLOOM_LIMITS.maxWordLength} characters.` };
  return { values: { bits: m, hashes: k, added: [...new Set(added)], queries: [...new Set(queries)] } };
}

export function solveBloom(input: BloomInput): BloomResult {
  const { bits: m, hashes: k } = input;
  const array = new Array<number>(m).fill(0);
  const added = input.added.map((word) => {
    const positions = bloomPositions(word, m, k);
    for (const p of positions) array[p] = 1;
    return { word, positions };
  });
  const members = new Set(input.added);
  const queries = input.queries.map((word) => {
    const positions = bloomPositions(word, m, k);
    const zeros = [...new Set(positions.filter((p) => array[p] === 0))];
    return { word, positions, possibly: zeros.length === 0, member: members.has(word), zeros };
  });
  const n = input.added.length;
  const falsePositiveRate = (1 - Math.exp((-k * n) / m)) ** k;
  const bestHashes = (m / n) * Math.LN2;
  const falsePositives = queries.filter((q) => q.possibly && !q.member).length;
  const setBits = array.reduce((a, b) => a + b, 0);
  const answer = `${setBits} of ${m} bits set after adding ${n} word${n === 1 ? '' : 's'}; false-positive chance ≈ ${(falsePositiveRate * 100).toPrecision(3)}%.`;
  return { input, array, added, queries, setBits, falsePositiveRate, bestHashes, falsePositives, answer };
}

/** The verdict for one lookup, in words. */
export function bloomVerdict(q: BloomQuery): string {
  if (!q.possibly) return `${q.word}: definitely not in the set (${q.zeros.length === 1 ? `bit ${q.zeros[0]} is` : `bits ${q.zeros.join(', ')} are`} 0)`;
  return q.member ? `${q.word}: possibly in the set, and it really was added` : `${q.word}: possibly in the set, but it was never added (a false positive)`;
}
