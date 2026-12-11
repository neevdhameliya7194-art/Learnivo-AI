/**
 * Intermediate code generation: three-address code for an arithmetic expression or an
 * assignment, as quadruples and as triples, with the syntax tree it comes from. Optionally
 * reuses common subexpressions (the DAG), so a repeated piece is computed once.
 * Deterministic, no AI.
 */

export type TacNode =
  | { kind: 'leaf'; name: string }
  | { kind: 'neg'; arg: TacNode }
  | { kind: 'bin'; op: '+' | '-' | '*' | '/'; left: TacNode; right: TacNode };

export interface TacInput {
  /** The statement as typed, trimmed. */
  text: string;
  /** Name on the left of =, if this is an assignment. */
  target?: string;
  expr: TacNode;
  reuse: boolean;
}

export interface TacInstr {
  /** e.g. "t2 = b * t1". */
  text: string;
  op: string;
  arg1: string;
  arg2: string;
  result: string;
  /** The same instruction as a triple: results of earlier triples are written (k). */
  triple: { op: string; arg1: string; arg2: string };
}

export interface TacTreeNode {
  id: number;
  label: string;
  /** In-order position, for drawing. */
  col: number;
  depth: number;
  /** The temporary (or name) that holds this node's value. */
  place: string;
  /** True when common-subexpression reuse found this node already computed. */
  reused: boolean;
  /** Inside a reused subexpression: drawn, but no code is made for it. */
  inReused: boolean;
  children: number[];
}

export interface TacResult {
  input: TacInput;
  instrs: TacInstr[];
  temps: number;
  reusedCount: number;
  tree: TacTreeNode[];
  answer: string;
}

const MAX_OPS = 10;

type Tok = { t: 'id' | 'num' | 'op' | '(' | ')' | '='; v: string };

function tokenize(text: string): Tok[] | string {
  const out: Tok[] = [];
  let i = 0;
  const s = text.replace(/[−–]/g, '-').replace(/[×]/g, '*').replace(/[÷]/g, '/');
  while (i < s.length) {
    const ch = s[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
    if (id) {
      out.push({ t: 'id', v: id[0] });
      i += id[0].length;
      continue;
    }
    const num = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
    if (num) {
      out.push({ t: 'num', v: String(Number(num[0])) });
      i += num[0].length;
      continue;
    }
    if ('+-*/'.includes(ch)) out.push({ t: 'op', v: ch });
    else if (ch === '(' || ch === ')' || ch === '=') out.push({ t: ch, v: ch });
    else return `"${ch}" is not allowed: use names, numbers, + − * / and brackets.`;
    i++;
  }
  return out;
}

class Parser {
  pos = 0;
  ops = 0;
  constructor(private toks: Tok[]) {}
  peek() {
    return this.toks[this.pos];
  }
  expr(): TacNode {
    let left = this.term();
    for (let t = this.peek(); t && t.t === 'op' && (t.v === '+' || t.v === '-'); t = this.peek()) {
      this.pos++;
      this.ops++;
      left = { kind: 'bin', op: t.v as '+' | '-', left, right: this.term() };
    }
    return left;
  }
  term(): TacNode {
    let left = this.unary();
    for (let t = this.peek(); t && t.t === 'op' && (t.v === '*' || t.v === '/'); t = this.peek()) {
      this.pos++;
      this.ops++;
      left = { kind: 'bin', op: t.v as '*' | '/', left, right: this.unary() };
    }
    return left;
  }
  unary(): TacNode {
    const t = this.peek();
    if (t && t.t === 'op' && t.v === '-') {
      this.pos++;
      this.ops++;
      return { kind: 'neg', arg: this.unary() };
    }
    if (t && t.t === 'op' && t.v === '+') {
      this.pos++;
      return this.unary();
    }
    return this.primary();
  }
  primary(): TacNode {
    const t = this.peek();
    if (!t) {
      const prev = this.toks[this.pos - 1];
      throw new Error(prev ? `Something is missing after "${prev.v === '-' ? '−' : prev.v}".` : 'Type an expression.');
    }
    if (t.t === 'id' || t.t === 'num') {
      this.pos++;
      return { kind: 'leaf', name: t.v };
    }
    if (t.t === '(') {
      this.pos++;
      const e = this.expr();
      if (this.peek()?.t !== ')') throw new Error('A bracket is opened but never closed.');
      this.pos++;
      return e;
    }
    if (t.t === ')') throw new Error('There is a ")" with no "(" before it, or an empty pair of brackets.');
    if (t.t === '=') throw new Error('"=" can only come once, straight after the name being assigned.');
    throw new Error(`"${t.v === '-' ? '−' : t.v}" needs a name, number or bracket before it.`);
  }
}

export function parseTac(text: string, reuse: boolean): { values?: TacInput; error?: string } {
  const trimmed = text.trim();
  if (trimmed === '') return { error: 'Type an expression or an assignment such as a = b * -c + b * -c.' };
  const toks = tokenize(trimmed);
  if (typeof toks === 'string') return { error: toks };
  let target: string | undefined;
  let body = toks;
  const eq = toks.findIndex((t) => t.t === '=');
  if (eq !== -1) {
    if (eq !== 1 || toks[0]!.t !== 'id') return { error: 'The left side of = must be a single name, such as x = a + b.' };
    target = toks[0]!.v;
    body = toks.slice(2);
    if (body.length === 0) return { error: 'Something is missing after "=".' };
  }
  const p = new Parser(body);
  let expr: TacNode;
  try {
    expr = p.expr();
  } catch (e) {
    return { error: (e as Error).message };
  }
  const extra = p.peek();
  if (extra) {
    if (extra.t === ')') return { error: 'There is a ")" with no "(" before it.' };
    if (extra.t === '=') return { error: '"=" can only come once, straight after the name being assigned.' };
    return { error: `"${extra.v}" cannot follow what comes before it: put an operator between two names or numbers.` };
  }
  if (p.ops > MAX_OPS) return { error: `Use at most ${MAX_OPS} operators, so the tree stays readable.` };
  if (!target && expr.kind === 'leaf') return { error: 'A single name or number needs no code: add an operator or an assignment.' };
  return { values: { text: trimmed, target, expr, reuse } };
}

export function solveTac(input: TacInput): TacResult {
  const instrs: TacInstr[] = [];
  const tree: TacTreeNode[] = [];
  const seen = new Map<string, { place: string; index: number }>();
  let temps = 0;
  let reusedCount = 0;
  let col = 0;
  /** place: the name holding the value; ref: the same value as a triple argument. */
  const emit = (op: string, a1: string, a2: string, r1: string, r2: string) => {
    temps++;
    const result = `t${temps}`;
    const text = op === 'minus' ? `${result} = minus ${a1}` : `${result} = ${a1} ${op} ${a2}`;
    instrs.push({ text, op, arg1: a1, arg2: a2, result, triple: { op, arg1: r1, arg2: r2 } });
    return { place: result, index: instrs.length - 1 };
  };
  // Returns the place, its triple reference and a canonical key for reuse.
  const keyOf = (n: TacNode): string => (n.kind === 'leaf' ? n.name : n.kind === 'neg' ? `(minus ${keyOf(n.arg)})` : `(${keyOf(n.left)} ${n.op} ${keyOf(n.right)})`);
  // ghost: inside a subexpression that was already computed, so the nodes are drawn but emit nothing.
  const walk = (n: TacNode, depth: number, ghost: boolean): { place: string; ref: string; id: number } => {
    const id = tree.length;
    const node: TacTreeNode = { id, label: '', col: 0, depth, place: '', reused: false, inReused: ghost, children: [] };
    tree.push(node);
    if (n.kind === 'leaf') {
      node.label = n.name;
      node.col = col++;
      node.place = n.name;
      return { place: n.name, ref: n.name, id };
    }
    const key = keyOf(n);
    const hit = input.reuse ? seen.get(key) : undefined;
    const skip = ghost || !!hit;
    if (hit && !ghost) {
      reusedCount++;
      node.reused = true;
    }
    let a: { place: string; ref: string; id: number };
    let b: { place: string; ref: string; id: number } | undefined;
    if (n.kind === 'neg') {
      node.label = '−';
      node.col = col++;
      a = walk(n.arg, depth + 1, skip);
      node.children = [a.id];
    } else {
      a = walk(n.left, depth + 1, skip);
      node.label = n.op === '-' ? '−' : n.op === '*' ? '×' : n.op === '/' ? '÷' : '+';
      node.col = col++;
      b = walk(n.right, depth + 1, skip);
      node.children = [a.id, b.id];
    }
    if (skip) {
      const known = seen.get(key)!;
      node.place = known.place;
      return { place: known.place, ref: `(${known.index})`, id };
    }
    const out = n.kind === 'neg' ? emit('minus', a.place, '', a.ref, '') : emit(n.op, a.place, b!.place, a.ref, b!.ref);
    seen.set(key, out);
    node.place = out.place;
    return { place: out.place, ref: `(${out.index})`, id };
  };
  const top = walk(input.expr, input.target ? 1 : 0, false);
  if (input.target) {
    // The assignment is the root of the tree, drawn above the expression.
    const id = tree.length;
    tree.push({ id, label: '=', col: -1, depth: 0, place: input.target, reused: false, inReused: false, children: [top.id] });
    instrs.push({ text: `${input.target} = ${top.place}`, op: '=', arg1: top.place, arg2: '', result: input.target, triple: { op: '=', arg1: input.target, arg2: top.ref } });
    // Put the root over its child.
    tree[id]!.col = tree[top.id]!.col;
  }
  const n = instrs.length;
  const reuseText = input.reuse ? (reusedCount === 0 ? ' No subexpression repeats, so reuse saves nothing.' : ` ${reusedCount} repeated subexpression${reusedCount === 1 ? ' was' : 's were'} reused.`) : '';
  return {
    input,
    instrs,
    temps,
    reusedCount,
    tree,
    answer: `${n} instruction${n === 1 ? '' : 's'} using ${temps} temporar${temps === 1 ? 'y' : 'ies'}.${reuseText}`,
  };
}

/** Runs the code on given values, for checking: returns the value of the target or of the last temporary. */
export function runTac(r: TacResult, values: Record<string, number>): number {
  const env: Record<string, number> = { ...values };
  const val = (a: string) => (/^[\d.]/.test(a) ? Number(a) : env[a]!);
  let last = NaN;
  for (const ins of r.instrs) {
    const a = val(ins.arg1);
    const b = ins.arg2 === '' ? 0 : val(ins.arg2);
    last = ins.op === 'minus' ? -a : ins.op === '=' ? a : ins.op === '+' ? a + b : ins.op === '-' ? a - b : ins.op === '*' ? a * b : a / b;
    env[ins.result] = last;
  }
  return last;
}
