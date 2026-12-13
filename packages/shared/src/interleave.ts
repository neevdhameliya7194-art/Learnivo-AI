/**
 * Memory interleaving: a memory of 2^a words built from M modules. Low-order interleaving puts
 * consecutive addresses in different modules (module = address mod M), high-order interleaving
 * fills one module before the next (module = address div words-per-module). A module is busy for
 * T cycles per access; the processor issues at most one request per cycle, in order, and waits
 * while the module it needs is busy. Deterministic, no AI.
 */

export const INTERLEAVE_LIMITS = { maxAccesses: 24, minBits: 3, maxBits: 16, maxTime: 20 } as const;
export const INTERLEAVE_MODULES = [2, 4, 8, 16] as const;

export type InterleaveKind = 'low' | 'high';

export interface InterleaveInput {
  modules: number;
  /** Address width in bits: the memory has 2^bits words. */
  bits: number;
  kind: InterleaveKind;
  /** Cycles a module is busy for one access. */
  time: number;
  addresses: number[];
}

export interface InterleaveAccess {
  address: number;
  binary: string;
  module: number;
  /** Word number inside the module. */
  word: number;
  start: number;
  end: number;
  /** Cycles spent waiting for a busy module. */
  waited: number;
  note: string;
}

export interface InterleaveResult {
  input: InterleaveInput;
  moduleBits: number;
  wordBits: number;
  wordsPerModule: number;
  /** e.g. "Address = word (4 bits) | module (2 bits)". */
  layout: string;
  accesses: InterleaveAccess[];
  total: number;
  /** n × T: the same accesses with one module. */
  single: number;
  speedup: number;
  conflicts: number;
  answer: string;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const sig = (v: number) => String(Number(v.toPrecision(4)));

export function parseInterleave(modulesText: string, bitsText: string, kind: InterleaveKind, timeText: string, addressText: string): { values?: InterleaveInput; error?: string } {
  const modules = Number(modulesText.trim());
  if (!(INTERLEAVE_MODULES as readonly number[]).includes(modules)) return { error: 'The number of modules must be 2, 4, 8 or 16.' };
  const bits = Number(bitsText.trim());
  if (!/^\d+$/.test(bitsText.trim()) || bits < INTERLEAVE_LIMITS.minBits || bits > INTERLEAVE_LIMITS.maxBits) return { error: `The address width must be a whole number of bits from ${INTERLEAVE_LIMITS.minBits} to ${INTERLEAVE_LIMITS.maxBits}.` };
  if (2 ** bits < 2 * modules) return { error: `${2 ** bits} words cannot fill ${modules} modules with at least 2 words each: use more address bits.` };
  const time = Number(timeText.trim());
  if (!/^\d+$/.test(timeText.trim()) || time < 1 || time > INTERLEAVE_LIMITS.maxTime) return { error: `The module access time must be a whole number of cycles from 1 to ${INTERLEAVE_LIMITS.maxTime}.` };
  const parts = addressText.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the addresses the processor reads, in order, like 0, 1, 2, 3.' };
  if (parts.length > INTERLEAVE_LIMITS.maxAccesses) return { error: `Use at most ${INTERLEAVE_LIMITS.maxAccesses} addresses.` };
  const addresses: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,6}$/.test(p) || Number(p) >= 2 ** bits) return { error: `"${p}" is not an address from 0 to ${2 ** bits - 1} (${bits} bits).` };
    addresses.push(Number(p));
  }
  return { values: { modules, bits, kind, time, addresses } };
}

/** Module and word inside the module for one address. */
export function interleaveMap(address: number, modules: number, bits: number, kind: InterleaveKind): { module: number; word: number } {
  const per = 2 ** bits / modules;
  return kind === 'low' ? { module: address % modules, word: Math.floor(address / modules) } : { module: Math.floor(address / per), word: address % per };
}

export function solveInterleave(input: InterleaveInput): InterleaveResult {
  const { modules, bits, kind, time, addresses } = input;
  const moduleBits = Math.log2(modules);
  const wordBits = bits - moduleBits;
  const wordsPerModule = 2 ** wordBits;
  const layout = kind === 'low' ? `Address = word in module (${wordBits} bits) | module (${moduleBits} bits, the lowest)` : `Address = module (${moduleBits} bits, the highest) | word in module (${wordBits} bits)`;
  const free = Array.from({ length: modules }, () => 0);
  const accesses: InterleaveAccess[] = [];
  let lastIssue = -1;
  for (const address of addresses) {
    const { module, word } = interleaveMap(address, modules, bits, kind);
    const earliest = lastIssue + 1;
    const start = Math.max(earliest, free[module]!);
    const waited = start - earliest;
    const end = start + time;
    free[module] = end;
    lastIssue = start;
    const where = kind === 'low' ? `${address} mod ${modules} = ${module}, word ${address} div ${modules} = ${word}` : `${address} div ${wordsPerModule} = ${module}, word ${address} mod ${wordsPerModule} = ${word}`;
    accesses.push({
      address,
      binary: address.toString(2).padStart(bits, '0'),
      module,
      word,
      start,
      end,
      waited,
      note: `Address ${address}: module ${where}. ${waited ? `Module ${module} is busy until cycle ${start}, so the request waits ${plural(waited, 'cycle')}` : 'The module is free'}; it starts at cycle ${start} and ends at ${end}.`,
    });
  }
  const total = Math.max(...accesses.map((a) => a.end));
  const single = addresses.length * time;
  const speedup = single / total;
  const conflicts = accesses.filter((a) => a.waited > 0).length;
  return {
    input,
    moduleBits,
    wordBits,
    wordsPerModule,
    layout,
    accesses,
    total,
    single,
    speedup,
    conflicts,
    answer: `${addresses.length} ${addresses.length === 1 ? 'access takes' : 'accesses take'} ${plural(total, 'cycle')} with ${kind}-order interleaving over ${modules} modules, against ${single} with one module: a speedup of ${sig(speedup)}. ${conflicts ? `${plural(conflicts, 'request')} waited for a busy module.` : 'No request waited for a busy module.'}`,
  };
}
