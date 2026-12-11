/**
 * Expanding opcodes: instructions of a fixed length w with 3, 2, 1 or 0 address fields of a
 * bits each. Opcodes are handed out from the type with the most addresses down; every code
 * left unused at one level becomes 2^a codes at the next. Checks that the counts fit, finds
 * the most instructions of the last type, and gives the binary range of every type.
 * Deterministic, no AI.
 */

export const OPC_LIMITS = { maxWord: 64, maxAddr: 32 } as const;
export const OPC_TYPES = [3, 2, 1, 0] as const;
export type OpcAddresses = (typeof OPC_TYPES)[number];

export interface OpcInput {
  w: number;
  a: number;
  /** Instructions of each type, in the order 3, 2, 1, 0 addresses; null = as many as possible. */
  counts: (number | null)[];
}

export interface OpcLevel {
  addresses: OpcAddresses;
  /** Bits left for the opcode. */
  opcodeBits: number;
  /** Codes available at this level (2^opcodeBits at the top, then carried down). */
  available: bigint;
  used: bigint;
  /** First and last code of this type, in binary of opcodeBits bits (empty when none). */
  first: string;
  last: string;
  asked: number | null;
}

export interface OpcResult {
  input: OpcInput;
  levels: OpcLevel[];
  fits: boolean;
  /** Codes left unused at the last level. */
  spare: bigint;
  answer: string;
  lines: string[];
}

export const showOpc = (x: bigint | number): string => BigInt(x).toLocaleString('en-US');

const bin = (v: bigint, bits: number) => (bits === 0 ? '(none)' : v.toString(2).padStart(bits, '0'));

export function parseOpcodes(wText: string, aText: string, countTexts: string[]): { values?: OpcInput; error?: string } {
  const whole = (t: string, what: string): number | string => {
    const x = t.trim().replace(/,/g, '');
    if (x === '') return `Type ${what}.`;
    if (!/^\d+$/.test(x)) return `"${t.trim()}" is not a whole number (${what}).`;
    return Number(x);
  };
  const w = whole(wText, 'the instruction length in bits');
  if (typeof w === 'string') return { error: w };
  const a = whole(aText, 'the address field size in bits');
  if (typeof a === 'string') return { error: a };
  if (w < 1 || w > OPC_LIMITS.maxWord) return { error: `Use an instruction length from 1 to ${OPC_LIMITS.maxWord} bits.` };
  if (a < 1 || a > OPC_LIMITS.maxAddr) return { error: `Use an address field from 1 to ${OPC_LIMITS.maxAddr} bits.` };
  const counts: (number | null)[] = [];
  let blank = -1;
  for (let i = 0; i < OPC_TYPES.length; i++) {
    const k = OPC_TYPES[i]!;
    const t = (countTexts[i] ?? '').trim();
    if (t === '' || t === '?') {
      counts.push(null);
      if (blank < 0) blank = i;
      continue;
    }
    const x = whole(t, `the number of ${k}-address instructions`);
    if (typeof x === 'string') return { error: x };
    if (blank >= 0) return { error: `Only the last count can be left empty: fill in the ${OPC_TYPES[blank]}-address count, or leave the ${k}-address one empty too.` };
    counts.push(x);
  }
  // Empty counts after the first empty one are treated as 0: the space all goes to the first empty type.
  if (blank >= 0) for (let i = blank + 1; i < counts.length; i++) counts[i] = 0;
  const top = OPC_TYPES.findIndex((k, i) => counts[i] === null || counts[i]! > 0);
  if (top < 0) return { error: 'Give at least one instruction type a count above 0, or leave the last one empty.' };
  const k = OPC_TYPES[top]!;
  if (k * a >= w) return { error: `A ${k}-address instruction needs ${k} × ${a} = ${k * a} address bits, leaving no bits for the opcode in a ${w}-bit instruction.` };
  return { values: { w, a, counts } };
}

export function solveOpcodes(input: OpcInput): OpcResult {
  const { w, a, counts } = input;
  const levels: OpcLevel[] = [];
  let free = 0n;
  let start = 0n;
  let started = false;
  let fits = true;
  let overflow: { k: number; asked: number; available: bigint } | null = null;
  OPC_TYPES.forEach((k, i) => {
    const asked = counts[i] ?? null;
    // Once a type takes every code that is left, the types below it get none: leave them out.
    if (levels.some((l) => l.asked === null)) return;
    if (!started) {
      if (asked === 0) return;
      started = true;
      free = 1n << BigInt(w - k * a);
    } else {
      free *= 1n << BigInt(a);
      start *= 1n << BigInt(a);
    }
    const opcodeBits = w - k * a;
    const available = free;
    const used = asked === null ? available : BigInt(asked) <= available ? BigInt(asked) : available;
    if (asked !== null && BigInt(asked) > available && fits) {
      fits = false;
      overflow = { k, asked, available };
    }
    levels.push({ addresses: k, opcodeBits, available, used, first: used > 0n ? bin(start, opcodeBits) : '', last: used > 0n ? bin(start + used - 1n, opcodeBits) : '', asked });
    start += used;
    free -= used;
  });
  const spare = free;
  const s = showOpc;
  const lines = [`Each instruction has ${w} bits; an address field has ${a} bits.`];
  for (const l of levels) {
    const head = l === levels[0] ? `2^${l.opcodeBits} = ${s(l.available)} codes` : `the unused codes × 2^${a} = ${s(l.available)} codes`;
    const range = l.used === 1n ? `, code ${l.first}` : l.used > 0n ? `, codes ${l.first} to ${l.last}` : '';
    lines.push(`${l.addresses}-address: opcode ${w} − ${l.addresses} × ${a} = ${l.opcodeBits} bits, ${head}; ${l.asked === null ? `all ${s(l.used)} can be used` : `${s(l.used)} used`}${range}.`);
  }
  const blankLevel = levels.find((l) => l.asked === null);
  let answer: string;
  if (!fits) {
    const o = overflow as unknown as { k: number; asked: number; available: bigint };
    answer = `Does not fit: ${s(o.asked)} ${o.k}-address instructions are asked for, but only ${s(o.available)} codes are left.`;
    lines.push(answer);
  } else if (blankLevel) {
    answer = `At most ${s(blankLevel.used)} ${blankLevel.addresses}-address instructions.`;
  } else {
    answer = spare === 0n ? 'The instructions fit exactly; no codes are left over.' : `The instructions fit, with ${s(spare)} ${levels[levels.length - 1]!.addresses}-address code${spare === 1n ? '' : 's'} left over.`;
  }
  return { input, levels, fits, spare, answer, lines };
}
