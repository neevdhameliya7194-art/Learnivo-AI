/**
 * R-tree on points in the plane (Guttman): insert into the child whose rectangle grows least, split
 * a full node with the quadratic method, and search a window by opening only the nodes whose
 * rectangle meets it. Deterministic, no AI.
 */

export interface RTreeBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface RTreePoint {
  name: string;
  x: number;
  y: number;
}

export interface RTreeNode {
  /** "root", R1, R2, … counted level by level. */
  name: string;
  box: RTreeBox;
  depth: number;
  /** Either points (a leaf) or child nodes. */
  points: RTreePoint[];
  children: RTreeNode[];
  /** Opened by the window search. */
  opened: boolean;
}

export interface RTreeInput {
  points: RTreePoint[];
  max: number;
  window: RTreeBox;
}

export interface RTreeFrame {
  root: RTreeNode;
  added: string;
  splits: number;
  note: string;
}

export interface RTreeResult {
  input: RTreeInput;
  frames: RTreeFrame[];
  found: string[];
  opened: string[];
  nodes: number;
  /** Points that the search looks at in the opened leaves. */
  tested: number;
  height: number;
  lines: string[];
  answer: string;
}

const area = (b: RTreeBox) => (b.x2 - b.x1) * (b.y2 - b.y1);
const join = (a: RTreeBox, b: RTreeBox): RTreeBox => ({ x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2) });
const at = (p: RTreePoint): RTreeBox => ({ x1: p.x, y1: p.y, x2: p.x, y2: p.y });
const n4 = (v: number) => String(Number(v.toPrecision(4)));

export const rtArea = area;
export function rtGrowth(box: RTreeBox, p: { x: number; y: number }): number {
  return area(join(box, { x1: p.x, y1: p.y, x2: p.x, y2: p.y })) - area(box);
}
export function rtMeets(a: RTreeBox, b: RTreeBox): boolean {
  return a.x1 <= b.x2 && b.x1 <= a.x2 && a.y1 <= b.y2 && b.y1 <= a.y2;
}

export function parseRt(f: { points: string; max: number; window: string }): { values?: RTreeInput; error?: string } {
  const num = (s: string) => (/^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN);
  const words = f.points.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (words.length < 2) return { error: 'Type at least 2 points, such as 10 20, 35 60.' };
  if (words.length > 16) return { error: 'Use at most 16 points.' };
  const points: RTreePoint[] = [];
  for (const [i, w] of words.entries()) {
    const v = w.replace(/[()]/g, '').trim().split(/\s+/).map(num);
    if (v.length !== 2 || v.some(Number.isNaN)) return { error: `"${w.slice(0, 14)}" is not a point. Write x and y with a space between, such as 10 20.` };
    if (v.some((x) => x > 100)) return { error: 'The coordinates can be 0 to 100.' };
    const twin = points.find((p) => p.x === v[0] && p.y === v[1]);
    if (twin) return { error: `Points ${twin.name} and ${String.fromCharCode(65 + i)} are at the same place.` };
    points.push({ name: String.fromCharCode(65 + i), x: v[0]!, y: v[1]! });
  }
  const w = f.window.trim().split(/[\s,]+/).map(num);
  if (w.length !== 4 || w.some(Number.isNaN) || w.some((x) => x > 100)) return { error: 'The window needs 4 numbers from 0 to 100: left, bottom, right, top.' };
  const window = { x1: w[0]!, y1: w[1]!, x2: w[2]!, y2: w[3]! };
  if (window.x1 > window.x2 || window.y1 > window.y2) return { error: 'In the window, left must not be larger than right, and bottom not larger than top.' };
  return { values: { points, max: f.max, window } };
}

interface Work {
  box: RTreeBox;
  points: RTreePoint[];
  children: Work[];
}

/** Guttman's quadratic split of entries into two groups with at least `min` entries each. */
function split<E>(entries: E[], boxOf: (e: E) => RTreeBox, min: number): [E[], E[]] {
  let worst = -Infinity;
  let seeds: [number, number] = [0, 1];
  entries.forEach((a, i) => entries.slice(i + 1).forEach((b, k) => {
    const waste = area(join(boxOf(a), boxOf(b))) - area(boxOf(a)) - area(boxOf(b));
    if (waste > worst + 1e-9) [worst, seeds] = [waste, [i, i + 1 + k]];
  }));
  const groups: [E[], E[]] = [[entries[seeds[0]]!], [entries[seeds[1]]!]];
  const boxes: [RTreeBox, RTreeBox] = [boxOf(groups[0][0]!), boxOf(groups[1][0]!)];
  const left = entries.filter((_, i) => i !== seeds[0] && i !== seeds[1]);
  while (left.length) {
    const short = ([0, 1] as const).find((g) => groups[g].length + left.length === min);
    if (short !== undefined) {
      groups[short].push(...left);
      break;
    }
    // Next: the entry that cares most which group it joins.
    let [best, diff] = [0, -1];
    left.forEach((e, i) => {
      const [g0, g1] = boxes.map((b) => area(join(b, boxOf(e))) - area(b)) as [number, number];
      if (Math.abs(g0 - g1) > diff + 1e-9) [best, diff] = [i, Math.abs(g0 - g1)];
    });
    const e = left.splice(best, 1)[0]!;
    const [g0, g1] = boxes.map((b) => area(join(b, boxOf(e))) - area(b)) as [number, number];
    const order = g0 - g1 || area(boxes[0]) - area(boxes[1]) || groups[0].length - groups[1].length;
    const to = Math.abs(order) < 1e-9 || order < 0 ? 0 : 1;
    groups[to].push(e);
    boxes[to] = join(boxes[to], boxOf(e));
  }
  return groups;
}

export function solveRt(input: RTreeInput): RTreeResult {
  const { points, max, window } = input;
  const min = Math.floor(max / 2);
  const make = (pts: RTreePoint[], children: Work[]): Work => ({ box: [...pts.map(at), ...children.map((k) => k.box)].reduce(join), points: pts, children });
  const snapshot = (w: Work): RTreeNode => {
    const root: RTreeNode = { name: 'root', box: w.box, depth: 0, points: [], children: [], opened: true };
    const queue: [Work, RTreeNode][] = [[w, root]];
    let count = 0;
    for (const [from, to] of queue) {
      to.points = [...from.points];
      to.children = from.children.map((k) => {
        const node: RTreeNode = { name: `R${++count}`, box: k.box, depth: to.depth + 1, points: [], children: [], opened: to.opened && rtMeets(k.box, window) };
        queue.push([k, node]);
        return node;
      });
    }
    return root;
  };
  let root: Work | null = null;
  const frames: RTreeFrame[] = [];
  for (const p of points) {
    let splits = 0;
    let how = '';
    const insert = (w: Work): [Work] | [Work, Work] => {
      if (!w.children.length) {
        const all = [...w.points, p];
        if (all.length <= max) return [make(all, [])];
        splits++;
        const [a, b] = split(all, at, min);
        how += ` Its leaf would hold ${all.length} points, more than ${max}, so it is split into ${a.map((x) => x.name).join(' ')} and ${b.map((x) => x.name).join(' ')}.`;
        return [make(a, []), make(b, [])];
      }
      let k = 0;
      w.children.forEach((c, i) => {
        const best = w.children[k]!;
        const d = rtGrowth(c.box, p) - rtGrowth(best.box, p);
        if (d < -1e-9 || (Math.abs(d) <= 1e-9 && area(c.box) < area(best.box) - 1e-9)) k = i;
      });
      const grow = rtGrowth(w.children[k]!.box, p);
      how += grow < 1e-9 ? ` It goes into the rectangle of ${members(w.children[k]!)}, whose area does not grow.` : ` It goes into the rectangle of ${members(w.children[k]!)}, which grows least: by ${n4(grow)}.`;
      const next = w.children.flatMap((c, i) => (i === k ? insert(c) : [c]));
      if (next.length <= max) return [make([], next)];
      splits++;
      how += ` Now the node above has ${next.length} children and is split too.`;
      const [a, b] = split(next, (c) => c.box, min);
      return [make([], a), make([], b)];
    };
    if (!root) root = make([p], []);
    else {
      const out = insert(root);
      if (out.length === 2) {
        how += ' The tree gets a new root and is one level higher.';
        root = make([], out);
      } else root = out[0];
    }
    frames.push({ root: snapshot(root), added: p.name, splits, note: `Insert ${p.name} (${n4(p.x)}, ${n4(p.y)}).${how || (frames.length ? ' There is room in the only leaf.' : ' It starts the first leaf.')}` });
  }
  const all: RTreeNode[] = [];
  const walk = (n: RTreeNode) => {
    all.push(n);
    n.children.forEach(walk);
  };
  walk(frames.at(-1)!.root);
  const opened = all.filter((n) => n.opened);
  const looked = opened.flatMap((n) => n.points);
  const found = looked.filter((p) => rtMeets(at(p), window)).map((p) => p.name).sort();
  const height = Math.max(...all.map((n) => n.depth)) + 1;
  const skipped = all.filter((n) => !n.opened && opened.some((o) => o.children.includes(n)));
  const lines = [
    `Opened: ${opened.map((n) => n.name).join(', ')}.`,
    skipped.length ? `Skipped, because the rectangle does not meet the window: ${skipped.map((n) => n.name).join(', ')}. Everything below them is skipped too.` : 'No node could be skipped.',
    `${looked.length} of ${points.length} points are compared with the window; a full scan compares all ${points.length}.`,
    `The tree has ${height} level${height === 1 ? '' : 's'} and ${all.length} node${all.length === 1 ? '' : 's'}. Each node holds ${min} to ${max} entries, except the root.`,
  ];
  return {
    input, frames, found, opened: opened.map((n) => n.name), nodes: all.length, tested: looked.length, height, lines,
    answer: `${found.length ? `The window holds ${found.join(', ')}.` : 'No point lies in the window.'} The search opens ${opened.length} of ${all.length} node${all.length === 1 ? '' : 's'}.`,
  };
}

function members(w: Work): string {
  const names: string[] = [];
  const walk = (x: Work) => {
    names.push(...x.points.map((p) => p.name));
    x.children.forEach(walk);
  };
  walk(w);
  return names.sort().join(' ');
}
