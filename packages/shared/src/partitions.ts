/**
 * Integer partitions: the ways to write n as a sum of positive whole numbers when the order does
 * not matter. Lists them, counts them with a table, draws the Ferrers diagram, its conjugate and
 * its Durfee square. Deterministic, no AI.
 */

export const PARTITION_LIMITS = { maxN: 20 } as const;

export type PartitionRule = 'all' | 'distinct' | 'odd' | 'parts' | 'largest' | 'self';
export const PARTITION_RULES: { id: PartitionRule; name: string }[] = [
  { id: 'all', name: 'All' },
  { id: 'distinct', name: 'Different parts' },
  { id: 'odd', name: 'Odd parts' },
  { id: 'parts', name: 'Exactly k parts' },
  { id: 'largest', name: 'Largest part k' },
  { id: 'self', name: 'Self-conjugate' },
];

export interface PartitionInput {
  n: number;
  rule: PartitionRule;
  /** Used by the rules "parts" and "largest", otherwise 0. */
  k: number;
}

export interface PartitionResult {
  input: PartitionInput;
  /** Every partition that follows the rule, largest first part first. */
  list: number[][];
  /** p(n), with no rule. */
  total: number;
  /** p(0) … p(n) */
  sequence: number[];
  /** ways[j][m]: partitions of m that use parts of at most j. */
  ways: number[][];
  lines: string[];
  answer: string;
}

export function parsePartition(f: { n: string; rule: PartitionRule; k: string }): { values?: PartitionInput; error?: string } {
  const n = Number(f.n.trim() || NaN);
  if (!Number.isInteger(n) || n < 1 || n > PARTITION_LIMITS.maxN) return { error: `n must be a whole number from 1 to ${PARTITION_LIMITS.maxN}.` };
  if (f.rule !== 'parts' && f.rule !== 'largest') return { values: { n, rule: f.rule, k: 0 } };
  const k = Number(f.k.trim() || NaN);
  if (!Number.isInteger(k) || k < 1 || k > n) return { error: `k must be a whole number from 1 to ${n}.` };
  return { values: { n, rule: f.rule, k } };
}

/** Flip the diagram: column lengths become the parts. */
export const conjugatePartition = (p: readonly number[]): number[] => Array.from({ length: p[0] ?? 0 }, (_, i) => p.filter((x) => x > i).length);

/** Side of the largest square that fits in the top left corner of the diagram. */
export const durfeeSide = (p: readonly number[]): number => p.filter((x, i) => x >= i + 1).length;

export function listPartitions(n: number, most = n): number[][] {
  if (n === 0) return [[]];
  return Array.from({ length: Math.min(n, most) }, (_, i) => Math.min(n, most) - i).flatMap((first) => listPartitions(n - first, first).map((rest) => [first, ...rest]));
}

const RULE_TEXT: Record<PartitionRule, (k: number) => string> = {
  all: () => '',
  distinct: () => ' into different parts',
  odd: () => ' into odd parts',
  parts: (k) => ` into exactly ${k} part${k === 1 ? '' : 's'}`,
  largest: (k) => ` with largest part ${k}`,
  self: () => ' that equal their own conjugate',
};
/** The rule in words, to follow "partitions of n". */
export const partitionRuleText = (rule: PartitionRule, k: number): string => RULE_TEXT[rule](k);

export function solvePartition(input: PartitionInput): PartitionResult {
  const { n, rule, k } = input;
  // One row for each new part size j: either no part j is used, or one is taken off.
  const ways: number[][] = [Array.from({ length: n + 1 }, (_, m) => (m === 0 ? 1 : 0))];
  for (let j = 1; j <= n; j++) {
    const row: number[] = [];
    for (let m = 0; m <= n; m++) row.push(ways[j - 1]![m]! + (m >= j ? row[m - j]! : 0));
    ways.push(row);
  }
  const everything = listPartitions(n);
  const keep: Record<PartitionRule, (p: number[]) => boolean> = {
    all: () => true,
    distinct: (p) => new Set(p).size === p.length,
    odd: (p) => p.every((x) => x % 2 === 1),
    parts: (p) => p.length === k,
    largest: (p) => p[0] === k,
    self: (p) => conjugatePartition(p).join() === p.join(),
  };
  const list = everything.filter(keep[rule]);
  const count = (id: PartitionRule) => everything.filter(keep[id]).length;
  const total = ways[n]![n]!;
  const sequence = ways[n]!.slice();
  const below = ways[Math.max(0, k - 1)]![n]!;
  const why: Record<PartitionRule, string> = {
    all: `Table: p(${n}) = ${ways[n - 1]![n]} without a part ${n}, plus ${ways[n]![0]} with one = ${total}.`,
    distinct: `Euler’s theorem: as many partitions into different parts (${count('distinct')}) as into odd parts (${count('odd')}).`,
    odd: `Euler’s theorem: as many partitions into odd parts (${count('odd')}) as into different parts (${count('distinct')}).`,
    parts: `Flipping the diagram turns ${k} part${k === 1 ? '' : 's'} into a largest part of ${k}, so both counts are ${list.length}. Table: ${ways[k]![n]} with parts up to ${k}, minus ${below} with parts up to ${k - 1}.`,
    largest: `Flipping the diagram turns a largest part of ${k} into ${k} part${k === 1 ? '' : 's'}, so both counts are ${list.length}. Table: ${ways[k]![n]} with parts up to ${k}, minus ${below} with parts up to ${k - 1}.`,
    self: `As many as partitions into different odd parts: unfold each hook of the diagram into one odd row. For ${n} that is ${everything.filter((p) => keep.distinct(p) && keep.odd(p)).length}.`,
  };
  const text = partitionRuleText(rule, k);
  return {
    input,
    list,
    total,
    sequence,
    ways,
    lines: [why[rule], `p(0) to p(${n}): ${sequence.join(', ')}.`],
    answer: rule === 'all' ? `p(${n}) = ${total}: ${n} can be split in ${total} way${total === 1 ? '' : 's'}.` : `${list.length} of the ${total} partition${total === 1 ? '' : 's'} of ${n} ${rule === 'self' ? (list.length === 1 ? 'equals its own conjugate' : 'equal their own conjugate') : rule === 'largest' ? `${list.length === 1 ? 'has' : 'have'} largest part ${k}` : `${list.length === 1 ? 'is' : 'are'}${text}`}.`,
  };
}
