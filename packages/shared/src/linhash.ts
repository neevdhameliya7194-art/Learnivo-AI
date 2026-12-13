/**
 * Linear hashing (Litwin): a hash file that grows one bucket at a time without a directory.
 * Buckets split in a fixed round-robin order, pointed to by `next`, whenever an insert overflows
 * a primary page. h_i(k) = k mod (N·2^i); a bucket below `next` has already split in this round,
 * so its keys use h_(i+1). Deterministic, no AI.
 */

export const LINHASH_LIMITS = { maxKeys: 24, maxKey: 9999, maxCapacity: 4, maxInitial: 8 } as const;

export interface LinhashInput {
  keys: number[];
  /** Buckets at the start (N). */
  initial: number;
  /** Keys per primary page. */
  capacity: number;
}

export interface LinhashBucket {
  index: number;
  /** All keys in the bucket: the first `capacity` are on the primary page, the rest in overflow. */
  keys: number[];
}

export interface LinhashState {
  level: number;
  next: number;
  buckets: LinhashBucket[];
  /** e.g. "Level 0, next 1. 0: 4, 8 · 1: 5 + overflow 9". */
  summary: string;
}

export interface LinhashStep {
  key: number;
  /** The bucket the key went to. */
  bucket: number;
  overflowed: boolean;
  /** The bucket that split, or null. */
  split: number | null;
  events: string[];
  state: LinhashState;
}

export interface LinhashResult {
  input: LinhashInput;
  steps: LinhashStep[];
  final: LinhashState;
  splits: number;
  skipped: number[];
  /** Keys sitting on overflow pages at the end. */
  overflowKeys: number;
  /** Keys ÷ (buckets × capacity). */
  loadFactor: number;
  answer: string;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const sig = (v: number) => String(Number(v.toPrecision(4)));

export function parseLinhash(keysText: string, initialText: string, capacityText: string): { values?: LinhashInput; error?: string } {
  const initial = Number(initialText.trim());
  if (!/^\d+$/.test(initialText.trim()) || initial < 1 || initial > LINHASH_LIMITS.maxInitial) return { error: `The starting number of buckets N must be a whole number from 1 to ${LINHASH_LIMITS.maxInitial}.` };
  const capacity = Number(capacityText.trim());
  if (!/^\d+$/.test(capacityText.trim()) || capacity < 1 || capacity > LINHASH_LIMITS.maxCapacity) return { error: `Keys per bucket must be a whole number from 1 to ${LINHASH_LIMITS.maxCapacity}.` };
  const parts = keysText.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the keys to insert, separated by commas, like 12, 7, 33, 18.' };
  if (parts.length > LINHASH_LIMITS.maxKeys) return { error: `Use at most ${LINHASH_LIMITS.maxKeys} keys.` };
  const keys: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,5}$/.test(p) || Number(p) > LINHASH_LIMITS.maxKey) return { error: `"${p}" is not a whole number from 0 to ${LINHASH_LIMITS.maxKey}.` };
    keys.push(Number(p));
  }
  return { values: { keys, initial, capacity } };
}

/** Which bucket a key belongs to for a given level and next pointer. */
export function linhashAddress(key: number, initial: number, level: number, next: number): number {
  const a = key % (initial * 2 ** level);
  return a < next ? key % (initial * 2 ** (level + 1)) : a;
}

export function solveLinhash(input: LinhashInput): LinhashResult {
  const { initial: n, capacity } = input;
  const buckets: number[][] = Array.from({ length: n }, () => []);
  let level = 0;
  let next = 0;
  const snapshot = (): LinhashState => ({
    level,
    next,
    buckets: buckets.map((k, index) => ({ index, keys: [...k] })),
    summary: `Level ${level}, next ${next}. ${buckets
      .map((k, i) => {
        const main = k.slice(0, capacity);
        const over = k.slice(capacity);
        return `${i}: ${main.length ? main.join(', ') : 'empty'}${over.length ? ` + overflow ${over.join(', ')}` : ''}`;
      })
      .join(' · ')}`,
  });
  const steps: LinhashStep[] = [];
  const skipped: number[] = [];
  const seen = new Set<number>();
  let splits = 0;
  for (const key of input.keys) {
    if (seen.has(key)) {
      skipped.push(key);
      continue;
    }
    seen.add(key);
    const events: string[] = [];
    const m = n * 2 ** level;
    const a = key % m;
    let bucket = a;
    if (a < next) {
      bucket = key % (2 * m);
      events.push(`h${level}(${key}) = ${key} mod ${m} = ${a}, which is below next = ${next}: bucket ${a} has already split this round, so use h${level + 1}(${key}) = ${key} mod ${2 * m} = ${bucket}.`);
    } else {
      events.push(`h${level}(${key}) = ${key} mod ${m} = ${a}${next ? `, not below next = ${next}, so the key stays with h${level}` : ''}.`);
    }
    const target = buckets[bucket]!;
    const overflowed = target.length >= capacity;
    target.push(key);
    let split: number | null = null;
    if (!overflowed) {
      events.push(`Bucket ${bucket} has room, so ${key} goes on its primary page.`);
    } else {
      split = next;
      const fresh = next + m;
      events.push(`Bucket ${bucket} is full, so ${key} goes on an overflow page. An overflow triggers a split of bucket next = ${next}${next === bucket ? ' (the same bucket)' : `, not of bucket ${bucket}`}.`);
      const old = buckets[next]!;
      const stay: number[] = [];
      const move: number[] = [];
      for (const k of old) (k % (2 * m) === next ? stay : move).push(k);
      buckets[next] = stay;
      buckets.push(move);
      splits += 1;
      events.push(
        `Bucket ${next} splits with h${level + 1}(k) = k mod ${2 * m}: ${stay.length ? stay.join(', ') : 'no keys'} stay${stay.length === 1 ? 's' : ''} in bucket ${next} and ${move.length ? move.join(', ') : 'no keys'} move${move.length === 1 ? 's' : ''} to the new bucket ${fresh}.`,
      );
      next += 1;
      if (next === m) {
        level += 1;
        next = 0;
        events.push(`Every one of the ${m} buckets of this round has split, so the level rises to ${level} (now ${2 * m} buckets, hashing with mod ${2 * m}) and next goes back to 0.`);
      } else {
        events.push(`next moves to ${next}.`);
      }
    }
    steps.push({ key, bucket, overflowed, split, events, state: snapshot() });
  }
  const final = steps.length ? steps[steps.length - 1]!.state : snapshot();
  const total = final.buckets.reduce((s, b) => s + b.keys.length, 0);
  const overflowKeys = final.buckets.reduce((s, b) => s + Math.max(0, b.keys.length - capacity), 0);
  const loadFactor = total / (final.buckets.length * capacity);
  return {
    input,
    steps,
    final,
    splits,
    skipped,
    overflowKeys,
    loadFactor,
    answer: `${plural(total, 'key')} in ${plural(final.buckets.length, 'bucket')} after ${plural(splits, 'split')}; level ${final.level}, next = ${final.next}, ${plural(overflowKeys, 'key')} on overflow pages, load factor ${sig(loadFactor)}.`,
  };
}
