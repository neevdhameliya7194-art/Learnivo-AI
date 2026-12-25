/**
 * Tree pseudo-LRU replacement in one set of a cache with 2, 4 or 8 ways. A binary tree of
 * (ways − 1) bits sits above the ways: a bit of 0 points left and 1 points right, towards the way
 * to replace. Every access turns the bits on its path to point away from the way just used. True
 * LRU runs beside it on the same blocks. Deterministic, no AI.
 */

export const PLRU_LIMITS = { maxAccesses: 40 } as const;
export const PLRU_WAYS = [2, 4, 8] as const;
export type PlruWays = (typeof PLRU_WAYS)[number];

export interface PlruInput {
  ways: PlruWays;
  blocks: string[];
}

export interface PlruRow {
  block: string;
  hit: boolean;
  way: number;
  evicted: string | null;
  /** Tree bits after the access, root first, then level by level. */
  bits: number[];
  /** Nodes of the tree on the path to this way. */
  path: number[];
  slots: (string | null)[];
  /** Way the tree points at after the access. */
  next: number;
  lruHit: boolean;
  lruEvicted: string | null;
  /** The true-LRU set after the access, least recent first. */
  lru: string[];
  /** On a replacement: the block in the pseudo-LRU set that was really used longest ago. */
  oldest: string | null;
  note: string;
}

export interface PlruResult {
  input: PlruInput;
  rows: PlruRow[];
  hits: number;
  misses: number;
  lruHits: number;
  lruMisses: number;
  /** Replacements that did not throw out the oldest block of the set. */
  wrong: number;
  plruBits: number;
  /** Bits to store a full order of the ways, ⌈log₂(ways!)⌉. */
  lruBits: number;
  answer: string;
}

export const PLRU_EXAMPLES: { label: string; ways: PlruWays; blocks: string }[] = [
  { label: 'Fooled once', ways: 4, blocks: 'A B C D A E C D' },
  { label: 'Loop of five', ways: 4, blocks: 'A B C D E A B C D E A B C D E' },
  { label: 'Two ways', ways: 2, blocks: 'A B A C A B' },
  { label: 'Eight ways', ways: 8, blocks: 'A B C D E F G H A C I B J' },
];

export function parsePlru(ways: PlruWays, text: string): { values?: PlruInput; error?: string } {
  const blocks = text.toUpperCase().split(/[\s,]+/).filter(Boolean);
  if (!blocks.length) return { error: 'Type the blocks in the order they are used, such as A B C D A E.' };
  if (blocks.length > PLRU_LIMITS.maxAccesses) return { error: `Use at most ${PLRU_LIMITS.maxAccesses} accesses.` };
  const bad = blocks.find((b) => !/^[A-Z0-9]{1,3}$/.test(b));
  if (bad) return { error: `"${bad}" is not a block name. Use up to 3 letters or digits.` };
  return { values: { ways, blocks } };
}

/** The way the tree bits point at. */
export function plruVictim(bits: number[], ways: number): number {
  let node = 0;
  while (node < ways - 1) node = 2 * node + 1 + bits[node]!;
  return node - (ways - 1);
}

/** Nodes from the root down to a way. */
export function plruPath(way: number, ways: number): number[] {
  const path: number[] = [];
  for (let node = way + ways - 1; node > 0; ) {
    node = (node - 1) >> 1;
    path.unshift(node);
  }
  return path;
}

/** The bits after a way is used: each node on its path points to the other side. */
export function plruTouch(bits: number[], way: number, ways: number): number[] {
  const out = bits.slice();
  for (let node = way + ways - 1; node > 0; ) {
    const up = (node - 1) >> 1;
    out[up] = node === 2 * up + 1 ? 1 : 0;
    node = up;
  }
  return out;
}

export function solvePlru(input: PlruInput): PlruResult {
  const { ways, blocks } = input;
  let bits: number[] = Array<number>(ways - 1).fill(0);
  const slots: (string | null)[] = Array<string | null>(ways).fill(null);
  const used: number[] = Array<number>(ways).fill(-1);
  let lru: string[] = [];
  const rows: PlruRow[] = [];
  let wrong = 0;
  for (const [i, block] of blocks.entries()) {
    let way = slots.indexOf(block);
    const hit = way >= 0;
    let evicted: string | null = null;
    let oldest: string | null = null;
    let note: string;
    if (hit) note = `${block} is in way ${way}: a hit.`;
    else {
      way = slots.indexOf(null);
      if (way >= 0) note = `${block} is not in the set: a miss. Way ${way} is empty, so ${block} goes there.`;
      else {
        way = plruVictim(bits, ways);
        evicted = slots[way]!;
        oldest = slots[used.indexOf(Math.min(...used))]!;
        note = `${block} is not in the set: a miss. The tree points at way ${way}, so ${evicted} is replaced. ${oldest === evicted ? 'It really was the oldest block.' : `The oldest block was ${oldest}, so the tree guessed wrong.`}`;
        if (oldest !== evicted) wrong++;
      }
      slots[way] = block;
    }
    used[way] = i;
    bits = plruTouch(bits, way, ways);
    const next = plruVictim(bits, ways);
    note += ` The bits on its path now point away, and the tree points at way ${next}.`;
    const lruHit = lru.includes(block);
    let lruEvicted: string | null = null;
    if (lruHit) lru = lru.filter((b) => b !== block);
    else if (lru.length === ways) [lruEvicted, lru] = [lru[0]!, lru.slice(1)];
    lru = [...lru, block];
    rows.push({ block, hit, way, evicted, bits, path: plruPath(way, ways), slots: slots.slice(), next, lruHit, lruEvicted, lru, oldest, note });
  }
  const hits = rows.filter((x) => x.hit).length;
  const lruHits = rows.filter((x) => x.lruHit).length;
  const n = blocks.length;
  const [misses, lruMisses] = [n - hits, n - lruHits];
  const many = (k: number) => `${k} miss${k === 1 ? '' : 'es'}`;
  let orders = 1;
  for (let k = 2; k <= ways; k++) orders *= k;
  const verdict = misses === lruMisses ? 'the same as true LRU' : `${Math.abs(misses - lruMisses)} ${misses > lruMisses ? 'more' : 'fewer'} than true LRU`;
  const answer = `Tree pseudo-LRU has ${many(misses)} in ${n} access${n === 1 ? '' : 'es'}, ${verdict}.`;
  return { input, rows, hits, misses, lruHits, lruMisses, wrong, plruBits: ways - 1, lruBits: Math.ceil(Math.log2(orders)), answer };
}
