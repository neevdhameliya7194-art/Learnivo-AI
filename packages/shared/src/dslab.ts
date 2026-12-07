/**
 * Data structures: hashing with chaining and open addressing, and binary heaps.
 * Deterministic, no AI.
 */

export const DS_LIMITS = { maxTable: 31, maxKeys: 24, maxKey: 99999, maxHeap: 15, maxHeapValue: 999 } as const;

export type HashMethod = 'chaining' | 'linear' | 'quadratic' | 'double';
export const HASH_INFO: Record<HashMethod, { name: string; rule: string }> = {
  chaining: { name: 'Separate chaining', rule: 'Every slot holds a list. A key is added to the list of its home slot, so the table never fills up.' },
  linear: { name: 'Linear probing', rule: 'If the home slot is taken, try the next slot, then the next, wrapping round: (h + i) mod m.' },
  quadratic: { name: 'Quadratic probing', rule: 'If the home slot is taken, jump by squares: (h + i²) mod m for i = 1, 2, 3, …' },
  double: { name: 'Double hashing', rule: 'If the home slot is taken, step by a second hash of the key: (h + i × h₂) mod m, with h₂(k) = R − (k mod R).' },
};

/** Non-negative whole numbers separated by spaces or commas. */
export function parseKeys(text: string, max: number, what = 'keys', maxValue: number = DS_LIMITS.maxKey): { keys?: number[]; error?: string } {
  const parts = text.replace(/[−–]/g, '-').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: `Type the ${what}, separated by spaces or commas.` };
  if (parts.length > max) return { error: `Use at most ${max} ${what}.` };
  const keys: number[] = [];
  for (const p of parts) {
    if (!/^-?\d+$/.test(p)) return { error: `"${p}" is not a whole number.` };
    const v = Number(p);
    if (v < 0 || v > maxValue) return { error: `Each value must be from 0 to ${maxValue}.` };
    keys.push(v);
  }
  return { keys };
}

const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};

/** The largest prime below m (used as R in the second hash); 1 when there is none. */
export function primeBelow(m: number): number {
  for (let p = m - 1; p >= 2; p--) if (isPrime(p)) return p;
  return 1;
}

export interface HashStep {
  key: number;
  home: number;
  /** Slots looked at, in order (for chaining, just the home slot). */
  probes: number[];
  /** Where the key went, or null when no free slot was found. */
  slot: number | null;
  collisions: number;
  note: string;
}

export interface HashResult {
  m: number;
  /** One entry per slot: the keys it holds (at most one unless chaining). */
  table: number[][];
  steps: HashStep[];
  totalCollisions: number;
  placed: number;
  failed: number[];
  loadFactor: number;
  /** Average slots looked at to find a key that is in the table. */
  avgProbes: number | null;
  /** R used by double hashing. */
  r: number | null;
  notes: string[];
}

export function checkHash(m: number): string | null {
  if (!Number.isInteger(m) || m < 2 || m > DS_LIMITS.maxTable) return `The table size must be a whole number from 2 to ${DS_LIMITS.maxTable}.`;
  return null;
}

/** Inserts the keys in order with h(k) = k mod m. */
export function hashInsert(keys: readonly number[], m: number, method: HashMethod): HashResult {
  const table: number[][] = Array.from({ length: m }, () => []);
  const steps: HashStep[] = [];
  const failed: number[] = [];
  const r = method === 'double' ? primeBelow(m) : null;
  let probeSum = 0;
  let placed = 0;
  for (const key of keys) {
    const home = key % m;
    if (method === 'chaining') {
      const before = table[home]!.length;
      table[home]!.push(key);
      placed++;
      probeSum += before + 1;
      steps.push({ key, home, probes: [home], slot: home, collisions: before ? 1 : 0, note: `${key} mod ${m} = ${home}. ${before ? `Slot ${home} already holds ${before} key${before === 1 ? '' : 's'}: a collision, so ${key} joins the chain.` : `Slot ${home} is empty.`}` });
      continue;
    }
    const step = method === 'double' ? r! - (key % r!) : 0;
    const probes: number[] = [];
    let slot: number | null = null;
    for (let i = 0; i < m; i++) {
      const s = (home + (method === 'linear' ? i : method === 'quadratic' ? i * i : i * step)) % m;
      probes.push(s);
      if (!table[s]!.length) {
        slot = s;
        break;
      }
    }
    const collisions = slot === null ? probes.length : probes.length - 1;
    const start = `${key} mod ${m} = ${home}.${method === 'double' && collisions ? ` h₂ = ${r} − (${key} mod ${r}) = ${step}.` : ''}`;
    if (slot === null) {
      failed.push(key);
      const full = table.every((t) => t.length);
      steps.push({ key, home, probes, slot, collisions, note: `${start} Tried ${probes.join(', ')}: ${full ? 'the table is full' : `no free slot was reached in ${m} probes, although the table is not full`}. ${key} is not inserted.` });
      continue;
    }
    table[slot]!.push(key);
    placed++;
    probeSum += probes.length;
    steps.push({ key, home, probes, slot, collisions, note: collisions ? `${start} Slot${collisions === 1 ? '' : 's'} ${probes.slice(0, -1).join(', ')} ${collisions === 1 ? 'is' : 'are'} taken (${collisions} collision${collisions === 1 ? '' : 's'}), so it goes to slot ${slot}.` : `${start} Slot ${home} is empty.` });
  }
  const notes: string[] = [];
  if (method === 'quadratic' && !isPrime(m)) notes.push(`${m} is not prime. Quadratic probing is only sure to find a free slot when the table size is prime and the table is at most half full.`);
  if (method === 'double') notes.push(`R = ${r}, the largest prime below the table size.`);
  if (method !== 'chaining' && placed / m > 0.7) notes.push('The load factor is above 0.7: with open addressing, probe sequences get long quickly beyond this point.');
  return { m, table, steps, totalCollisions: steps.reduce((a, s) => a + s.collisions, 0), placed, failed, loadFactor: placed / m, avgProbes: placed ? probeSum / placed : null, r, notes };
}

// ---------- Binary heaps ----------

export type HeapKind = 'max' | 'min';

export interface HeapStep {
  text: string;
  array: number[];
  /** Indices touched in this step. */
  touched: number[];
}

const above = (kind: HeapKind, a: number, b: number) => (kind === 'max' ? a > b : a < b);

function siftDown(a: number[], start: number, kind: HeapKind, steps: HeapStep[]): void {
  let i = start;
  for (;;) {
    const l = 2 * i + 1;
    const r = l + 1;
    let best = i;
    if (l < a.length && above(kind, a[l]!, a[best]!)) best = l;
    if (r < a.length && above(kind, a[r]!, a[best]!)) best = r;
    if (best === i) return;
    const text = `${a[i]} at index ${i} is ${kind === 'max' ? 'smaller' : 'larger'} than its ${kind === 'max' ? 'larger' : 'smaller'} child ${a[best]} at index ${best}: swap.`;
    [a[i], a[best]] = [a[best]!, a[i]!];
    steps.push({ text, array: [...a], touched: [i, best] });
    i = best;
  }
}

/** Bottom-up construction (Floyd): sift down every parent, from the last one to the root. */
export function buildHeap(values: readonly number[], kind: HeapKind): { heap: number[]; steps: HeapStep[]; swaps: number } {
  const a = [...values];
  const steps: HeapStep[] = [{ text: 'Start with the values in the order given, as a complete binary tree in an array.', array: [...a], touched: [] }];
  for (let i = Math.floor(a.length / 2) - 1; i >= 0; i--) {
    const before = steps.length;
    siftDown(a, i, kind, steps);
    if (steps.length === before) steps.push({ text: `${a[i]} at index ${i} is already ${kind === 'max' ? 'at least as large as' : 'at most as small as'} its children: no swap.`, array: [...a], touched: [i] });
  }
  return { heap: a, steps, swaps: steps.filter((s) => s.touched.length === 2).length };
}

export function heapInsert(heap: readonly number[], value: number, kind: HeapKind): { heap: number[]; steps: HeapStep[] } {
  const a = [...heap, value];
  let i = a.length - 1;
  const steps: HeapStep[] = [{ text: `Put ${value} in the next free place, index ${i}.`, array: [...a], touched: [i] }];
  while (i > 0) {
    const p = Math.floor((i - 1) / 2);
    if (!above(kind, a[i]!, a[p]!)) break;
    const text = `${a[i]} is ${kind === 'max' ? 'larger' : 'smaller'} than its parent ${a[p]} at index ${p}: swap.`;
    [a[i], a[p]] = [a[p]!, a[i]!];
    steps.push({ text, array: [...a], touched: [i, p] });
    i = p;
  }
  steps.push({ text: i === 0 ? `${value} is now the root.` : `${value} stops at index ${i}: its parent ${a[Math.floor((i - 1) / 2)]} is ${kind === 'max' ? 'not smaller' : 'not larger'}.`, array: [...a], touched: [i] });
  return { heap: a, steps };
}

export function heapExtract(heap: readonly number[], kind: HeapKind): { heap: number[]; removed: number | null; steps: HeapStep[] } {
  if (!heap.length) return { heap: [], removed: null, steps: [] };
  const a = [...heap];
  const removed = a[0]!;
  const last = a.pop()!;
  const steps: HeapStep[] = [];
  if (!a.length) {
    steps.push({ text: `Remove the root ${removed}. The heap is now empty.`, array: [], touched: [] });
    return { heap: a, removed, steps };
  }
  a[0] = last;
  steps.push({ text: `Remove the root ${removed} and move the last value ${last} to the root.`, array: [...a], touched: [0] });
  siftDown(a, 0, kind, steps);
  steps.push({ text: `The heap property holds again. ${removed} was the ${kind === 'max' ? 'largest' : 'smallest'} value.`, array: [...a], touched: [] });
  return { heap: a, removed, steps };
}

export function isHeap(a: readonly number[], kind: HeapKind): boolean {
  for (let i = 1; i < a.length; i++) if (above(kind, a[i]!, a[Math.floor((i - 1) / 2)]!)) return false;
  return true;
}

/** Where to draw each index of a complete binary tree: x in 0..1 and its level. */
export function heapLayout(n: number): { index: number; x: number; level: number; parent: number | null }[] {
  return Array.from({ length: n }, (_, i) => {
    const level = Math.floor(Math.log2(i + 1));
    const first = 2 ** level - 1;
    return { index: i, x: (i - first + 0.5) / 2 ** level, level, parent: i === 0 ? null : Math.floor((i - 1) / 2) };
  });
}
