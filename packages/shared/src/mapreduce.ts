/**
 * MapReduce word count on a small input. Each input split goes to one mapper, which emits (word, 1)
 * for every word; an optional combiner adds up equal words inside a mapper; the shuffle sends every
 * pair to reducer (sum of letter positions, a = 1 … z = 26, digits as themselves) mod R; each reducer
 * sorts its keys and adds up the values. Counts the pairs that cross the network with and without the
 * combiner, and how evenly the reducers are loaded. Deterministic, no AI.
 */

export const MAP_REDUCE_LIMITS = { maxSplits: 6, maxWords: 60, maxReducers: 5, maxWord: 12 } as const;

export interface MapReduceInput {
  splits: string[][];
  reducers: number;
  combiner: boolean;
}

export interface MapReducePair {
  key: string;
  value: number;
}

export interface MapReduceResult {
  input: MapReduceInput;
  /** Pairs emitted by each mapper, before any combiner. */
  mapped: MapReducePair[][];
  /** Pairs each mapper sends to the shuffle. */
  sent: MapReducePair[][];
  /** Pairs from mapper m to reducer r. */
  flow: number[][];
  /** Per reducer: its sorted keys with the list of values received and their total. */
  reduced: { key: string; values: number[]; total: number }[][];
  emitted: number;
  shuffled: number;
  /** Pairs that would be shuffled with the combiner on. */
  withCombiner: number;
  /** Pairs received by each reducer. */
  load: number[];
  steps: string[];
  answer: string;
}

export function mapReduceHash(word: string): number {
  let s = 0;
  for (const ch of word) s += ch >= '0' && ch <= '9' ? Number(ch) : ch.charCodeAt(0) - 96;
  return s;
}

export function parseMapReduce(text: string, reducersText: string, combiner: boolean): { values?: MapReduceInput; error?: string } {
  const L = MAP_REDUCE_LIMITS;
  const splits = text
    .split(/[|\n]/)
    .map((s) => s.toLowerCase().split(/[\s,.;:!?"]+/).filter(Boolean))
    .filter((s) => s.length);
  if (!splits.length) return { error: 'Type some words, with | between the input splits.' };
  if (splits.length > L.maxSplits) return { error: `Use at most ${L.maxSplits} input splits.` };
  const words = splits.flat();
  if (words.length > L.maxWords) return { error: `Use at most ${L.maxWords} words in all.` };
  for (const w of words) {
    if (!/^[a-z0-9]+$/.test(w)) return { error: `"${w.slice(0, 16)}" has a character that is not a letter a–z or a digit.` };
    if (w.length > L.maxWord) return { error: `"${w.slice(0, 16)}" is too long: use words of at most ${L.maxWord} letters.` };
  }
  const t = reducersText.trim();
  const reducers = /^\d+$/.test(t) ? Number(t) : NaN;
  if (!(reducers >= 1 && reducers <= L.maxReducers)) return { error: `The number of reducers must be a whole number from 1 to ${L.maxReducers}.` };
  return { values: { splits, reducers, combiner } };
}

export function mapReduceCombine(pairs: readonly MapReducePair[]): MapReducePair[] {
  const m = new Map<string, number>();
  for (const p of pairs) m.set(p.key, (m.get(p.key) ?? 0) + p.value);
  return [...m].map(([key, value]) => ({ key, value }));
}

export function solveMapReduce(input: MapReduceInput): MapReduceResult {
  const { splits, reducers, combiner } = input;
  const mapped = splits.map((ws) => ws.map((key) => ({ key, value: 1 })));
  const combined = mapped.map(mapReduceCombine);
  const sent = combiner ? combined : mapped;
  const flow = sent.map((ps) => Array.from({ length: reducers }, (_, r) => ps.filter((p) => mapReduceHash(p.key) % reducers === r).length));
  const reduced = Array.from({ length: reducers }, (_, r) => {
    const m = new Map<string, number[]>();
    for (const ps of sent) for (const p of ps) if (mapReduceHash(p.key) % reducers === r) m.set(p.key, [...(m.get(p.key) ?? []), p.value]);
    return [...m]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, values]) => ({ key, values, total: values.reduce((a, b) => a + b, 0) }));
  });
  const count = (xs: readonly unknown[][]) => xs.reduce((a, x) => a + x.length, 0);
  const emitted = count(mapped);
  const withCombiner = count(combined);
  const shuffled = combiner ? withCombiner : emitted;
  const load = Array.from({ length: reducers }, (_, r) => flow.reduce((a, f) => a + f[r]!, 0));
  const pairs = (n: number) => `${n} pair${n === 1 ? '' : 's'}`;
  const all = reduced.flat();
  const top = [...all].sort((a, b) => b.total - a.total || (a.key < b.key ? -1 : 1))[0]!;
  const steps = [
    `Split: the input is cut into ${splits.length} split${splits.length === 1 ? '' : 's'}, one for each mapper.`,
    `Map: every mapper emits (word, 1) for each word it reads, ${pairs(emitted)} in all.`,
    combiner ? `Combine: each mapper adds up its own equal words first, so ${pairs(emitted)} shrink to ${pairs(withCombiner)}.` : `Combine: switched off, so all ${pairs(emitted)} go on. A combiner would leave ${withCombiner}.`,
    `Shuffle: each pair goes to reducer hash(word) mod ${reducers}, so equal words always meet at the same reducer. ${pairs(shuffled)} cross the network.`,
    `Reduce: each reducer sorts its words and adds up the values: ${all.length} different word${all.length === 1 ? '' : 's'}, the most frequent being "${top.key}" (${top.total}).`,
  ];
  const answer = `${emitted} words give ${all.length} different word${all.length === 1 ? '' : 's'}; ${pairs(shuffled)} cross the network ${combiner ? `with the combiner instead of ${emitted}` : `(a combiner would cut this to ${withCombiner})`}. Most frequent: "${top.key}", ${top.total} time${top.total === 1 ? '' : 's'}.`;
  return { input, mapped, sent, flow, reduced, emitted, shuffled, withCombiner, load, steps, answer };
}
