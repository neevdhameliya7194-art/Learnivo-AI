/**
 * Binomial heaps: a min-heap kept as a forest of binomial trees, at most one of each degree.
 * Joining two heaps works like adding two binary numbers: two trees of degree k link into one of
 * degree k + 1, which is carried to the next column. Taking out the minimum removes a root and
 * joins its children back. Deterministic, no AI.
 */

export const BINOM_LIMITS = { maxKeys: 12, maxKey: 99 } as const;

export type BinomOp = 'union' | 'extract';

export interface BinomTree {
  key: number;
  /** Children, largest degree first. The degree of the tree is kids.length. */
  kids: BinomTree[];
}

/** Trees by degree: forest[k] has 2^k keys, or is null. */
export type BinomForest = (BinomTree | null)[];

export interface BinomInput {
  op: BinomOp;
  a: number[];
  b: number[];
}

export interface BinomStep {
  /** The column: trees of degree k. */
  k: number;
  a: BinomTree | null;
  b: BinomTree | null;
  carryIn: BinomTree | null;
  out: BinomTree | null;
  carryOut: BinomTree | null;
  /** The finished trees after this step. */
  done: BinomForest;
  note: string;
}

export interface BinomResult {
  input: BinomInput;
  /** The two forests being joined. For "extract" these are what is left and the children of the removed root. */
  left: BinomForest;
  right: BinomForest;
  /** Only for "extract": the heap before, the key removed and the degree of its tree. */
  before: BinomForest | null;
  removed: number | null;
  removedDegree: number | null;
  steps: BinomStep[];
  heap: BinomForest;
  size: number;
  links: number;
  min: number;
  answer: string;
}

export const BINOM_EXAMPLES: { label: string; op: BinomOp; a: string; b: string }[] = [
  { label: 'Join 7 and 3 keys', op: 'union', a: '12 5 30 8 21 3 17', b: '9 25 6' },
  { label: 'No carry', op: 'union', a: '14 2 19 7', b: '11 4' },
  { label: 'Take out the minimum', op: 'extract', a: '15 4 22 9 31 1 18 27 6 12 40', b: '' },
];

const SUBS = '₀₁₂₃₄₅₆₇₈₉';
/** The name of a tree by degree, such as B₂. */
export function binomName(k: number): string {
  return `B${String(k).split('').map((d) => SUBS[Number(d)]).join('')}`;
}

export function parseBinomHeap(op: BinomOp, aText: string, bText: string): { values?: BinomInput; error?: string } {
  const L = BINOM_LIMITS;
  const read = (text: string, name: string): { keys?: number[]; error?: string } => {
    const parts = text.split(/[\s,]+/).filter(Boolean);
    if (!parts.length) return { error: `${name} needs at least one key.` };
    if (parts.length > L.maxKeys) return { error: `${name}: use at most ${L.maxKeys} keys.` };
    const bad = parts.find((p) => !/^\d+$/.test(p) || Number(p) > L.maxKey);
    if (bad !== undefined) return { error: `“${bad}” is not a whole number from 0 to ${L.maxKey}.` };
    return { keys: parts.map(Number) };
  };
  const a = read(aText, op === 'union' ? 'Heap A' : 'The heap');
  if (!a.keys) return { error: a.error };
  if (op === 'extract') {
    if (a.keys.length < 2) return { error: 'Give at least 2 keys, so that something is left.' };
    return { values: { op, a: a.keys, b: [] } };
  }
  const b = read(bText, 'Heap B');
  if (!b.keys) return { error: b.error };
  return { values: { op, a: a.keys, b: b.keys } };
}

/** Links two trees of the same degree: the larger root becomes the first child of the smaller. */
export function binomLink(p: BinomTree, q: BinomTree): BinomTree {
  const [top, low] = q.key < p.key ? [q, p] : [p, q];
  return { key: top.key, kids: [low, ...top.kids] };
}

export function binomSize(f: BinomForest): number {
  return f.reduce((s, t, k) => s + (t ? 2 ** k : 0), 0);
}

export function binomUnion(left: BinomForest, right: BinomForest): { heap: BinomForest; steps: BinomStep[]; links: number } {
  const steps: BinomStep[] = [];
  const heap: BinomForest = [];
  let carry: BinomTree | null = null;
  let links = 0;
  for (let k = 0; k < Math.max(left.length, right.length) || carry; k++) {
    const [a, b, carryIn]: [BinomTree | null, BinomTree | null, BinomTree | null] = [left[k] ?? null, right[k] ?? null, carry];
    const here = [a, b, carryIn].filter((t): t is BinomTree => t !== null);
    let out: BinomTree | null = null;
    let carryOut: BinomTree | null = null;
    const B = binomName(k);
    let note: string;
    if (here.length === 0) note = `No ${B} anywhere, so this column stays empty.`;
    else if (here.length === 1) {
      out = here[0]!;
      note = `Only one ${B} (root ${out.key}), so it goes straight into the result.`;
    } else {
      const [p, q] = here.length === 3 ? [a!, b!] : [here[0]!, here[1]!];
      if (here.length === 3) out = carryIn;
      carryOut = binomLink(p, q);
      links++;
      const low = q.key < p.key ? p : q;
      const tie = p.key === q.key;
      note = `${here.length === 3 ? `Three ${B}: the carried one (root ${carryIn!.key}) stays. ` : `Two ${B}. `}Link the ${here.length === 3 ? 'other two' : 'pair'}: ${tie ? `both roots are ${p.key}, so either may win` : `${carryOut.key} < ${low.key}, so ${low.key} goes under ${carryOut.key}`}. Carry the new ${binomName(k + 1)}.`;
    }
    heap[k] = out;
    steps.push({ k, a, b, carryIn, out, carryOut, done: heap.slice(), note });
    carry = carryOut;
  }
  return { heap, steps, links };
}

/** Builds a heap by inserting the keys one by one. */
export function binomBuild(keys: readonly number[]): BinomForest {
  return keys.reduce<BinomForest>((h, key) => binomUnion(h, [{ key, kids: [] }]).heap, []);
}

const names = (f: BinomForest) => f.map((t, k) => (t ? binomName(k) : '')).filter(Boolean).reverse();
const listed = (s: string[]) => (s.length < 2 ? s.join('') : `${s.slice(0, -1).join(', ')} and ${s[s.length - 1]}`);

export function solveBinomHeap(input: BinomInput): BinomResult {
  let left = binomBuild(input.a);
  let right: BinomForest = input.op === 'union' ? binomBuild(input.b) : [];
  let before: BinomForest | null = null;
  let removed: number | null = null;
  let removedDegree: number | null = null;
  if (input.op === 'extract') {
    before = left;
    const at = left.reduce((m, t, k) => (t && (m < 0 || t.key < left[m]!.key) ? k : m), -1);
    const gone = left[at]!;
    removed = gone.key;
    removedDegree = at;
    right = gone.kids.slice().reverse();
    left = left.map((t, k) => (k === at ? null : t));
  }
  const { heap, steps, links } = binomUnion(left, right);
  const size = binomSize(heap);
  const min = Math.min(...heap.filter((t): t is BinomTree => t !== null).map((t) => t.key));
  const shape = `${size} key${size === 1 ? '' : 's'}: ${size} = ${size.toString(2)} in binary, so the heap is ${listed(names(heap))}. Minimum ${min}.`;
  const answer = removed === null ? shape : `Removed ${removed}. ${shape}`;
  return { input, left, right, before, removed, removedDegree, steps, heap, size, links, min, answer };
}
