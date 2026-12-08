/**
 * Extendible hashing: a directory of 2^g pointers, indexed by the last g bits of the key,
 * to buckets that each hold a few keys and have their own local depth. An insert into a full
 * bucket splits it, and doubles the directory when the bucket's local depth equals the global depth.
 * Deterministic, no AI.
 */

export const EXT_LIMITS = { maxKeys: 24, maxKey: 9999, maxCapacity: 4, maxDepth: 6 } as const;

export interface ExtBucket {
  /** A, B, C… in the order the buckets were created. */
  name: string;
  depth: number;
  keys: number[];
}
export interface ExtState {
  globalDepth: number;
  /** Directory entries in order 0 … 2^g − 1: the index in binary and the bucket it points to. */
  directory: { bits: string; bucket: string }[];
  buckets: ExtBucket[];
  /** One line, e.g. "Global depth 1. A (local 1): 4, 12 · B (local 1): 1". */
  summary: string;
}
export interface ExtStep {
  key: number;
  /** The key in binary, at least 4 bits. */
  binary: string;
  /** What happened, sentence by sentence. */
  events: string[];
  splits: number;
  doubled: number;
  state: ExtState;
}
export interface ExtResult {
  capacity: number;
  steps: ExtStep[];
  final: ExtState;
  totalSplits: number;
  totalDoublings: number;
  skipped: number[];
  countLine: string;
}

export function parseExtKeys(text: string): { keys?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the keys to insert, separated by commas, like 16, 4, 6, 22.' };
  if (parts.length > EXT_LIMITS.maxKeys) return { error: `Use at most ${EXT_LIMITS.maxKeys} keys.` };
  const keys: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,5}$/.test(p) || Number(p) > EXT_LIMITS.maxKey) return { error: `"${p}" is not a whole number from 0 to ${EXT_LIMITS.maxKey}.` };
    keys.push(Number(p));
  }
  return { keys };
}

const bitsOf = (n: number, width: number) => (width === 0 ? '' : n.toString(2).padStart(width, '0').slice(-width));
const lastBits = (key: number, g: number) => (g === 0 ? 'no bits (the directory has one entry)' : `last ${g} bit${g === 1 ? '' : 's'} ${bitsOf(key, g)}`);

export function extendibleHash(keys: number[], capacity: number): { result?: ExtResult; error?: string } {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > EXT_LIMITS.maxCapacity) return { error: `The bucket size must be a whole number from 1 to ${EXT_LIMITS.maxCapacity}.` };
  interface B {
    name: string;
    depth: number;
    keys: number[];
  }
  const first: B = { name: 'A', depth: 0, keys: [] };
  const all: B[] = [first];
  let dir: B[] = [first];
  let g = 0;
  const snapshot = (): ExtState => {
    const buckets = all.map((b) => ({ name: b.name, depth: b.depth, keys: [...b.keys] }));
    return {
      globalDepth: g,
      directory: dir.map((b, i) => ({ bits: g === 0 ? '-' : bitsOf(i, g), bucket: b.name })),
      buckets,
      summary: `Global depth ${g}. ${buckets.map((b) => `${b.name} (local ${b.depth}): ${b.keys.length ? b.keys.join(', ') : 'empty'}`).join(' · ')}`,
    };
  };
  const steps: ExtStep[] = [];
  const skipped: number[] = [];
  const seen = new Set<number>();
  for (const key of keys) {
    if (seen.has(key)) {
      skipped.push(key);
      continue;
    }
    seen.add(key);
    const events: string[] = [];
    let splits = 0;
    let doubled = 0;
    for (;;) {
      const b = dir[key & ((1 << g) - 1)]!;
      if (b.keys.length < capacity) {
        b.keys.push(key);
        events.push(`${key} has ${lastBits(key, g)}, so it goes to bucket ${b.name}, which has room.`);
        break;
      }
      events.push(`${key} has ${lastBits(key, g)}, which points to bucket ${b.name}, but ${b.name} is full (${b.keys.join(', ')}).`);
      if (b.depth === g) {
        if (g === EXT_LIMITS.maxDepth) {
          return { error: `Inserting ${key} would need a directory deeper than ${EXT_LIMITS.maxDepth} bits (more than ${1 << EXT_LIMITS.maxDepth} entries): too many keys share the same last ${EXT_LIMITS.maxDepth} bits (${bitsOf(key, EXT_LIMITS.maxDepth)}). Use a larger bucket size or different keys.` };
        }
        dir = dir.concat(dir);
        g += 1;
        doubled += 1;
        events.push(`Local depth of ${b.name} = global depth = ${g - 1}, so the directory doubles to ${1 << g} entries and the global depth becomes ${g}.`);
      } else {
        events.push(`Local depth of ${b.name} (${b.depth}) is less than the global depth (${g}), so only the bucket splits; the directory stays at ${1 << g} entries.`);
      }
      const bit = 1 << b.depth;
      const fresh: B = { name: String.fromCharCode(65 + all.length), depth: b.depth + 1, keys: [] };
      b.depth += 1;
      const stay: number[] = [];
      for (const k of b.keys) (k & bit ? fresh.keys : stay).push(k);
      b.keys = stay;
      all.push(fresh);
      for (let i = 0; i < dir.length; i++) if (dir[i] === b && i & bit) dir[i] = fresh;
      splits += 1;
      const low = (k: number) => bitsOf(k, b.depth);
      const sample = b.keys[0] ?? fresh.keys[0] ?? key;
      const stem = bitsOf(sample, b.depth - 1);
      events.push(
        `${b.name} splits on bit ${b.depth} from the right: keys ending in 0${stem} stay in ${b.name} (${b.keys.length ? b.keys.map((k) => `${k} = …${low(k)}`).join(', ') : 'none'}) and keys ending in 1${stem} move to the new bucket ${fresh.name} (${fresh.keys.length ? fresh.keys.map((k) => `${k} = …${low(k)}`).join(', ') : 'none'}). Both now have local depth ${b.depth}.`,
      );
    }
    steps.push({ key, binary: key.toString(2).padStart(4, '0'), events, splits, doubled, state: snapshot() });
  }
  if (!steps.length) return { error: 'Type at least one key.' };
  const final = steps[steps.length - 1]!.state;
  const totalSplits = steps.reduce((acc, s) => acc + s.splits, 0);
  const totalDoublings = steps.reduce((acc, s) => acc + s.doubled, 0);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return {
    result: {
      capacity,
      steps,
      final,
      totalSplits,
      totalDoublings,
      skipped,
      countLine: `${plural(steps.length, 'key')} in ${plural(final.buckets.length, 'bucket')}, after ${plural(totalSplits, 'split')} and ${plural(totalDoublings, 'directory doubling')}. The directory has 2^${final.globalDepth} = ${1 << final.globalDepth} ${final.globalDepth === 0 ? 'entry' : 'entries'}.`,
    },
  };
}
