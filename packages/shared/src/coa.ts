/**
 * Computer-organisation lab: Booth's multiplication with the registers after every step, and
 * cache mapping (how an address splits into tag, index and offset, and a hit/miss run for direct,
 * set-associative and fully associative caches). On the device; no AI.
 */

export const COA_LIMITS = { minBits: 2, maxBits: 16, accesses: 60, maxAddressBits: 48 } as const;

const bin = (v: number, n: number) => v.toString(2).padStart(n, '0');

/** Fewest bits in which both values fit as two's complement and the multiplicand can be negated. */
export function boothBits(m: number, q: number): number {
  for (let n = COA_LIMITS.minBits; n <= COA_LIMITS.maxBits; n++) {
    const lo = -(2 ** (n - 1));
    const hi = 2 ** (n - 1) - 1;
    if (m > lo && m <= hi && q >= lo && q <= hi) return n;
  }
  return COA_LIMITS.maxBits;
}

export function checkBooth(m: number, q: number, n: number): string | null {
  if (!Number.isInteger(m) || !Number.isInteger(q)) return 'The multiplicand and the multiplier must be whole numbers (they can be negative).';
  if (!Number.isInteger(n) || n < COA_LIMITS.minBits || n > COA_LIMITS.maxBits) return `The number of bits must be from ${COA_LIMITS.minBits} to ${COA_LIMITS.maxBits}.`;
  const lo = -(2 ** (n - 1));
  const hi = 2 ** (n - 1) - 1;
  if (m < lo || m > hi || q < lo || q > hi) return `With ${n} bits, two's complement holds ${lo} to ${hi}. Use more bits for ${m < lo || m > hi ? m : q}.`;
  if (m === lo) return `The multiplicand ${m} cannot be negated in ${n} bits (+${-m} does not fit), so A − M would be wrong. Use ${n + 1} bits or more.`;
  return null;
}

export interface BoothResult {
  bits: number;
  m: string;
  minusM: string;
  q: string;
  /** [cycle, operation, A, Q, Q₋₁] */
  rows: string[][];
  productBits: string;
  product: number;
  adds: number;
  subtracts: number;
}

/** Booth's algorithm for signed multiplication in n-bit two's complement. Inputs must pass checkBooth. */
export function booth(m: number, q: number, n: number): BoothResult {
  const mask = 2 ** n - 1;
  const M = ((m % 2 ** n) + 2 ** n) & mask;
  const negM = (2 ** n - M) & mask;
  let A = 0;
  let Q = ((q % 2 ** n) + 2 ** n) & mask;
  let q1 = 0;
  let adds = 0;
  let subtracts = 0;
  const rows: string[][] = [['', 'Start: A = 0, Q = multiplier, Q₋₁ = 0', bin(A, n), bin(Q, n), '0']];
  for (let i = 1; i <= n; i++) {
    const q0 = Q & 1;
    let did = `Q₀Q₋₁ = ${q0}${q1}: no add or subtract`;
    if (q0 === 1 && q1 === 0) {
      A = (A + negM) & mask;
      subtracts++;
      did = 'Q₀Q₋₁ = 10: A = A − M';
      rows.push([String(i), did, bin(A, n), bin(Q, n), String(q1)]);
    } else if (q0 === 0 && q1 === 1) {
      A = (A + M) & mask;
      adds++;
      did = 'Q₀Q₋₁ = 01: A = A + M';
      rows.push([String(i), did, bin(A, n), bin(Q, n), String(q1)]);
    }
    const sign = A & (1 << (n - 1));
    q1 = q0;
    Q = (Q >> 1) | ((A & 1) << (n - 1));
    A = (A >> 1) | sign;
    rows.push([String(i), did.includes('no add') ? `${did}; arithmetic shift right` : 'Arithmetic shift right of A, Q, Q₋₁', bin(A, n), bin(Q, n), String(q1)]);
  }
  const raw = A * 2 ** n + Q;
  const product = raw >= 2 ** (2 * n - 1) ? raw - 2 ** (2 * n) : raw;
  return { bits: n, m: bin(M, n), minusM: bin(negM, n), q: bin(((q % 2 ** n) + 2 ** n) & mask, n), rows, productBits: `${bin(A, n)} ${bin(Q, n)}`, product, adds, subtracts };
}

// ---------- Cache mapping ----------

const UNITS: Record<string, number> = { '': 1, B: 1, BYTE: 1, BYTES: 1, K: 2 ** 10, KB: 2 ** 10, KIB: 2 ** 10, M: 2 ** 20, MB: 2 ** 20, MIB: 2 ** 20, G: 2 ** 30, GB: 2 ** 30, GIB: 2 ** 30, T: 2 ** 40, TB: 2 ** 40 };

/** A size in bytes from "64 KB", "4GB", "16", "32 B" or "2^16". */
export function parseSize(text: string): number | null {
  const t = text.trim().toUpperCase().replace(/\s+/g, '');
  const pow = /^2\^(\d+)(.*)$/.exec(t);
  const m = pow ? null : /^(\d+(?:\.\d+)?)([A-Z]*)$/.exec(t);
  const value = pow ? 2 ** Number(pow[1]) : m ? Number(m[1]) : NaN;
  const unit = UNITS[pow ? pow[2]! : m ? m[2]! : '?'];
  if (!Number.isFinite(value) || unit === undefined) return null;
  const bytes = value * unit;
  return Number.isInteger(bytes) && bytes > 0 && bytes <= 2 ** COA_LIMITS.maxAddressBits ? bytes : null;
}

export function showSize(bytes: number): string {
  for (const [unit, size] of [['TB', 2 ** 40], ['GB', 2 ** 30], ['MB', 2 ** 20], ['KB', 2 ** 10]] as const) {
    if (bytes >= size && Number.isInteger(bytes / size)) return `${bytes / size} ${unit}`;
  }
  return `${bytes} B`;
}

const isPow2 = (v: number) => Number.isInteger(Math.log2(v));

export interface CacheLayout {
  memory: number;
  cache: number;
  block: number;
  /** Lines per set; equal to `lines` for a fully associative cache. */
  ways: number;
  kind: 'Direct mapped' | 'Fully associative' | string;
  addressBits: number;
  offsetBits: number;
  lines: number;
  sets: number;
  indexBits: number;
  tagBits: number;
  /** lines × tag bits */
  tagDirectoryBits: number;
  steps: string[];
}

/** `ways`: 1 for direct mapped, k for k-way set associative, 0 for fully associative. */
export function cacheLayout(memory: number, cache: number, block: number, ways: number): { layout?: CacheLayout; error?: string } {
  for (const [name, v] of [['Main memory', memory], ['Cache size', cache], ['Block size', block]] as const) {
    if (!isPow2(v)) return { error: `${name} must be a power of 2, but ${showSize(v)} is not.` };
  }
  if (block > cache) return { error: 'A block cannot be larger than the cache.' };
  if (cache > memory) return { error: 'The cache cannot be larger than main memory.' };
  const lines = cache / block;
  if (!Number.isInteger(ways) || ways < 0) return { error: 'The associativity must be a whole number of lines per set.' };
  const k = ways === 0 ? lines : ways;
  if (!isPow2(k)) return { error: `The number of lines per set must be a power of 2, but ${k} is not.` };
  if (k > lines) return { error: `The cache has only ${lines} line${lines === 1 ? '' : 's'}, so a set cannot hold ${k}.` };
  const sets = lines / k;
  const addressBits = Math.log2(memory);
  const offsetBits = Math.log2(block);
  const indexBits = Math.log2(sets);
  const tagBits = addressBits - indexBits - offsetBits;
  const kind = k === lines && lines > 1 ? 'Fully associative' : k === 1 ? 'Direct mapped' : `${k}-way set associative`;
  const field = sets === 1 ? 'There is one set, so no index bits are needed' : k === 1 ? `Line (index) bits = log₂(lines) = log₂(${lines}) = ${indexBits}` : `Sets = lines ÷ ${k} = ${sets}, so set (index) bits = log₂(${sets}) = ${indexBits}`;
  return {
    layout: {
      memory,
      cache,
      block,
      ways: k,
      kind,
      addressBits,
      offsetBits,
      lines,
      sets,
      indexBits,
      tagBits,
      tagDirectoryBits: lines * tagBits,
      steps: [
        `Address bits = log₂(main memory) = log₂(${showSize(memory)}) = ${addressBits}.`,
        `Offset bits = log₂(block size) = log₂(${showSize(block)}) = ${offsetBits}.`,
        `Lines in the cache = cache size ÷ block size = ${showSize(cache)} ÷ ${showSize(block)} = ${lines}.`,
        `${field}.`,
        `Tag bits = ${addressBits} − ${indexBits} − ${offsetBits} = ${tagBits}.`,
        `Tag directory = lines × tag bits = ${lines} × ${tagBits} = ${lines * tagBits} bits.`,
      ],
    },
  };
}

/** An address from decimal, 0x… or …h. */
export function parseAddress(text: string): number | null {
  const t = text.trim();
  const hex = /^0x([0-9a-f]+)$/i.exec(t) ?? /^([0-9a-f]+)h$/i.exec(t);
  if (hex) return parseInt(hex[1]!, 16);
  return /^\d+$/.test(t) ? Number(t) : null;
}

export interface AddressSplit {
  tag: number;
  index: number;
  offset: number;
  block: number;
  /** tag | index | offset in binary, a field left out when it has 0 bits. */
  bits: string;
}

export function splitAddress(l: CacheLayout, address: number): AddressSplit {
  const offset = address % l.block;
  const block = Math.floor(address / l.block);
  const index = block % l.sets;
  const tag = Math.floor(block / l.sets);
  const parts = [l.tagBits ? bin(tag, l.tagBits) : '', l.indexBits ? bin(index, l.indexBits) : '', l.offsetBits ? bin(offset, l.offsetBits) : ''].filter(Boolean);
  return { tag, index, offset, block, bits: parts.join(' | ') };
}

export interface CacheRun {
  /** [#, reference, block, set, tag, Hit or Miss, what happened] */
  rows: string[][];
  hits: number;
  misses: number;
  /** Final contents: one line per set, the block numbers it holds. */
  contents: string[];
}

/** Runs references through the cache. `unit` says whether they are byte addresses or block numbers. */
export function simulateCache(l: CacheLayout, refs: readonly number[], unit: 'address' | 'block', policy: 'LRU' | 'FIFO'): CacheRun {
  const sets: { tag: number; block: number; used: number; loaded: number }[][] = Array.from({ length: l.sets }, () => []);
  const rows: string[][] = [];
  let hits = 0;
  refs.forEach((ref, i) => {
    const block = unit === 'block' ? ref : Math.floor(ref / l.block);
    const index = block % l.sets;
    const tag = Math.floor(block / l.sets);
    const set = sets[index]!;
    const found = set.find((e) => e.tag === tag);
    let note: string;
    if (found) {
      hits++;
      found.used = i;
      note = 'Already in the cache';
    } else if (set.length < l.ways) {
      set.push({ tag, block, used: i, loaded: i });
      note = l.ways === 1 ? 'Line was empty' : 'Loaded into a free line';
    } else {
      const victim = set.reduce((a, b) => ((policy === 'LRU' ? b.used < a.used : b.loaded < a.loaded) ? b : a));
      note = `Replaces block ${victim.block}${l.ways === 1 ? '' : policy === 'LRU' ? ' (least recently used)' : ' (first in)'}`;
      set[set.indexOf(victim)] = { tag, block, used: i, loaded: i };
    }
    rows.push([String(i + 1), String(ref), String(block), String(index), String(tag), found ? 'Hit' : 'Miss', note]);
  });
  return {
    rows,
    hits,
    misses: refs.length - hits,
    contents: sets.map((set, i) => `${l.sets === 1 ? 'Cache' : l.ways === 1 ? `Line ${i}` : `Set ${i}`}: ${set.length ? set.map((e) => `block ${e.block}`).join(', ') : 'empty'}`),
  };
}

export function parseRefs(text: string, limit: number): { refs?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { refs: [] };
  if (parts.length > COA_LIMITS.accesses) return { error: `Use at most ${COA_LIMITS.accesses} references.` };
  const refs: number[] = [];
  for (const p of parts) {
    const v = parseAddress(p);
    if (v === null) return { error: `"${p}" is not a number. Use decimal, or hexadecimal written as 0x1F or 1Fh.` };
    if (v >= limit) return { error: `${p} is outside main memory (the largest allowed here is ${limit - 1}).` };
    refs.push(v);
  }
  return { refs };
}
