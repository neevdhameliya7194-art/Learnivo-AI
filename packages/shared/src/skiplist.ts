/**
 * Skip list search and insertion (Pugh's algorithm). Every key has a height (how many levels its
 * tower reaches); level 1 is an ordinary sorted linked list and each higher level skips over keys.
 * Search starts at the head on the top level, moves right while the next key is smaller than the
 * target and goes down otherwise. The last node seen on each level is update[level]: the node whose
 * pointer changes when the target is inserted. Heights are chosen by the student instead of coin
 * flips, so the lab is deterministic. No AI.
 */

export const SKIPLIST_LIMITS = { maxKeys: 16, maxKey: 999, maxHeight: 5 } as const;

export interface SkipKey {
  key: number;
  height: number;
}

export interface SkipInput {
  /** Sorted by key, each key once. */
  keys: SkipKey[];
  target: number;
  /** Height of the target's tower if it is inserted. */
  newHeight: number;
}

export interface SkipStep {
  level: number;
  /** The node the search stands on after this step (null = the head). */
  at: number | null;
  /** The node it compared with (null = NIL, the end of the level). */
  next: number | null;
  kind: 'right' | 'down' | 'found' | 'missing';
  note: string;
}

export interface SkipResult {
  input: SkipInput;
  levels: number;
  steps: SkipStep[];
  comparisons: number;
  found: boolean;
  /** update[level − 1]: the last node on that level before the search went down (null = head). */
  update: (number | null)[];
  /** Comparisons a scan of level 1 alone would make. */
  linear: number;
  pointers: number;
  /** The list after inserting the target, when it was missing. */
  after: SkipKey[] | null;
  answer: string;
}

const ERR_EMPTY = 'Type the keys with their heights, such as 3:1 6:2 9:3.';

export function parseSkipList(keysText: string, targetText: string, newHeight: number): { values?: SkipInput; error?: string } {
  const tokens = keysText
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length) return { error: ERR_EMPTY };
  if (tokens.length > SKIPLIST_LIMITS.maxKeys) return { error: `Use at most ${SKIPLIST_LIMITS.maxKeys} keys.` };
  const keys: SkipKey[] = [];
  for (const t of tokens) {
    const m = /^(\d{1,3})(?::(\d{1,2}))?$/.exec(t);
    if (!m) return { error: `"${t}" is not a key. Write a whole number from 0 to ${SKIPLIST_LIMITS.maxKey}, with an optional height such as 12:3.` };
    const key = Number(m[1]);
    const height = m[2] === undefined ? 1 : Number(m[2]);
    if (height < 1 || height > SKIPLIST_LIMITS.maxHeight) return { error: `Key ${key} has height ${height}. Heights go from 1 to ${SKIPLIST_LIMITS.maxHeight}.` };
    if (keys.some((k) => k.key === key)) return { error: `Key ${key} appears twice. A skip list holds each key once.` };
    keys.push({ key, height });
  }
  keys.sort((a, b) => a.key - b.key);
  const tt = targetText.trim();
  if (!/^\d{1,3}$/.test(tt)) return { error: `The key to find is a whole number from 0 to ${SKIPLIST_LIMITS.maxKey}.` };
  if (!Number.isInteger(newHeight) || newHeight < 1 || newHeight > SKIPLIST_LIMITS.maxHeight) return { error: `The height for a new key is a whole number from 1 to ${SKIPLIST_LIMITS.maxHeight}.` };
  return { values: { keys, target: Number(tt), newHeight } };
}

/** The next node after `from` (null = head) on a level, or null for NIL. */
export function skipNext(keys: SkipKey[], from: number | null, level: number): number | null {
  for (const k of keys) if ((from === null || k.key > from) && k.height >= level) return k.key;
  return null;
}

const nm = (x: number | null) => (x === null ? 'the head' : String(x));

export function solveSkipList(input: SkipInput): SkipResult {
  const { keys, target: t, newHeight } = input;
  const levels = Math.max(1, ...keys.map((k) => k.height));
  const steps: SkipStep[] = [];
  const update: (number | null)[] = Array.from({ length: levels }, () => null);
  let x: number | null = null;
  let comparisons = 0;
  let found = false;
  for (let i = levels; i >= 1; i--) {
    for (;;) {
      const nx = skipNext(keys, x, i);
      if (nx !== null) comparisons++;
      if (nx !== null && nx < t) {
        x = nx;
        steps.push({ level: i, at: x, next: nx, kind: 'right', note: `Level ${i}: ${nx} < ${t}, so move right to ${nx}.` });
        continue;
      }
      update[i - 1] = x;
      if (i > 1) {
        const why = nx === null ? `after ${nm(x)} comes NIL (the end)` : `the next key is ${nx} ≥ ${t}`;
        steps.push({ level: i, at: x, next: nx, kind: 'down', note: `Level ${i}: ${why}, so go down to level ${i - 1}.` });
      } else {
        found = nx === t;
        const note =
          nx === null ? `Level 1: after ${nm(x)} comes NIL, so ${t} is not in the list.` : found ? `Level 1: the next key is ${nx} = ${t}: found.` : `Level 1: the next key is ${nx} > ${t}, so ${t} is not in the list.`;
        steps.push({ level: 1, at: x, next: nx, kind: found ? 'found' : 'missing', note });
      }
      break;
    }
  }
  const less = keys.filter((k) => k.key < t).length;
  const linear = found ? less + 1 : Math.min(keys.length, less + 1);
  const pointers = keys.reduce((s, k) => s + k.height, 0);
  let after: SkipKey[] | null = null;
  let answer: string;
  if (found) {
    answer = `${t} found with ${comparisons} key comparison${comparisons === 1 ? '' : 's'}; a scan of level 1 alone needs ${linear}.`;
  } else {
    after = [...keys, { key: t, height: newHeight }].sort((a, b) => a.key - b.key);
    const preds = Array.from({ length: newHeight }, (_, k) => (k < levels ? update[k]! : null));
    const list = preds.map((p, k) => `level ${k + 1} after ${nm(p)}`).join(', ');
    answer = `${t} is not in the list (${comparisons} key comparison${comparisons === 1 ? '' : 's'}). Inserting it with height ${newHeight} links it in at ${list}.`;
  }
  return { input, levels, steps, comparisons, found, update, linear, pointers, after, answer };
}
