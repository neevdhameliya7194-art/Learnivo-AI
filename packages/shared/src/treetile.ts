/**
 * Instruction selection by tiling an expression tree. Every instruction is a tile that covers one
 * or more nodes; its inputs are subtrees that other tiles must bring into a register.
 *   best:   cost(node) = min over tiles that fit at the node of tile cost + Σ cost(inputs),
 *           from the leaves up (dynamic programming), so the total is the smallest possible;
 *   munch:  from the root down, always the tile that covers the most nodes (ties: the cheaper);
 *   simple: one instruction for each operation, constant or memory access.
 * Names are values that are already in registers and cost nothing. Deterministic, no AI.
 */

export const TREETILE_LIMITS = { nodes: 21, value: 999 } as const;

export type TreeTileId = 'li' | 'add' | 'sub' | 'mul' | 'load' | 'addi' | 'slli' | 'loado' | 'loadx' | 'shadd' | 'madd' | 'addm';

export const TREETILE_SET: { id: TreeTileId; name: string; does: string; cost: number; extra: boolean }[] = [
  { id: 'li', name: 'LI', does: 'r ← c', cost: 1, extra: false },
  { id: 'add', name: 'ADD', does: 'r ← r + r', cost: 1, extra: false },
  { id: 'sub', name: 'SUB', does: 'r ← r − r', cost: 1, extra: false },
  { id: 'mul', name: 'MUL', does: 'r ← r × r', cost: 3, extra: false },
  { id: 'load', name: 'LD', does: 'r ← M[r]', cost: 2, extra: false },
  { id: 'addi', name: 'ADDI', does: 'r ← r + c', cost: 1, extra: true },
  { id: 'slli', name: 'SLLI', does: 'r ← r × 2ᵏ', cost: 1, extra: true },
  { id: 'loado', name: 'LDO', does: 'r ← M[r + c]', cost: 2, extra: true },
  { id: 'loadx', name: 'LDX', does: 'r ← M[r + r]', cost: 2, extra: true },
  { id: 'shadd', name: 'SHADD', does: 'r ← r + r × 2, 4 or 8', cost: 1, extra: true },
  { id: 'madd', name: 'MADD', does: 'r ← r + r × r', cost: 3, extra: true },
  { id: 'addm', name: 'ADDM', does: 'r ← r + M[r]', cost: 3, extra: true },
];

export type TreeTileNode =
  | { id: number; kind: 'reg'; name: string }
  | { id: number; kind: 'const'; value: number }
  | { id: number; kind: 'op'; op: '+' | '−' | '×'; left: TreeTileNode; right: TreeTileNode }
  | { id: number; kind: 'mem'; at: TreeTileNode };

export interface TreeTileFit {
  tile: TreeTileId;
  /** Nodes covered, the root first. */
  covers: number[];
  inputs: TreeTileNode[];
  constant?: number;
}

export interface TreeTilePlan {
  cost: number;
  tiles: (TreeTileFit & { root: number })[];
  code: string[];
}

export interface TreeTileStep {
  node: number;
  options: { tile: TreeTileId; cost: number }[];
  best: number;
  note: string;
}

export interface TreeTileInput {
  tree: TreeTileNode;
  /** Extra instructions that the machine does not have. */
  off: TreeTileId[];
}

export interface TreeTileResult {
  input: TreeTileInput;
  steps: TreeTileStep[];
  best: TreeTilePlan;
  munch: TreeTilePlan;
  simple: TreeTilePlan;
  answer: string;
}

export interface TreeTileFields {
  expr: string;
  off: TreeTileId[];
}

export const TREETILE_EXAMPLES: { label: string; fields: TreeTileFields }[] = [
  { label: 'Array element', fields: { expr: 'M[a + i * 8] + 5', off: [] } },
  { label: 'Munch is beaten', fields: { expr: 'x + M[p + 8]', off: [] } },
  { label: 'Sum of products', fields: { expr: 'a * b + c * 4 - M[p]', off: [] } },
];

const cost = (id: TreeTileId) => TREETILE_SET.find((t) => t.id === id)!.cost;
const label = (id: TreeTileId) => TREETILE_SET.find((t) => t.id === id)!.name;

/** The expression of a node, with brackets only where they are needed. */
export function treeTileText(n: TreeTileNode): string {
  if (n.kind === 'reg') return n.name;
  if (n.kind === 'const') return String(n.value);
  if (n.kind === 'mem') return `M[${treeTileText(n.at)}]`;
  const wrap = (q: TreeTileNode, right: boolean) => (q.kind === 'op' && (n.op === '×' ? right || q.op !== '×' : right && q.op !== '×') ? `(${treeTileText(q)})` : treeTileText(q));
  return `${wrap(n.left, false)} ${n.op} ${wrap(n.right, true)}`;
}

export function parseTreeTile(f: TreeTileFields): { values?: TreeTileInput; error?: string } {
  const text = f.expr.replace(/[−–]/g, '-').replace(/[×·]/g, '*');
  const tokens = text.match(/\s*(?:M\s*\[|[A-Za-z]\w{0,2}(?!\w)|\d+|[-+*()\]])/gy);
  if (!text.trim()) return { error: 'Type an expression, such as M[a + i * 8] + 5.' };
  if (!tokens || tokens.join('').length !== text.trimEnd().length) {
    const at = (tokens ?? []).join('').length;
    return { error: `Cannot read "${text.slice(at).trim().slice(0, 8)}". Use names of up to 3 characters, whole numbers, + - * ( ) and M[ ].` };
  }
  const list = tokens.map((t) => t.replace(/\s+/g, ''));
  let i = 0;
  let id = 0;
  let fault = '';
  const fail = (m: string): TreeTileNode => {
    fault ||= m;
    return { id: id++, kind: 'const', value: 0 };
  };
  const atom = (): TreeTileNode => {
    const t = list[i++];
    if (t === undefined) return fail('The expression stops too early.');
    if (t === '(' || t === 'M[') {
      const inside = sum();
      const close = t === '(' ? ')' : ']';
      if (list[i++] !== close) return fail(`A "${close}" is missing.`);
      return t === '(' ? inside : { id: id++, kind: 'mem', at: inside };
    }
    if (/^\d/.test(t)) return Number(t) <= TREETILE_LIMITS.value ? { id: id++, kind: 'const', value: Number(t) } : fail(`Constants go up to ${TREETILE_LIMITS.value}.`);
    if (/^[A-Za-z]/.test(t)) return { id: id++, kind: 'reg', name: t };
    return fail(`"${t}" cannot stand there.`);
  };
  const product = (): TreeTileNode => {
    let left = atom();
    while (!fault && list[i] === '*') {
      i++;
      const right = atom();
      left = { id: id++, kind: 'op', op: '×', left, right };
    }
    return left;
  };
  const sum = (): TreeTileNode => {
    let left = product();
    while (!fault && (list[i] === '+' || list[i] === '-')) {
      const op = list[i++] === '+' ? '+' : '−';
      const right = product();
      left = { id: id++, kind: 'op', op, left, right };
    }
    return left;
  };
  const tree = sum();
  if (!fault && i < list.length) fault = `"${list[i]}" cannot stand there.`;
  if (fault) return { error: fault };
  if (id > TREETILE_LIMITS.nodes) return { error: `Use at most ${TREETILE_LIMITS.nodes} names, numbers and operations.` };
  if (tree.kind === 'reg') return { error: 'A single name is already in a register. Add an operation.' };
  return { values: { tree, off: f.off } };
}

/** Every tile that fits with its root at this node. */
export function treeTileFits(n: TreeTileNode, off: readonly TreeTileId[] = []): TreeTileFit[] {
  const out: TreeTileFit[] = [];
  const add = (tile: TreeTileId, inner: TreeTileNode[], inputs: TreeTileNode[], constant?: number) => {
    if (!off.includes(tile)) out.push({ tile, covers: [n.id, ...inner.map((q) => q.id)], inputs, constant });
  };
  if (n.kind === 'const') add('li', [], [], n.value);
  // r + c in either order, or r − c.
  const offset = (q: TreeTileNode, use: (inner: TreeTileNode[], r: TreeTileNode, c: number) => void) => {
    if (q.kind !== 'op' || q.op === '×') return;
    if (q.right.kind === 'const') use([q.right], q.left, q.op === '+' ? q.right.value : -q.right.value);
    if (q.op === '+' && q.left.kind === 'const') use([q.left], q.right, q.left.value);
  };
  if (n.kind === 'mem') {
    add('load', [], [n.at]);
    const { at } = n;
    offset(at, (inner, r, c) => add('loado', [at, ...inner], [r], c));
    if (at.kind === 'op' && at.op === '+') add('loadx', [at], [at.left, at.right]);
  }
  if (n.kind === 'op') {
    add(n.op === '+' ? 'add' : n.op === '−' ? 'sub' : 'mul', [], [n.left, n.right]);
    offset(n, (inner, r, c) => add('addi', inner, [r], c));
    const both = [[n.left, n.right], [n.right, n.left]] as const;
    if (n.op === '×') for (const [a, b] of both) if (b.kind === 'const' && b.value > 1 && Number.isInteger(Math.log2(b.value))) add('slli', [b], [a], Math.log2(b.value));
    if (n.op === '+')
      for (const [a, b] of both) {
        if (b.kind === 'mem') add('addm', [b], [a, b.at]);
        if (b.kind !== 'op' || b.op !== '×') continue;
        add('madd', [b], [a, b.left, b.right]);
        for (const [x, y] of [[b.left, b.right], [b.right, b.left]] as const) if (y.kind === 'const' && [2, 4, 8].includes(y.value)) add('shadd', [b, y], [a, x], y.value);
      }
  }
  return out;
}

/** Tiles from the root down by a choice function, and the code from the leaves up. */
function cover(tree: TreeTileNode, choose: (n: TreeTileNode) => TreeTileFit): TreeTilePlan {
  const tiles: TreeTilePlan['tiles'] = [];
  const code: string[] = [];
  const go = (n: TreeTileNode): string => {
    if (n.kind === 'reg') return n.name;
    const fit = choose(n);
    const from = fit.inputs.map(go);
    const to = `t${tiles.length + 1}`;
    const k = String(fit.constant).replace('-', '−');
    const args = fit.tile === 'loado' ? `${k}(${from[0]})` : fit.tile === 'load' ? `(${from[0]})` : fit.tile === 'loadx' ? `(${from.join(' + ')})` : fit.tile === 'addm' ? `${from[0]}, (${from[1]})` : [...from, ...(fit.constant === undefined ? [] : [k])].join(', ');
    tiles.push({ ...fit, root: n.id });
    code.push(`${label(fit.tile)} ${to}, ${args}`);
    return to;
  };
  go(tree);
  return { cost: tiles.reduce((s, t) => s + cost(t.tile), 0), tiles, code };
}

export function solveTreeTile(input: TreeTileInput): TreeTileResult {
  const { tree, off } = input;
  const total = new Map<number, number>();
  const pick = new Map<number, TreeTileFit>();
  const steps: TreeTileStep[] = [];
  const visit = (n: TreeTileNode) => {
    if (n.kind === 'mem') visit(n.at);
    if (n.kind === 'op') {
      visit(n.left);
      visit(n.right);
    }
    if (n.kind === 'reg') {
      total.set(n.id, 0);
      return;
    }
    const fits = treeTileFits(n, off).map((fit) => ({ fit, inputs: fit.inputs.reduce((s, q) => s + total.get(q.id)!, 0) }));
    const priced = fits.map((q) => ({ ...q, all: cost(q.fit.tile) + q.inputs }));
    const best = priced.reduce((a, b) => (b.all < a.all || (b.all === a.all && b.fit.covers.length > a.fit.covers.length) ? b : a));
    total.set(n.id, best.all);
    pick.set(n.id, best.fit);
    steps.push({
      node: n.id,
      options: priced.map((q) => ({ tile: q.fit.tile, cost: q.all })),
      best: best.all,
      note: `${treeTileText(n)}: ${priced.map((q) => `${label(q.fit.tile)} ${cost(q.fit.tile)}${q.inputs ? ` + ${q.inputs} = ${q.all}` : ''}`).join('; ')}. ${priced.length > 1 ? `Cheapest: ${label(best.fit.tile)}, ${best.all}.` : 'Nothing else fits.'}`,
    });
  };
  visit(tree);
  const best = cover(tree, (n) => pick.get(n.id)!);
  const munch = cover(tree, (n) => treeTileFits(n, off).reduce((a, b) => (b.covers.length > a.covers.length || (b.covers.length === a.covers.length && cost(b.tile) < cost(a.tile)) ? b : a)));
  const simple = cover(tree, (n) => treeTileFits(n, off).find((q) => q.covers.length === 1)!);
  const k = best.tiles.length;
  const answer = `The cheapest cover costs ${best.cost}, with ${k} ${k === 1 ? 'instruction' : 'instructions'}. Maximal munch costs ${munch.cost}. One instruction for each operation costs ${simple.cost}.`;
  return { input, steps, best, munch, simple, answer };
}
