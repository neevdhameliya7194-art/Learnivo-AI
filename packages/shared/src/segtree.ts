/**
 * Segment trees for range queries: build over an array, answer a sum, minimum or maximum over
 * [l, r], and update one element, showing which nodes are used, split or skipped.
 * Node 1 covers the whole array; node i has children 2i and 2i + 1. Deterministic, no AI.
 */

export type SegOp = 'sum' | 'min' | 'max';

export const SEG_LIMITS = { maxLength: 16, maxAbs: 1e6 } as const;

export interface SegInput {
  values: number[];
  op: SegOp;
  /** Query range, 0-based and inclusive. */
  l: number;
  r: number;
  /** Optional point update applied after the query: set values[index] = value. */
  update?: { index: number; value: number };
}

export interface SegNode {
  id: number;
  lo: number;
  hi: number;
  value: number;
  depth: number;
}

export type Visit = 'used' | 'split' | 'skipped';

export interface SegVisit {
  id: number;
  lo: number;
  hi: number;
  kind: Visit;
}

export interface SegResult {
  input: SegInput;
  nodes: SegNode[];
  answer: number;
  visits: SegVisit[];
  /** Nodes changed by the update, leaf first; empty with no update. */
  updated: SegNode[];
  /** Tree after the update (same as nodes with no update). */
  after: SegNode[];
  summary: string;
}

const combine = (op: SegOp, a: number, b: number) => (op === 'sum' ? a + b : op === 'min' ? Math.min(a, b) : Math.max(a, b));
export const SEG_OP_NAME: Record<SegOp, string> = { sum: 'sum', min: 'minimum', max: 'maximum' };

function build(values: number[], op: SegOp): Map<number, SegNode> {
  const nodes = new Map<number, SegNode>();
  const go = (id: number, lo: number, hi: number, depth: number): number => {
    const value = lo === hi ? values[lo]! : combine(op, go(2 * id, lo, Math.floor((lo + hi) / 2), depth + 1), go(2 * id + 1, Math.floor((lo + hi) / 2) + 1, hi, depth + 1));
    nodes.set(id, { id, lo, hi, value, depth });
    return value;
  };
  go(1, 0, values.length - 1, 0);
  return nodes;
}

const ordered = (m: Map<number, SegNode>) => [...m.values()].sort((a, b) => a.depth - b.depth || a.lo - b.lo);

export function parseSeg(valuesText: string, op: SegOp, lText: string, rText: string, updateText: string): { values?: SegInput; error?: string } {
  const parts = valuesText.split(/[\s,]+/).filter(Boolean);
  if (parts.length < 2) return { error: 'Type at least two numbers for the array.' };
  if (parts.length > SEG_LIMITS.maxLength) return { error: `Use at most ${SEG_LIMITS.maxLength} numbers.` };
  const values: number[] = [];
  for (const p of parts) {
    if (!/^-?\d+$/.test(p) || Math.abs(Number(p)) > SEG_LIMITS.maxAbs) return { error: `"${p}" is not a whole number from −${SEG_LIMITS.maxAbs} to ${SEG_LIMITS.maxAbs}.` };
    values.push(Number(p));
  }
  const n = values.length;
  const l = Number(lText.trim());
  const r = Number(rText.trim());
  if (!/^\d+$/.test(lText.trim()) || !/^\d+$/.test(rText.trim())) return { error: 'Give the query range as two positions, counting from 0.' };
  if (l > r) return { error: `The range starts at ${l} but ends at ${r}. Put the smaller position first.` };
  if (r >= n) return { error: `Position ${r} is past the end: the array has positions 0 to ${n - 1}.` };
  let update: SegInput['update'];
  const u = updateText.trim();
  if (u) {
    const m = /^(\d+)\s*(?:=|to|,|\s)\s*(-?\d+)$/.exec(u);
    if (!m) return { error: 'Write the update as position = new value, such as 3 = 10.' };
    const index = Number(m[1]);
    if (index >= n) return { error: `Position ${index} is past the end: the array has positions 0 to ${n - 1}.` };
    update = { index, value: Number(m[2]) };
  }
  return { values: { values, op, l, r, update } };
}

export function solveSeg(input: SegInput): SegResult {
  const { values, op, l, r } = input;
  const tree = build(values, op);
  const visits: SegVisit[] = [];
  const query = (id: number): number | null => {
    const node = tree.get(id)!;
    if (node.hi < l || node.lo > r) {
      visits.push({ id, lo: node.lo, hi: node.hi, kind: 'skipped' });
      return null;
    }
    if (l <= node.lo && node.hi <= r) {
      visits.push({ id, lo: node.lo, hi: node.hi, kind: 'used' });
      return node.value;
    }
    visits.push({ id, lo: node.lo, hi: node.hi, kind: 'split' });
    const a = query(2 * id);
    const b = query(2 * id + 1);
    return a === null ? b : b === null ? a : combine(op, a, b);
  };
  const answer = query(1)!;
  let updated: SegNode[] = [];
  let after = ordered(tree);
  if (input.update) {
    const next = values.slice();
    next[input.update.index] = input.update.value;
    const t2 = build(next, op);
    after = ordered(t2);
    updated = after.filter((nd) => nd.lo <= input.update!.index && input.update!.index <= nd.hi).sort((a, b) => b.depth - a.depth);
  }
  const used = visits.filter((v) => v.kind === 'used');
  const summary = `${SEG_OP_NAME[op][0]!.toUpperCase()}${SEG_OP_NAME[op].slice(1)} of positions ${l} to ${r} = ${answer}, combined from ${used.length} node${used.length === 1 ? '' : 's'} (${used.map((v) => `[${v.lo}, ${v.hi}]`).join(', ')}); ${visits.length} node${visits.length === 1 ? '' : 's'} visited.`;
  return { input, nodes: ordered(tree), answer, visits, updated, after, summary };
}
