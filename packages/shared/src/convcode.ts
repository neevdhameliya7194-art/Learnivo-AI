/**
 * Convolutional code with Viterbi decoding: a shift register turns every message bit into two or
 * three sent bits; the decoder walks the trellis and keeps, for every state, the path that disagrees
 * with the received bits in the fewest places (hard decisions). Deterministic, no AI.
 */
export interface ConvCodeInput {
  message: number[];
  /** Generators as numbers; the highest of K bits taps the newest message bit. */
  gens: number[];
  /** Positions of the bits that arrive wrong, counted from 1. */
  flips: number[];
}

export interface ConvCodeNode {
  /** Fewest wrong bits on any path to this state, or null when the state cannot be reached. */
  metric: number | null;
  from: number;
  bit: number;
  /** The losing branch into the state, if there is one. */
  other: { from: number; metric: number } | null;
}

export interface ConvCodeResult {
  input: ConvCodeInput;
  /** Constraint length, number of states, and sent bits for each message bit. */
  K: number;
  states: number;
  n: number;
  /** Message followed by the zeros that empty the register. */
  bits: number[];
  sent: string[];
  received: string[];
  columns: ConvCodeNode[][];
  /** State after every step on the winning path, starting with 0. */
  path: number[];
  decoded: number[];
  metric: number;
  wrong: number;
  freeDistance: number;
  corrects: number;
  notes: string[];
  lines: string[];
  answer: string;
}

const parity = (x: number) => {
  let p = 0;
  for (; x; x &= x - 1) p ^= 1;
  return p;
};
const polyGcd = (a: number, b: number): number => {
  while (b) {
    while (a && 32 - Math.clz32(a) >= 32 - Math.clz32(b)) a ^= b << (Math.clz32(b) - Math.clz32(a));
    [a, b] = [b, a];
  }
  return a;
};
const distance = (a: string, b: string) => [...a].filter((ch, i) => ch !== b[i]).length;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const convStateName = (s: number, K: number) => s.toString(2).padStart(K - 1, '0');

/** One step of the encoder: the state holds the last K − 1 bits, newest first. */
export function convStep(state: number, bit: number, gens: number[], K: number): { next: number; out: string } {
  const register = (bit << (K - 1)) | state;
  return { next: register >> 1, out: gens.map((g) => parity(register & g)).join('') };
}

/** Fewest ones on any path that leaves state 0 and comes back to it. */
export function convFreeDistance(gens: number[], K: number): number {
  const start = convStep(0, 1, gens, K);
  const best = Array<number>(1 << (K - 1)).fill(Infinity);
  best[start.next] = distance(start.out, '0'.repeat(gens.length));
  for (let round = 0; round < best.length * best.length; round++)
    for (let s = 1; s < best.length; s++)
      for (const bit of [0, 1]) {
        const { next, out } = convStep(s, bit, gens, K);
        best[next] = Math.min(best[next]!, best[s]! + distance(out, '0'.repeat(gens.length)));
      }
  return best[0]!;
}

export function parseConvCode(messageText: string, gensText: string, flipsText: string): { values?: ConvCodeInput; error?: string } {
  const msg = messageText.replace(/[\s,]+/g, '');
  if (!/^[01]{1,8}$/.test(msg)) return { error: 'The message must be 1 to 8 bits, each 0 or 1.' };
  const g = gensText.split(/[\s,]+/).filter(Boolean);
  if (g.length < 2 || g.length > 3 || g.some((t) => !/^[0-7]{1,2}$/.test(t))) return { error: 'Write two or three generators in octal, such as 7 5.' };
  const gens = g.map((t) => parseInt(t, 8));
  if (gens.some((x) => x === 0)) return { error: 'A generator of 0 would always send 0.' };
  const K = 32 - Math.clz32(Math.max(...gens));
  if (K < 2 || K > 4) return { error: 'The largest generator must be between 2 and 17 in octal (2 to 4 bits).' };
  if (gens.reduce(polyGcd) !== 1) return { error: 'These generators share a common factor, so a few channel errors could spoil the message without end. Try 7 5.' };
  const total = (msg.length + K - 1) * gens.length;
  const flips = flipsText.split(/[\s,]+/).filter(Boolean).map(Number);
  if (flips.some((p) => !Number.isInteger(p) || p < 1 || p > total)) return { error: `The wrong positions must be whole numbers from 1 to ${total}, the number of bits sent.` };
  return { values: { message: [...msg].map(Number), gens, flips: [...new Set(flips)].sort((a, b) => a - b) } };
}

export function solveConvCode(input: ConvCodeInput): ConvCodeResult {
  const { message, gens, flips } = input;
  const K = 32 - Math.clz32(Math.max(...gens));
  const n = gens.length;
  const states = 1 << (K - 1);
  const bits = [...message, ...Array<number>(K - 1).fill(0)];
  const name = (s: number) => convStateName(s, K);
  let state = 0;
  const sent = bits.map((b) => {
    const step = convStep(state, b, gens, K);
    state = step.next;
    return step.out;
  });
  const received = sent.map((g, t) => [...g].map((ch, i) => (flips.includes(t * n + i + 1) ? String(1 - Number(ch)) : ch)).join(''));

  const columns: ConvCodeNode[][] = [Array.from({ length: states }, (_, s) => ({ metric: s ? null : 0, from: 0, bit: 0, other: null }))];
  received.forEach((group, t) => {
    const before = columns[t]!;
    const now: ConvCodeNode[] = Array.from({ length: states }, () => ({ metric: null, from: 0, bit: 0, other: null }));
    for (let s = 0; s < states; s++) {
      if (before[s]!.metric === null) continue;
      // The tail is known to be zeros, so only the 0 branch is left there.
      for (const bit of t < message.length ? [0, 1] : [0]) {
        const { next, out } = convStep(s, bit, gens, K);
        const metric = before[s]!.metric! + distance(out, group);
        const cell = now[next]!;
        if (cell.metric === null) now[next] = { metric, from: s, bit, other: null };
        else if (metric < cell.metric) now[next] = { metric, from: s, bit, other: { from: cell.from, metric: cell.metric } };
        else now[next] = { ...cell, other: { from: s, metric } };
      }
    }
    columns.push(now);
  });

  const path = [0];
  const all: number[] = [];
  for (let t = bits.length; t > 0; t--) {
    const cell = columns[t]![path[0]!]!;
    all.unshift(cell.bit);
    path.unshift(cell.from);
  }
  const decoded = all.slice(0, message.length);
  const metric = columns[bits.length]![0]!.metric!;
  const wrong = decoded.filter((b, i) => b !== message[i]).length;
  const freeDistance = convFreeDistance(gens, K);
  const corrects = Math.floor((freeDistance - 1) / 2);

  const notes = [`Before the first bit the register is empty, so the only possible state is ${name(0)} with 0 wrong bits.`];
  received.forEach((group, t) => {
    const cells = columns[t + 1]!.map((x, s) => ({ x, s })).filter(({ x }) => x.metric !== null);
    const met = cells.find(({ x }) => x.other);
    notes.push(
      `Step ${t + 1}: ${group} arrives. Fewest wrong bits so far: ${cells.map(({ x, s }) => `${name(s)} has ${x.metric}`).join(', ')}.${
        met ? ` Into ${name(met.s)}: ${met.x.metric} from ${name(met.x.from)} against ${met.x.other!.metric} from ${name(met.x.other!.from)}, so ${met.x.metric === met.x.other!.metric ? 'it is a tie and the first is kept' : 'the first is kept'}.` : ''
      }`,
    );
  });
  notes.push(`Walk back from the last state ${name(0)} along the kept branches: ${path.map(name).join(' → ')}. The bits on this path are ${all.join('')}; the last ${K - 1} only emptied the register.`);

  return {
    input,
    K,
    states,
    n,
    bits,
    sent,
    received,
    columns,
    path,
    decoded,
    metric,
    wrong,
    freeDistance,
    corrects,
    notes,
    lines: [
      `K = ${K}: each group of ${n} sent bits depends on the newest bit and the ${K - 1} before ${K === 2 ? 'it' : 'them'}, so there are 2^${K - 1} = ${states} states.`,
      ...gens.map((g, i) => `Generator ${g.toString(8)} is ${g.toString(2).padStart(K, '0')} in binary. Sent bit ${i + 1} of each group is the XOR of ${Array.from({ length: K }, (_, k) => k).filter((k) => (g >> (K - 1 - k)) & 1).map((k) => (k === 0 ? 'the newest bit' : k === 1 ? 'the one before' : `the one ${k} before`)).join(', ')}.`),
      `Message ${message.join('')} plus ${plural(K - 1, 'zero')} to empty the register: sent ${sent.join(' ')}.`,
      `Received ${received.join(' ')}, with ${plural(flips.length, 'wrong bit')}.`,
      `Rate: ${message.length} message ${message.length === 1 ? 'bit' : 'bits'} in ${bits.length * n} sent bits. For a long message this comes close to 1/${n}.`,
      `Free distance ${freeDistance}: two different paths differ in at least ${freeDistance} bits, so any ${corrects === 1 ? 'single wrong bit' : `${corrects} wrong bits`} can be corrected. More can be too, if they are far apart.`,
    ],
    answer:
      wrong === 0
        ? `Decoded ${decoded.join('')}, which is the message. ${flips.length ? `The decoder repaired ${plural(flips.length, 'wrong bit')}.` : 'Nothing was damaged on the way.'}`
        : `Decoded ${decoded.join('')} instead of ${message.join('')}. ${plural(flips.length, 'wrong bit')} ${flips.length === 1 ? 'was' : 'were'} too many here: this path disagrees in only ${metric}.`,
  };
}
