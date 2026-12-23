/**
 * Garbage collection of a small heap, three ways.
 *   mark–sweep          mark everything the roots reach, then free what is not marked, in place
 *   copying (Cheney)    copy reachable objects into an empty half, breadth first; the rest is dropped
 *   reference counting  free an object when nothing points to it; a circle keeps itself alive
 * Objects lie next to each other in the order typed, from address 0. Sizes are in words.
 * Deterministic, no AI.
 */

export const GC_LIMITS = { objects: 10, size: 9 } as const;
export type GcMode = 'mark' | 'copy' | 'count';

export interface GcObject {
  name: string;
  size: number;
  refs: string[];
}

export interface GcInput {
  objects: GcObject[];
  roots: string[];
  mode: GcMode;
}

export interface GcBlock {
  /** Empty for free words. */
  name: string;
  start: number;
  size: number;
}

export interface GcStep {
  /** Objects known to be alive so far (marked, copied, or with a count above zero). */
  alive: string[];
  /** The object this step works on; empty when there is none. */
  now: string;
  heap: GcBlock[];
  /** The other half (copying only). */
  to: GcBlock[];
  /** Reference counts (counting only). */
  counts: Record<string, number>;
  note: string;
}

export interface GcResult {
  input: GcInput;
  reachable: string[];
  garbage: string[];
  /** Garbage that reference counting never frees. */
  leaked: string[];
  liveWords: number;
  garbageWords: number;
  total: number;
  steps: GcStep[];
  /** Free blocks after the collection, neighbours joined. */
  holes: GcBlock[];
  answer: string;
}

export function parseGc(objectsText: string, rootsText: string, mode: GcMode): { values?: GcInput; error?: string } {
  const objects: GcObject[] = [];
  for (const part of objectsText.split(/[;\n]+/).map((s) => s.trim().toUpperCase()).filter(Boolean)) {
    const m = /^([A-Z])\s*(\d+)?\s*(?::\s*(.*))?$/.exec(part);
    if (!m) return { error: `"${part}" is not an object. Write its letter, its size, a colon and what it points to, such as A 2: B C.` };
    const size = m[2] === undefined ? 1 : Number(m[2]);
    if (size < 1 || size > GC_LIMITS.size) return { error: `${m[1]} must have a size of 1 to ${GC_LIMITS.size} words.` };
    if (objects.some((o) => o.name === m[1])) return { error: `${m[1]} is described twice.` };
    const refs = (m[3] ?? '').split(/[\s,]+/).filter(Boolean);
    const twice = refs.find((x, i) => refs.indexOf(x) !== i);
    if (twice) return { error: `${m[1]} points to ${twice} twice. Write it once.` };
    objects.push({ name: m[1]!, size, refs });
  }
  if (!objects.length) return { error: 'Type at least one object, such as A 2: B C.' };
  if (objects.length > GC_LIMITS.objects) return { error: `Use at most ${GC_LIMITS.objects} objects.` };
  const known = new Set(objects.map((o) => o.name));
  for (const o of objects) for (const x of o.refs) if (!known.has(x)) return { error: `${o.name} points to ${x}, but there is no object ${x}.` };
  const roots = [...new Set(rootsText.toUpperCase().split(/[\s,]+/).filter(Boolean))];
  for (const x of roots) if (!known.has(x)) return { error: `The root ${x} is not one of the objects.` };
  return { values: { objects, roots, mode } };
}

const words = (n: number) => `${n} word${n === 1 ? '' : 's'}`;
const list = (xs: string[]) => (xs.length ? xs.join(', ') : 'none');

export function solveGc(input: GcInput): GcResult {
  const { objects, roots, mode } = input;
  const by = new Map(objects.map((o) => [o.name, o]));
  const total = objects.reduce((s, o) => s + o.size, 0);
  let at = 0;
  const layout: GcBlock[] = objects.map((o) => {
    const b = { name: o.name, start: at, size: o.size };
    at += o.size;
    return b;
  });
  const sizeOf = (names: string[]) => names.reduce((s, n) => s + by.get(n)!.size, 0);
  const steps: GcStep[] = [];
  /** The heap with the freed objects as free words, neighbours joined. */
  const without = (freed: Set<string>): GcBlock[] => {
    const out: GcBlock[] = [];
    for (const b of layout) {
      const free = freed.has(b.name);
      const prev = out.at(-1);
      if (free && prev && prev.name === '') prev.size += b.size;
      else out.push({ ...b, name: free ? '' : b.name });
    }
    return out;
  };

  // Marking, used by every mode to know what is really reachable.
  const marked = [...roots];
  const stack = [...roots];
  const push = (now: string, note: string) => mode === 'mark' && steps.push({ alive: [...marked], now, heap: layout, to: [], counts: {}, note });
  push('', roots.length ? `Mark the roots ${list(roots)} and put them on the stack.` : 'There are no roots, so nothing can be marked.');
  while (stack.length) {
    const x = stack.pop()!;
    const fresh = by.get(x)!.refs.filter((n) => !marked.includes(n));
    marked.push(...fresh);
    stack.push(...fresh);
    const why = by.get(x)!.refs.length === 0 ? 'It points to nothing.' : fresh.length ? `Newly marked: ${list(fresh)}.` : 'Everything it points to is marked already.';
    push(x, `Take ${x} from the stack. ${why} Stack: ${stack.length ? stack.join(' ') : 'empty'}.`);
  }
  const reachable = objects.map((o) => o.name).filter((n) => marked.includes(n));
  const garbage = objects.map((o) => o.name).filter((n) => !marked.includes(n));

  // Reference counting: also worked out in every mode, to show what it would leave behind.
  const counts: Record<string, number> = Object.fromEntries(objects.map((o) => [o.name, 0]));
  for (const x of roots) counts[x]!++;
  for (const o of objects) for (const x of o.refs) counts[x]!++;
  const gone = new Set<string>();
  const alive = () => objects.map((o) => o.name).filter((n) => !gone.has(n));
  const tell = (now: string, note: string) => mode === 'count' && steps.push({ alive: alive(), now, heap: without(gone), to: [], counts: { ...counts }, note });
  tell('', `Count the pointers to each object, roots included: ${objects.map((o) => `${o.name} = ${counts[o.name]}`).join(', ')}.`);
  for (;;) {
    const next = objects.find((o) => !gone.has(o.name) && counts[o.name] === 0);
    if (!next) break;
    gone.add(next.name);
    const lowered = next.refs.filter((x) => x !== next.name);
    for (const x of lowered) counts[x]!--;
    tell(next.name, `Nothing points to ${next.name}: free its ${words(next.size)}. ${lowered.length ? `Its pointers go too: ${lowered.map((x) => `${x} = ${counts[x]}`).join(', ')}.` : 'It pointed to nothing else.'}`);
  }
  const leaked = garbage.filter((n) => !gone.has(n));
  tell('', leaked.length ? `No count is 0 any more. ${list(leaked)} cannot be reached, but ${leaked.length === 1 ? 'it still points to itself' : 'something still points to each of them'}. Lost: ${words(sizeOf(leaked))}.` : 'No count is 0 any more, and everything left can be reached. Nothing is lost.');

  if (mode === 'mark') {
    const freed = new Set<string>();
    for (const b of layout) {
      const keep = marked.includes(b.name);
      if (!keep) freed.add(b.name);
      steps.push({ alive: reachable, now: b.name, heap: without(freed), to: [], counts: {}, note: keep ? `Sweep: ${b.name} is marked. Keep it and clear the mark.` : `Sweep: ${b.name} is not marked. Free ${b.size === 1 ? `word ${b.start}` : `words ${b.start} to ${b.start + b.size - 1}`}.` });
    }
  }

  if (mode === 'copy') {
    const to: GcBlock[] = [];
    let free = 0;
    const copy = (n: string) => {
      const b = { name: n, start: free, size: by.get(n)!.size };
      to.push(b);
      free += b.size;
      return `${n} to ${b.start}`;
    };
    const has = (n: string) => to.some((b) => b.name === n);
    const show = (now: string, heap: GcBlock[], note: string) => steps.push({ alive: to.map((b) => b.name), now, heap, to: to.map((b) => ({ ...b })), counts: {}, note });
    const first = roots.map(copy);
    show('', layout, first.length ? `Copy the roots into the empty half: ${first.join(', ')}. Each old place keeps the new address.` : 'There are no roots, so nothing is copied.');
    for (let scan = 0; scan < to.length; scan++) {
      const x = to[scan]!.name;
      const refs = by.get(x)!.refs;
      const old = refs.filter(has);
      const done = refs.filter((n) => !has(n)).map(copy);
      show(x, layout, `Scan the copy of ${x}. ${refs.length === 0 ? 'It points to nothing.' : `${done.length ? `Copy ${done.join(', ')}. ` : ''}${old.length ? `Already copied: ${list(old)}. ` : ''}Its pointers now hold the new addresses.`}`);
    }
    show('', [{ name: '', start: 0, size: total }], `Scan has caught up with free = ${free}. The old half is dropped as a whole, and the two halves change roles.`);
  }

  const kept = mode === 'count' ? alive() : reachable;
  const end = steps.at(-1)!;
  const holes = mode === 'copy' ? (total - sizeOf(kept) > 0 ? [{ name: '', start: sizeOf(kept), size: total - sizeOf(kept) }] : []) : end.heap.filter((b) => b.name === '');
  const liveWords = sizeOf(reachable);
  const garbageWords = sizeOf(garbage);
  const base = `${reachable.length ? `Reachable: ${reachable.join(', ')} (${words(liveWords)}).` : 'Nothing is reachable.'} ${garbage.length ? `Garbage: ${garbage.join(', ')} (${words(garbageWords)}).` : 'There is no garbage.'}`;
  const largest = Math.max(0, ...holes.map((h) => h.size));
  let tail = '';
  if (garbage.length) {
    if (mode === 'mark') tail = holes.length === 1 ? ' Mark–sweep frees it as one block.' : ` Mark–sweep leaves ${holes.length} separate holes; the largest has ${words(largest)}.`;
    else if (mode === 'copy') tail = ` Copying moves ${words(liveWords)} and leaves one free block of ${words(largest)}.`;
    else tail = leaked.length ? ` Reference counting never frees ${list(leaked)} (${words(sizeOf(leaked))}).` : ' Reference counting frees all of it.';
  }
  return { input, reachable, garbage, leaked, liveWords, garbageWords, total, steps, holes, answer: base + tail };
}
