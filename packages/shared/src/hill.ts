/**
 * The Hill cipher: letters A = 0 … Z = 25 are taken n at a time (n = 2 or 3) and multiplied by an
 * n × n key matrix mod 26. Column vectors give C = K·P; row vectors give C = P·K (the same as the
 * column form with the key transposed). Decryption uses K⁻¹ = (det K)⁻¹ · adj K mod 26, which
 * exists only when det K shares no factor with 26. Deterministic, no AI.
 */

export const HILL_LIMITS = { maxLetters: 60, maxEntry: 999 } as const;

export type HillMode = 'encrypt' | 'decrypt';
export type HillOrder = 'column' | 'row';

export interface HillInput {
  key: number[][];
  text: string;
  mode: HillMode;
  order: HillOrder;
  pad: string;
}

export interface HillBlock {
  /** Letters going in. */
  inText: string;
  inNums: number[];
  /** Sums before reducing mod 26. */
  sums: number[];
  outNums: number[];
  outText: string;
}

export interface HillResult {
  input: HillInput;
  n: number;
  /** The key reduced mod 26. */
  key: number[][];
  det: number;
  detMod: number;
  detInv: number;
  adj: number[][];
  inverse: number[][];
  /** The matrix actually applied to each column vector (K, Kᵀ, K⁻¹ or (K⁻¹)ᵀ). */
  used: number[][];
  letters: string;
  padded: number;
  blocks: HillBlock[];
  output: string;
  /** Running the other way on the output gives back the (padded) input. */
  roundTrip: boolean;
  lines: string[];
  answer: string;
}

const mod = (a: number, m = 26) => ((a % m) + m) % m;
const A = 'A'.charCodeAt(0);
const letter = (v: number) => String.fromCharCode(A + v);

export function showHill(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const s = Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)));
  return s.replace(/^-/, '−');
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

/** The inverse of a mod 26, or 0 when there is none. */
export function hillInverseMod(a: number): number {
  const x = mod(a);
  for (let i = 1; i < 26; i++) if ((x * i) % 26 === 1) return i;
  return 0;
}

export function hillDet(m: number[][]): number {
  if (m.length === 2) return m[0]![0]! * m[1]![1]! - m[0]![1]! * m[1]![0]!;
  const [a, b, c] = m[0]!;
  const [d, e, f] = m[1]!;
  const [g, h, i] = m[2]!;
  return a! * (e! * i! - f! * h!) - b! * (d! * i! - f! * g!) + c! * (d! * h! - e! * g!);
}

/** The adjugate (transpose of the cofactor matrix), not reduced. */
export function hillAdj(m: number[][]): number[][] {
  if (m.length === 2) {
    const [[a, b], [c, d]] = m as [[number, number], [number, number]];
    return [
      [d, -b],
      [-c, a],
    ];
  }
  const n = 3;
  const out = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const minor = m.filter((_, r) => r !== i).map((row) => row.filter((_, c) => c !== j));
      out[j]![i] = ((i + j) % 2 ? -1 : 1) * hillDet(minor);
    }
  return out;
}

const transpose = (m: number[][]) => m[0]!.map((_, j) => m.map((row) => row[j]!));
const showMatrix = (m: number[][]) => `[${m.map((row) => row.map(showHill).join(' ')).join('; ')}]`;

export function parseHill(keyText: string, text: string, mode: HillMode, order: HillOrder, padText: string): { values?: HillInput; error?: string } {
  const rows = keyText
    .trim()
    .split(/\s*[;/\n]\s*/)
    .filter(Boolean)
    .map((r) => r.split(/[\s,]+/).filter(Boolean));
  if (!rows.length) return { error: 'Type the key matrix row by row, such as 3 3; 2 5.' };
  const key: number[][] = [];
  for (const row of rows) {
    const nums: number[] = [];
    for (const t of row) {
      const v = Number(t.replace(/[−–]/g, '-'));
      if (!/^[−–-]?\d+$/.test(t) || !Number.isInteger(v)) return { error: `"${t}" in the key is not a whole number.` };
      if (Math.abs(v) > HILL_LIMITS.maxEntry) return { error: `Keep key entries between −${HILL_LIMITS.maxEntry} and ${HILL_LIMITS.maxEntry}.` };
      nums.push(v);
    }
    key.push(nums);
  }
  const n = key.length;
  if ((n !== 2 && n !== 3) || key.some((r) => r.length !== n)) return { error: 'The key must be square, 2 × 2 or 3 × 3, with rows separated by ; such as 3 3; 2 5.' };
  const reduced = key.map((r) => r.map((v) => mod(v)));
  const d = mod(hillDet(reduced));
  if (gcd(d, 26) !== 1)
    return { error: `This key cannot be undone: det K ≡ ${d} (mod 26) shares a factor with 26, so K has no inverse. Pick a key whose determinant is odd and not a multiple of 13.` };
  const letters = text.toUpperCase().replace(/[^A-Z]/g, '');
  if (!letters) return { error: 'Type a message with at least one letter A–Z.' };
  if (letters.length > HILL_LIMITS.maxLetters) return { error: `Use at most ${HILL_LIMITS.maxLetters} letters.` };
  if (mode === 'decrypt' && letters.length % n) return { error: `To decrypt, the ciphertext needs a multiple of ${n} letters; it has ${letters.length}.` };
  const pad = padText.trim().toUpperCase();
  if (!/^[A-Z]$/.test(pad)) return { error: 'The padding letter must be one letter A–Z.' };
  return { values: { key, text: letters, mode, order, pad } };
}

function apply(m: number[][], letters: string): HillBlock[] {
  const n = m.length;
  const blocks: HillBlock[] = [];
  for (let s = 0; s < letters.length; s += n) {
    const inText = letters.slice(s, s + n);
    const inNums = [...inText].map((ch) => ch.charCodeAt(0) - A);
    const sums = m.map((row) => row.reduce((acc, v, j) => acc + v * inNums[j]!, 0));
    const outNums = sums.map((v) => mod(v));
    blocks.push({ inText, inNums, sums, outNums, outText: outNums.map(letter).join('') });
  }
  return blocks;
}

export function solveHill(input: HillInput): HillResult {
  const { mode, order, pad } = input;
  const key = input.key.map((r) => r.map((v) => mod(v)));
  const n = key.length;
  const det = hillDet(key);
  const detMod = mod(det);
  const detInv = hillInverseMod(detMod);
  const adj = hillAdj(key);
  const inverse = adj.map((r) => r.map((v) => mod(detInv * v)));
  const forward = order === 'column' ? key : transpose(key);
  const backward = order === 'column' ? inverse : transpose(inverse);
  const used = mode === 'encrypt' ? forward : backward;
  const extra = mode === 'encrypt' ? (n - (input.text.length % n)) % n : 0;
  const letters = input.text + pad.repeat(extra);
  const blocks = apply(used, letters);
  const output = blocks.map((b) => b.outText).join('');
  const back = apply(mode === 'encrypt' ? backward : forward, output)
    .map((b) => b.outText)
    .join('');
  const roundTrip = back === letters;

  const rule = order === 'column' ? (mode === 'encrypt' ? 'C = K·P' : 'P = K⁻¹·C') : mode === 'encrypt' ? 'C = P·K' : 'P = C·K⁻¹';
  const lines: string[] = [];
  lines.push(`Key K (mod 26) = ${showMatrix(key)}; letters A = 0, B = 1, …, Z = 25, taken ${n} at a time; ${rule} (mod 26) with ${order === 'column' ? 'column' : 'row'} vectors.`);
  lines.push(`det K = ${showHill(det)} ≡ ${detMod} (mod 26), and ${detMod}⁻¹ ≡ ${detInv} because ${detMod} × ${detInv} = ${detMod * detInv} ≡ 1 (mod 26).`);
  lines.push(`adj K = ${showMatrix(adj)}, so K⁻¹ = ${detInv} × adj K ≡ ${showMatrix(inverse)} (mod 26).`);
  if (extra) lines.push(`${input.text.length} letters do not fill the last block of ${n}, so ${extra === 1 ? 'one' : 'two'} padding ${pad} ${extra === 1 ? 'is' : 'are'} added: ${letters}.`);
  const b0 = blocks[0]!;
  const what = mode === 'encrypt' ? 'Plaintext' : 'Ciphertext';
  lines.push(
    `First block ${b0.inText} = (${b0.inNums.join(', ')}): ${used
      .map((row, i) => `${row.map((v, j) => `${v}×${b0.inNums[j]}`).join(' + ')} = ${b0.sums[i]} ≡ ${b0.outNums[i]}`)
      .join('; ')}, giving ${b0.outText}.`,
  );
  lines.push(`${what} ${letters} → ${mode === 'encrypt' ? 'ciphertext' : 'plaintext'} ${output} (${blocks.length} block${blocks.length === 1 ? '' : 's'}).`);
  lines.push(
    roundTrip
      ? `Check: ${mode === 'encrypt' ? 'decrypting' : 'encrypting'} ${output} gives back ${letters}.`
      : `Check failed: running the other way gives ${back}, not ${letters}.`,
  );

  const size = `${n} × ${n}`;
  const answer =
    mode === 'encrypt'
      ? `${input.text} encrypts to ${output} with this ${size} key${extra ? ` (padded with ${pad})` : ''}.`
      : `${input.text} decrypts to ${output} with K⁻¹ = ${showMatrix(inverse)}.`;
  return { input, n, key, det, detMod, detInv, adj, inverse, used, letters, padded: extra, blocks, output, roundTrip, lines, answer };
}
