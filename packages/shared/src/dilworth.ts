/**
 * Chains and antichains of a finite partial order. Dilworth's theorem: the largest antichain (the
 * width) is as big as the fewest chains that cover the order; found by bipartite matching, with
 * the antichain read off König's vertex cover. Mirsky's theorem, the dual: the longest chain (the
 * height) is as long as the fewest antichains that cover it; found by levels. The order is either
 * your own relations "a<b" or whole numbers under divisibility. Deterministic, no AI.
 */

export const DILWORTH_LIMITS = { maxItems: 14, maxNumber: 100000 } as const;

export interface DilworthInput {
  names: string[];
  /** below[i][j]: item i is strictly below item j (transitively closed). */
  below: boolean[][];
  numbers: boolean;
}

export interface DilworthResult {
  input: DilworthInput;
  /** Fewest chains that cover the order, each from bottom to top, as indexes. */
  chains: number[][];
  /** A largest antichain. */
  antichain: number[];
  /** The antichains of Mirsky's theorem: level k holds the items whose longest chain down has k + 1 items. */
  levels: number[][];
  longest: number[];
  /** Hasse diagram edges, lower to upper. */
  covers: [number, number][];
  /** Pairs in which neither item is below the other. */
  incomparable: number;
  answer: string;
}

export function parseDilworth(text: string): { values?: DilworthInput; error?: string } {
  const L = DILWORTH_LIMITS;
  const parts = text.replace(/\s*<\s*/g, '<').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type numbers, such as 1 2 3 4 6 12, or relations, such as a<b b<d c<d.' };
  if (parts.every((p) => /^\d+$/.test(p))) {
    const nums = [...new Set(parts.map(Number))].sort((a, b) => a - b);
    if (nums[0]! < 1 || nums[nums.length - 1]! > L.maxNumber) return { error: `Numbers must be from 1 to ${L.maxNumber}.` };
    if (nums.length > L.maxItems) return { error: `Use at most ${L.maxItems} items.` };
    return { values: { names: nums.map(String), below: nums.map((x) => nums.map((y) => x !== y && y % x === 0)), numbers: true } };
  }
  const names: string[] = [];
  const pairs: [number, number][] = [];
  const id = (n: string) => {
    if (!names.includes(n)) names.push(n);
    return names.indexOf(n);
  };
  for (const p of parts) {
    const xs = p.split('<');
    if (xs.some((x) => !/^[A-Za-z0-9]{1,4}$/.test(x))) return { error: `"${p.slice(0, 16)}" should look like a<b, a<b<c, or a single name.` };
    const ids = xs.map(id);
    for (let i = 1; i < ids.length; i++) pairs.push([ids[i - 1]!, ids[i]!]);
  }
  if (names.length > L.maxItems) return { error: `Use at most ${L.maxItems} items.` };
  const n = names.length;
  const below = names.map(() => Array<boolean>(n).fill(false));
  for (const [a, b] of pairs) below[a]![b] = true;
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (below[i]![k]) for (let j = 0; j < n; j++) if (below[k]![j]) below[i]![j] = true;
  const loop = names.findIndex((_, i) => below[i]![i]);
  if (loop >= 0) return { error: `Not a partial order: ${names[loop]} ends up below itself.` };
  return { values: { names, below, numbers: false } };
}

export function solveDilworth(input: DilworthInput): DilworthResult {
  const { names, below } = input;
  const n = names.length;
  const all = names.map((_, i) => i);

  // Match each item with the next one up in its chain: every match joins two chains into one.
  const up: number[] = Array(n).fill(-1);
  const down: number[] = Array(n).fill(-1);
  const grow = (i: number, seen: boolean[]): boolean => {
    for (const j of all) {
      if (!below[i]![j] || seen[j]) continue;
      seen[j] = true;
      if (down[j]! < 0 || grow(down[j]!, seen)) {
        up[i] = j;
        down[j] = i;
        return true;
      }
    }
    return false;
  };
  for (const i of all) grow(i, Array(n).fill(false));
  const chains = all
    .filter((i) => down[i]! < 0)
    .map((i) => {
      const c = [i];
      while (up[c[c.length - 1]!]! >= 0) c.push(up[c[c.length - 1]!]!);
      return c;
    });

  // König: from every unmatched lower copy, follow alternating paths. The items whose lower copy
  // is reached and whose upper copy is not are pairwise incomparable, one from each chain.
  const low = all.map((i) => up[i]! < 0);
  const high: boolean[] = Array(n).fill(false);
  const queue = all.filter((i) => low[i]);
  while (queue.length) {
    const i = queue.pop()!;
    for (const j of all)
      if (below[i]![j] && !high[j]) {
        high[j] = true;
        const k = down[j]!;
        if (k >= 0 && !low[k]) {
          low[k] = true;
          queue.push(k);
        }
      }
  }
  const antichain = all.filter((i) => low[i] && !high[i]);

  const rank: number[] = Array(n).fill(-1);
  const height = (i: number): number => {
    if (rank[i]! < 0) rank[i] = Math.max(0, ...all.filter((j) => below[j]![i]).map((j) => height(j) + 1));
    return rank[i]!;
  };
  all.forEach(height);
  const levels = Array.from({ length: Math.max(...rank) + 1 }, (_, k) => all.filter((i) => rank[i] === k));
  const longest = [levels[levels.length - 1]![0]!];
  while (rank[longest[0]!]! > 0) longest.unshift(all.find((j) => below[j]![longest[0]!] && rank[j] === rank[longest[0]!]! - 1)!);

  const covers: [number, number][] = [];
  let comparable = 0;
  for (const i of all)
    for (const j of all)
      if (below[i]![j]) {
        comparable++;
        if (!all.some((k) => below[i]![k] && below[k]![j])) covers.push([i, j]);
      }
  const w = antichain.length;
  const h = longest.length;
  const nm = (xs: number[]) => xs.map((i) => names[i]!).join(', ');
  return {
    input,
    chains,
    antichain,
    levels,
    longest,
    covers,
    incomparable: (n * (n - 1)) / 2 - comparable,
    answer: `Width ${w}: the largest antichain is {${nm(antichain)}}, and ${w} chain${w === 1 ? '' : 's'} cover${w === 1 ? 's' : ''} everything. Height ${h}: the longest chain is ${longest.map((i) => names[i]!).join(' < ')}.`,
  };
}
