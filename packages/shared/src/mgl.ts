/**
 * Multiple granularity locking: a tree of lockable items (database → areas → files → records)
 * and the five lock modes IS, IX, S, SIX and X. To lock a node in S or IS a transaction first holds
 * IS (or stronger) on every ancestor; for X, IX or SIX it holds IX (or stronger). Locks are taken
 * from the root down: the transaction stops and waits at the first node where its lock clashes
 * with another transaction's, keeping the locks above it. A lock on a node also locks everything
 * below it implicitly. "release T" frees all of T's locks (as at commit under strict 2PL), and
 * waiting requests are retried in arrival order. A cycle of waits is reported as a deadlock.
 * Deterministic, no AI.
 */

export const MGL_LIMITS = { maxNodes: 16, maxDepth: 4, maxSteps: 24 } as const;

export type MglMode = 'IS' | 'IX' | 'S' | 'SIX' | 'X';
export const MGL_MODES: readonly MglMode[] = ['IS', 'IX', 'S', 'SIX', 'X'];

const COMPAT: Record<MglMode, Record<MglMode, boolean>> = {
  IS: { IS: true, IX: true, S: true, SIX: true, X: false },
  IX: { IS: true, IX: true, S: false, SIX: false, X: false },
  S: { IS: true, IX: false, S: true, SIX: false, X: false },
  SIX: { IS: true, IX: false, S: false, SIX: false, X: false },
  X: { IS: false, IX: false, S: false, SIX: false, X: false },
};

/** Can one transaction hold `a` while another holds `b` on the same node? */
export function mglCompatible(a: MglMode, b: MglMode): boolean {
  return COMPAT[a][b];
}

const RANK: Record<MglMode, number> = { IS: 1, IX: 2, S: 2, SIX: 3, X: 4 };

/** The weakest mode at least as strong as both: IX with S gives SIX. */
export function mglJoin(a: MglMode, b: MglMode): MglMode {
  if (a === b) return a;
  if ((a === 'IX' && b === 'S') || (a === 'S' && b === 'IX')) return 'SIX';
  return RANK[a] >= RANK[b] ? a : b;
}

export interface MglNode {
  name: string;
  parent: string | null;
  children: string[];
  depth: number;
}

export type MglStep = { kind: 'lock'; tx: string; mode: MglMode; node: string } | { kind: 'release'; tx: string };

export interface MglInput {
  tree: string;
  steps: MglStep[];
}

export interface MglRow {
  step: number;
  text: string;
  note: string;
  /** Every lock held after this step: node → transaction → mode. */
  locks: Record<string, Record<string, MglMode>>;
  waiting: string[];
  /** The node the step is about, if any, and the transaction that acted. */
  node: string | null;
  tx: string;
}

export interface MglResult {
  input: MglInput;
  nodes: MglNode[];
  rows: MglRow[];
  /** Transactions still waiting at the end. */
  waiting: string[];
  deadlock: string[] | null;
  answer: string;
}

function readTree(text: string): { nodes?: MglNode[]; error?: string } {
  const parts = text.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Describe the tree as parent: children, such as DB: A1 A2; A1: Fa Fb.' };
  const kids = new Map<string, string[]>();
  const parentOf = new Map<string, string>();
  const order: string[] = [];
  const add = (n: string) => {
    if (!order.includes(n)) order.push(n);
  };
  for (const p of parts) {
    const m = /^([A-Za-z]\w{0,5})\s*:\s*(.+)$/.exec(p);
    if (!m) return { error: `"${p}" should look like parent: child child, such as A1: Fa Fb (names up to 6 letters or digits).` };
    const parent = m[1]!;
    const children = m[2]!.split(/[\s,]+/).filter(Boolean);
    for (const ch of children) if (!/^[A-Za-z]\w{0,5}$/.test(ch)) return { error: `"${ch}" is not a node name. Use up to 6 letters or digits, starting with a letter.` };
    if (kids.has(parent)) return { error: `${parent} is listed as a parent twice. Put all its children on one line.` };
    kids.set(parent, children);
    add(parent);
    for (const ch of children) {
      if (parentOf.has(ch) || ch === parent) return { error: `${ch} has two parents (or is its own parent). Each node sits under exactly one parent.` };
      parentOf.set(ch, parent);
      add(ch);
    }
  }
  const roots = order.filter((n) => !parentOf.has(n));
  if (roots.length !== 1) return { error: roots.length ? `The tree needs one root, but ${roots.join(' and ')} have no parent.` : 'The tree has a cycle: every node has a parent.' };
  if (order.length > MGL_LIMITS.maxNodes) return { error: `Use at most ${MGL_LIMITS.maxNodes} nodes.` };
  const nodes: MglNode[] = [];
  const visit = (name: string, depth: number) => {
    nodes.push({ name, parent: parentOf.get(name) ?? null, children: kids.get(name) ?? [], depth });
    for (const ch of kids.get(name) ?? []) visit(ch, depth + 1);
  };
  visit(roots[0]!, 0);
  if (nodes.length !== order.length) return { error: 'The tree has a cycle: every node has a parent.' };
  if (Math.max(...nodes.map((n) => n.depth)) >= MGL_LIMITS.maxDepth) return { error: `Use at most ${MGL_LIMITS.maxDepth} levels.` };
  return { nodes };
}

export function parseMgl(treeText: string, stepsText: string): { values?: MglInput; error?: string } {
  const t = readTree(treeText);
  if (!t.nodes) return { error: t.error };
  const names = t.nodes.map((n) => n.name);
  const parts = stepsText.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type the requests, such as T1 S ra1; T2 X Fb; release T1.' };
  if (parts.length > MGL_LIMITS.maxSteps) return { error: `Use at most ${MGL_LIMITS.maxSteps} steps.` };
  const steps: MglStep[] = [];
  for (const p of parts) {
    const words = p.split(/\s+/);
    if (words.length === 2 && /^(release|unlock|commit)$/i.test(words[0]!) && /^T\d{1,2}$/i.test(words[1]!)) {
      steps.push({ kind: 'release', tx: words[1]!.toUpperCase() });
      continue;
    }
    if (words.length !== 3 || !/^T\d{1,2}$/i.test(words[0]!)) return { error: `"${p}" is not understood. Write T1 S ra1 (transaction, mode, node) or release T1.` };
    const mode = words[1]!.toUpperCase() as MglMode;
    if (!MGL_MODES.includes(mode)) return { error: `"${words[1]}" is not a lock mode. Use IS, IX, S, SIX or X.` };
    const node = names.find((n) => n.toLowerCase() === words[2]!.toLowerCase());
    if (!node) return { error: `"${words[2]}" is not in the tree. The nodes are ${names.join(', ')}.` };
    steps.push({ kind: 'lock', tx: words[0]!.toUpperCase(), mode, node });
  }
  return { values: { tree: treeText.trim(), steps } };
}

interface Pending {
  tx: string;
  mode: MglMode;
  node: string;
  /** Path from the root to the node and the position reached. */
  path: string[];
  at: number;
  text: string;
}

export function solveMgl(input: MglInput): MglResult {
  const nodes = readTree(input.tree).nodes!;
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const locks = new Map<string, Map<string, MglMode>>(nodes.map((n) => [n.name, new Map()]));
  const pathTo = (name: string) => {
    const path: string[] = [];
    for (let n: string | null = name; n; n = byName.get(n)!.parent) path.unshift(n);
    return path;
  };
  const queue: Pending[] = [];
  const rows: MglRow[] = [];
  const needAt = (p: Pending, i: number): MglMode => (i === p.path.length - 1 ? p.mode : p.mode === 'S' || p.mode === 'IS' ? 'IS' : 'IX');
  /** Takes locks down the path until one clashes; returns the clash, or null when done. */
  const advance = (p: Pending): { node: string; want: MglMode; holders: string[] } | null => {
    for (; p.at < p.path.length; p.at++) {
      const node = p.path[p.at]!;
      const held = locks.get(node)!;
      const want = mglJoin(held.get(p.tx) ?? needAt(p, p.at), needAt(p, p.at));
      const holders = [...held.entries()].filter(([tx, m]) => tx !== p.tx && !mglCompatible(want, m)).map(([tx, m]) => `${tx} (${m})`);
      if (holders.length) return { node, want, holders };
      held.set(p.tx, want);
    }
    return null;
  };
  const snapshot = () => Object.fromEntries([...locks.entries()].filter(([, m]) => m.size).map(([n, m]) => [n, Object.fromEntries(m)]));
  const taken = (p: Pending) =>
    p.path
      .map((n) => `${locks.get(n)!.get(p.tx)} on ${n}`)
      .join(', ');

  input.steps.forEach((step, i) => {
    const text = step.kind === 'release' ? `release ${step.tx}` : `${step.tx} ${step.mode} ${step.node}`;
    let note: string;
    let node: string | null = null;
    if (queue.some((q) => q.tx === step.tx)) {
      note = `${step.tx} is waiting, so it cannot do anything else yet. Nothing changes.`;
    } else if (step.kind === 'release') {
      const had = [...locks.values()].filter((m) => m.has(step.tx)).length;
      for (const m of locks.values()) m.delete(step.tx);
      const woke: string[] = [];
      // Retry waiting requests in arrival order; one may now get through.
      for (const p of [...queue]) {
        if (!advance(p)) {
          queue.splice(queue.indexOf(p), 1);
          woke.push(`${p.text} is granted (${taken(p)})`);
        }
      }
      note = `${step.tx} releases its ${had} lock${had === 1 ? '' : 's'}.${woke.length ? ` Then ${woke.join('; ')}.` : ''}`;
    } else {
      node = step.node;
      const p: Pending = { tx: step.tx, mode: step.mode, node: step.node, path: pathTo(step.node), at: 0, text };
      const clash = advance(p);
      if (!clash) note = `Granted: ${taken(p)}.`;
      else {
        queue.push(p);
        const got = p.path.slice(0, p.at).map((n) => `${locks.get(n)!.get(p.tx)} on ${n}`);
        note = `${step.tx} needs ${clash.want} on ${clash.node}, which clashes with ${clash.holders.join(' and ')}, so ${step.tx} waits${got.length ? `, keeping ${got.join(', ')}` : ''}.`;
      }
    }
    rows.push({ step: i + 1, text, note, locks: snapshot(), waiting: queue.map((q) => q.tx), node, tx: step.tx });
  });

  // Wait-for graph: each waiting transaction waits for the holders that block its next lock.
  const waitsFor = new Map<string, string[]>();
  for (const p of queue) {
    const node = p.path[p.at]!;
    const want = mglJoin(locks.get(node)!.get(p.tx) ?? needAt(p, p.at), needAt(p, p.at));
    waitsFor.set(
      p.tx,
      [...locks.get(node)!.entries()].filter(([tx, m]) => tx !== p.tx && !mglCompatible(want, m)).map(([tx]) => tx),
    );
  }
  let deadlock: string[] | null = null;
  for (const start of waitsFor.keys()) {
    const stack = [start];
    const seen = new Set<string>();
    const walk = (t: string): boolean => {
      for (const u of waitsFor.get(t) ?? []) {
        if (u === start) return true;
        if (!seen.has(u) && waitsFor.has(u)) {
          seen.add(u);
          stack.push(u);
          if (walk(u)) return true;
          stack.pop();
        }
      }
      return false;
    };
    if (walk(start)) {
      deadlock = stack;
      break;
    }
  }

  const requests = rows.filter((r, i) => input.steps[i]!.kind === 'lock' && !r.note.endsWith('Nothing changes.'));
  const atOnce = requests.filter((r) => r.note.startsWith('Granted')).length;
  const waited = requests.length - atOnce;
  const waiting = queue.map((q) => q.tx);
  const answer = `${atOnce} of ${requests.length} request${requests.length === 1 ? '' : 's'} granted at once, ${waited} had to wait. ${waiting.length ? `Still waiting at the end: ${waiting.join(', ')}${deadlock ? ` — a deadlock: ${[...deadlock, deadlock[0]].join(' → ')}` : ''}.` : 'Nobody is waiting at the end.'}`;
  return { input, nodes, rows, waiting, deadlock, answer };
}
