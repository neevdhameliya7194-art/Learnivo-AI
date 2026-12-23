/**
 * The three kinds of cache miss (compulsory, capacity and conflict): a set-associative cache with
 * LRU replacement next to a fully associative one of the same size. Deterministic, no AI.
 */
export interface MissKindInput {
  /** Block numbers in the order the program uses them. */
  refs: number[];
  /** Blocks the cache can hold. */
  size: number;
  /** Blocks in each set. */
  ways: number;
}

export type MissKind = 'hit' | 'compulsory' | 'capacity' | 'conflict';

export interface MissKindFrame {
  /** References done so far. */
  done: number;
  /** The blocks in every set, the most recently used first. */
  sets: number[][];
  /** The fully associative cache of the same size, the most recently used first. */
  full: number[];
  note: string;
}

export interface MissKindResult {
  input: MissKindInput;
  setCount: number;
  kinds: MissKind[];
  count: Record<MissKind, number>;
  /** Hits that the fully associative cache would have missed. */
  lucky: number;
  frames: MissKindFrame[];
  /** The same references with 1, 2, 4… ways, up to one single set. */
  table: { ways: number; misses: number }[];
  lines: string[];
  answer: string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Uses a block in an LRU set and says whether it was there. */
function touch(set: number[], block: number, ways: number): { hit: boolean; out?: number } {
  const at = set.indexOf(block);
  if (at >= 0) set.splice(at, 1);
  set.unshift(block);
  return { hit: at >= 0, out: set.length > ways ? set.pop() : undefined };
}

export function countMisses(refs: number[], size: number, ways: number): number {
  const sets = Array.from({ length: size / ways }, () => [] as number[]);
  return refs.filter((b) => !touch(sets[b % sets.length]!, b, ways).hit).length;
}

export function parseMissKinds(f: { refs: string; size: string; ways: string }): { values?: MissKindInput; error?: string } {
  const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const refs = f.refs.split(/[\s,]+/).filter(Boolean).map(whole);
  if (!refs.length || refs.length > 40 || !refs.every((b) => b <= 999)) return { error: 'Give 1 to 40 block numbers from 0 to 999, such as 0, 8, 0.' };
  const size = whole(f.size);
  if (![1, 2, 4, 8, 16].includes(size)) return { error: 'The cache must hold 1, 2, 4, 8 or 16 blocks.' };
  const ways = whole(f.ways);
  if (![1, 2, 4, 8, 16].includes(ways) || ways > size) return { error: `The blocks in a set must be 1, 2, 4, 8 or 16, and no more than the ${size} of the cache.` };
  return { values: { refs, size, ways } };
}

export function solveMissKinds(input: MissKindInput): MissKindResult {
  const { refs, size, ways } = input;
  const setCount = size / ways;
  const sets = Array.from({ length: setCount }, () => [] as number[]);
  const full: number[] = [];
  const seen = new Set<number>();
  const kinds: MissKind[] = [];
  let lucky = 0;
  const frames: MissKindFrame[] = [{ done: 0, sets: sets.map((s) => [...s]), full: [], note: 'Both caches are empty.' }];
  for (const [i, b] of refs.entries()) {
    const s = b % setCount;
    const here = touch(sets[s]!, b, ways);
    const there = touch(full, b, size);
    const kind: MissKind = here.hit ? 'hit' : !seen.has(b) ? 'compulsory' : there.hit ? 'conflict' : 'capacity';
    seen.add(b);
    kinds.push(kind);
    if (here.hit && !there.hit) lucky++;
    const where = setCount === 1 ? '' : ` in set ${s}`;
    const out = here.out === undefined ? '' : ` Block ${here.out} has to leave${where ? ` set ${s}` : ''}.`;
    frames.push({
      done: i + 1,
      sets: sets.map((x) => [...x]),
      full: [...full],
      note: {
        hit: `Block ${b}: a hit${where}.${there.hit ? '' : ' The fully associative cache has already lost it, so this hit is luck.'}`,
        compulsory: `Block ${b}: a compulsory miss. It was never used before, so no cache could have it.${out}`,
        capacity: `Block ${b}: a capacity miss. It was used before, but even a fully associative cache of ${plural(size, 'block')} has lost it.${out}`,
        conflict: `Block ${b}: a conflict miss. The fully associative cache still has it, but here other blocks pushed it out of set ${s}.${out}`,
      }[kind],
    });
  }
  const count = { hit: 0, compulsory: 0, capacity: 0, conflict: 0 };
  for (const k of kinds) count[k]++;
  const misses = refs.length - count.hit;
  const table: MissKindResult['table'] = [];
  for (let w = 1; w <= size; w *= 2) table.push({ ways: w, misses: countMisses(refs, size, w) });
  const best = Math.min(misses, ...table.filter((t) => t.ways > ways).map((t) => t.misses));
  const fullMisses = table.at(-1)!.misses;
  const lines = [
    setCount === 1 ? `One set of ${plural(ways, 'block')}: a block may lie anywhere (fully associative), so there are no conflict misses.` : `${size} blocks ÷ ${ways} in a set = ${setCount} sets. Block b goes to set b mod ${setCount}.`,
    `Compulsory: ${count.compulsory}, one for each different block.`,
    `Capacity: ${count.capacity}, missed again and also missed by a fully associative cache.`,
    `Conflict: ${count.conflict}, missed here but still held by a fully associative cache.`,
    `Miss rate: ${misses} ÷ ${refs.length} = ${Number(((misses / refs.length) * 100).toPrecision(3))}%.`,
    `Misses with the same size: ${table.map((t) => `${t.misses} with ${plural(t.ways, 'way')}`).join(', ')}.`,
  ];
  if (lucky) lines.push(`${plural(lucky, 'hit')} here would miss in the fully associative cache. There LRU threw out a block that was needed again. That cache has ${plural(fullMisses, 'miss', 'misses')} in all.`);
  const advice = !misses
    ? ''
    : count.conflict > 0 && count.conflict >= count.capacity
      ? best < misses
        ? ' More ways would help.'
        : ' Here more ways would not help.'
      : count.capacity > 0
        ? ' A larger cache would help.'
        : ' Only first uses miss.';
  return {
    input,
    setCount,
    kinds,
    count,
    lucky,
    frames,
    table,
    lines,
    answer: `${plural(misses, 'miss', 'misses')} in ${plural(refs.length, 'reference')}: ${count.compulsory} compulsory, ${count.capacity} capacity and ${count.conflict} conflict.${advice}`,
  };
}
