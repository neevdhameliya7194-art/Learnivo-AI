/**
 * Simplified DES (S-DES, Schaefer 1996): an 8-bit block and a 10-bit key through two Feistel
 * rounds, with the same parts as DES (initial permutation, expansion, S-boxes, P4, key schedule).
 * Every intermediate value is kept, so it can be checked by hand. Also the avalanche effect of
 * each input bit, and how many of the 1,024 keys fit one known pair. For teaching only: it is not
 * a secure cipher. Deterministic, no AI.
 */

const P10 = [3, 5, 2, 7, 4, 10, 1, 9, 8, 6];
const P8 = [6, 3, 7, 4, 8, 5, 10, 9];
const IP = [2, 6, 3, 1, 4, 8, 5, 7];
const IP_INV = [4, 1, 3, 5, 7, 2, 8, 6];
const EP = [4, 1, 2, 3, 2, 3, 4, 1];
const P4 = [2, 4, 3, 1];
const S0 = [
  [1, 0, 3, 2],
  [3, 2, 1, 0],
  [0, 2, 1, 3],
  [3, 1, 3, 2],
];
const S1 = [
  [0, 1, 2, 3],
  [2, 0, 1, 3],
  [3, 0, 1, 0],
  [2, 1, 0, 3],
];

export const SDES_TABLES = { P10, P8, IP, IP_INV, EP, P4, S0, S1 } as const;

export interface SdesInput {
  /** 10 bits. */
  key: string;
  /** 8 bits. */
  block: string;
  decrypt: boolean;
}

export interface SdesRound {
  /** The round key used, and its name in the key schedule. */
  key: string;
  keyName: 'K1' | 'K2';
  left: string;
  right: string;
  expanded: string;
  mixed: string;
  /** Row and column looked up in S0 and S1, and the 2-bit values found. */
  s0: { row: number; col: number; out: string };
  s1: { row: number; col: number; out: string };
  /** P4 of the two S-box outputs: the value of the round function. */
  f: string;
  /** left XOR f. */
  newLeft: string;
}

export interface SdesStep {
  title: string;
  bits: string;
  note: string;
}

export interface SdesResult {
  input: SdesInput;
  p10: string;
  shift1: string;
  shift3: string;
  k1: string;
  k2: string;
  ip: string;
  rounds: [SdesRound, SdesRound];
  output: string;
  steps: SdesStep[];
  /** Output bits that change when input bit i (or key bit i) is flipped. */
  avalancheBlock: number[];
  avalancheKey: number[];
  /** Keys out of 1,024 that turn this input into this output. */
  keysThatFit: number;
  answer: string;
}

const permute = (bits: string, table: readonly number[]) => table.map((i) => bits[i - 1]!).join('');
const xor = (a: string, b: string) => [...a].map((x, i) => (x === b[i] ? '0' : '1')).join('');
const rot = (b: string, n: number) => b.slice(n) + b.slice(0, n);
const flip = (b: string, i: number) => b.slice(0, i) + (b[i] === '1' ? '0' : '1') + b.slice(i + 1);
const two = (v: number) => v.toString(2).padStart(2, '0');

function look(box: readonly (readonly number[])[], nib: string) {
  const row = parseInt(nib[0]! + nib[3]!, 2);
  const col = parseInt(nib[1]! + nib[2]!, 2);
  return { row, col, out: two(box[row]![col]!) };
}

export function sdesKeys(key: string) {
  const p10 = permute(key, P10);
  const shift1 = rot(p10.slice(0, 5), 1) + rot(p10.slice(5), 1);
  const shift3 = rot(shift1.slice(0, 5), 2) + rot(shift1.slice(5), 2);
  return { p10, shift1, shift3, k1: permute(shift1, P8), k2: permute(shift3, P8) };
}

function round(left: string, right: string, key: string, keyName: 'K1' | 'K2'): SdesRound {
  const expanded = permute(right, EP);
  const mixed = xor(expanded, key);
  const s0 = look(S0, mixed.slice(0, 4));
  const s1 = look(S1, mixed.slice(4));
  const f = permute(s0.out + s1.out, P4);
  return { key, keyName, left, right, expanded, mixed, s0, s1, f, newLeft: xor(left, f) };
}

/** Just the output, without the working. */
export function sdesCrypt(block: string, key: string, decrypt = false): string {
  const { k1, k2 } = sdesKeys(key);
  const ip = permute(block, IP);
  const a = round(ip.slice(0, 4), ip.slice(4), decrypt ? k2 : k1, 'K1');
  const b = round(a.right, a.newLeft, decrypt ? k1 : k2, 'K2');
  return permute(b.newLeft + b.right, IP_INV);
}

export function parseSdes(keyText: string, blockText: string, decrypt: boolean): { values?: SdesInput; error?: string } {
  const key = keyText.replace(/\s+/g, '');
  const block = blockText.replace(/\s+/g, '');
  if (!/^[01]*$/.test(key)) return { error: 'The key uses only the digits 0 and 1.' };
  if (key.length !== 10) return { error: `The key needs exactly 10 bits; this one has ${key.length}.` };
  if (!/^[01]*$/.test(block)) return { error: 'The block uses only the digits 0 and 1.' };
  if (block.length !== 8) return { error: `The block needs exactly 8 bits; this one has ${block.length}.` };
  return { values: { key, block, decrypt } };
}

export function solveSdes(input: SdesInput): SdesResult {
  const { key, block, decrypt } = input;
  const ks = sdesKeys(key);
  const ip = permute(block, IP);
  const order: ['K1' | 'K2', 'K1' | 'K2'] = decrypt ? ['K2', 'K1'] : ['K1', 'K2'];
  const kOf = (n: 'K1' | 'K2') => (n === 'K1' ? ks.k1 : ks.k2);
  const r1 = round(ip.slice(0, 4), ip.slice(4), kOf(order[0]), order[0]);
  // The halves swap between the rounds, but not after the second one.
  const r2 = round(r1.right, r1.newLeft, kOf(order[1]), order[1]);
  const output = permute(r2.newLeft + r2.right, IP_INV);

  const steps: SdesStep[] = [
    { title: 'P10 of the key', bits: ks.p10, note: `Reorder the key ${key} by P10 (${P10.join(' ')}): ${ks.p10}.` },
    { title: 'K1', bits: ks.k1, note: `Rotate each half of 5 bits left by 1: ${ks.shift1}. P8 picks 8 of the bits: K1 = ${ks.k1}.` },
    { title: 'K2', bits: ks.k2, note: `Rotate each half left by 2 more: ${ks.shift3}. P8 again: K2 = ${ks.k2}.` },
    { title: 'IP', bits: ip, note: `The initial permutation reorders the block ${block}: ${ip}. Left half ${ip.slice(0, 4)}, right half ${ip.slice(4)}.` },
  ];
  for (const [i, r] of [r1, r2].entries()) {
    const n = i + 1;
    steps.push(
      { title: `Round ${n}: expand and mix`, bits: r.mixed, note: `Round ${n}: expand the right half ${r.right} to ${r.expanded}, then XOR with ${r.keyName} = ${r.key}: ${r.mixed}.` },
      {
        title: `Round ${n}: S-boxes`,
        bits: r.f,
        note: `Round ${n}: ${r.mixed.slice(0, 4)} is row ${r.s0.row}, column ${r.s0.col} of S0: ${r.s0.out}. ${r.mixed.slice(4)} is row ${r.s1.row}, column ${r.s1.col} of S1: ${r.s1.out}. P4 reorders ${r.s0.out + r.s1.out} to ${r.f}.`,
      },
      {
        title: `Round ${n}: new left half`,
        bits: r.newLeft + r.right,
        note: `Round ${n}: left half ${r.left} XOR ${r.f} = ${r.newLeft}; the right half ${r.right} is unchanged. ${i === 0 ? `Now swap the halves: ${r.right} ${r.newLeft}.` : 'No swap after the last round.'}`,
      },
    );
  }
  steps.push({ title: 'Inverse IP', bits: output, note: `The inverse of the initial permutation turns ${r2.newLeft + r2.right} into the ${decrypt ? 'plaintext' : 'ciphertext'} ${output}.` });

  const diff = (o: string) => [...o].filter((x, i) => x !== output[i]).length;
  let keysThatFit = 0;
  for (let k = 0; k < 1024; k++) if (sdesCrypt(block, k.toString(2).padStart(10, '0'), decrypt) === output) keysThatFit++;
  return {
    input,
    ...ks,
    ip,
    rounds: [r1, r2],
    output,
    steps,
    avalancheBlock: [...block].map((_, i) => diff(sdesCrypt(flip(block, i), key, decrypt))),
    avalancheKey: [...key].map((_, i) => diff(sdesCrypt(block, flip(key, i), decrypt))),
    keysThatFit,
    answer: `${decrypt ? 'Ciphertext' : 'Plaintext'} ${block} with key ${key} gives ${decrypt ? 'plaintext' : 'ciphertext'} ${output}. Round keys: K1 = ${ks.k1}, K2 = ${ks.k2}.`,
  };
}
