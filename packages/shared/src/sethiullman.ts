/**
 * Sethi–Ullman (Ershov) labelling of an expression tree and code generation for a machine with
 * r registers, as in Aho, Sethi and Ullman's gencode:
 *   label(leaf) = 1 for a leftmost leaf (it must be loaded), 0 for a right leaf (used from memory);
 *   label(node) = max(l1, l2) if l1 ≠ l2, else l1 + 1.
 * The root's label is the fewest registers that evaluate the tree with no stores. Instructions are
 * two-address: "OP src, dst" means dst := dst OP src, and MOV src, dst copies. When both subtrees
 * need r or more registers, the right one is evaluated first and stored in a temporary T0, T1…
 * Deterministic, no AI.
 */

export const SETHI_LIMITS = { minRegs: 1, maxRegs: 8, maxOps: 15 } as const;

export type SuNode = { kind: 'leaf'; name: string } | { kind: 'op'; op: '+' | '-' | '*' | '/'; left: SuNode; right: SuNode };

export interface SuInput {
  /** The expression as typed, tidied. */
  expr: string;
  tree: SuNode;
  regs: number;
}

export interface SuTreeNode {
  id: number;
  text: string;
  label: number;
  depth: number;
  /** Position among the leaves (leaves 0, 1, 2…; operators sit between their children). */
  x: number;
  parent: number | null;
}

export interface SuInstr {
  text: string;
  /** Which gencode case produced it, as a reason shown beside the code. */
  note: string;
}

export interface SuResult {
  input: SuInput;
  nodes: SuTreeNode[];
  need: number;
  code: SuInstr[];
  stores: number;
  /** Registers the code actually touches. */
  used: number;
  answer: string;
}

const OPNAME = { '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV' } as const;

export function parseSethi(exprText: string, regsText: string): { values?: SuInput; error?: string } {
  const regs = Number(regsText.trim());
  if (!Number.isInteger(regs) || regs < SETHI_LIMITS.minRegs || regs > SETHI_LIMITS.maxRegs) return { error: `Use ${SETHI_LIMITS.minRegs} to ${SETHI_LIMITS.maxRegs} registers.` };
  const src = exprText.trim();
  if (!src) return { error: 'Type an expression such as (a - b) - (e - (c + d)).' };
  const tokens = src.match(/[A-Za-z_][A-Za-z0-9_]*|\d+|[-+*/()]|\S/g) ?? [];
  const bad = tokens.find((t) => !/^([A-Za-z_][A-Za-z0-9_]*|\d+|[-+*/()])$/.test(t));
  if (bad) return { error: `"${bad}" is not allowed. Use names, whole numbers, + − * / and brackets.` };
  if (tokens.filter((t) => '+-*/'.includes(t)).length > SETHI_LIMITS.maxOps) return { error: `Use at most ${SETHI_LIMITS.maxOps} operators.` };
  let pos = 0;
  let error = '';
  const fail = (msg: string): SuNode => {
    if (!error) error = msg;
    return { kind: 'leaf', name: '?' };
  };
  const primary = (): SuNode => {
    const t = tokens[pos];
    if (t === undefined) return fail('The expression ends too early: an operand is missing.');
    if (t === '(') {
      pos++;
      const e = expr();
      if (tokens[pos] !== ')') return fail('A bracket is not closed.');
      pos++;
      return e;
    }
    if (/^[A-Za-z_\d]/.test(t)) {
      pos++;
      return { kind: 'leaf', name: /^\d/.test(t) ? `#${t}` : t };
    }
    if (t === '-' || t === '+') return fail('Unary + and − are not supported: write 0 - x instead of −x.');
    return fail(`"${t}" cannot start an operand.`);
  };
  const term = (): SuNode => {
    let left = primary();
    while (!error && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++] as '*' | '/';
      left = { kind: 'op', op, left, right: primary() };
    }
    return left;
  };
  const expr = (): SuNode => {
    let left = term();
    while (!error && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++] as '+' | '-';
      left = { kind: 'op', op, left, right: term() };
    }
    return left;
  };
  const tree = expr();
  if (!error && pos < tokens.length) error = tokens[pos] === ')' ? 'There is a ) with no ( before it.' : `"${tokens[pos]}" is out of place: an operator is missing before it.`;
  if (error) return { error };
  const show = (n: SuNode, top = true): string => (n.kind === 'leaf' ? n.name : `${top ? '' : '('}${show(n.left, false)} ${n.op === '-' ? '-' : n.op} ${show(n.right, false)}${top ? '' : ')'}`);
  return { values: { expr: show(tree), tree, regs } };
}

/** Ershov number of a node; a leaf's label depends on whether it is a left child (or the root). */
export function sethiLabel(n: SuNode, isLeft = true): number {
  if (n.kind === 'leaf') return isLeft ? 1 : 0;
  const l1 = sethiLabel(n.left, true);
  const l2 = sethiLabel(n.right, false);
  return l1 === l2 ? l1 + 1 : Math.max(l1, l2);
}

export function solveSethi(input: SuInput): SuResult {
  const { tree, regs: r } = input;
  // Tree layout and labels.
  const nodes: SuTreeNode[] = [];
  let leaves = 0;
  const lay = (n: SuNode, depth: number, parent: number | null, isLeft: boolean): { id: number; label: number } => {
    const id = nodes.length;
    nodes.push({ id, text: n.kind === 'leaf' ? n.name : n.op, label: 0, depth, x: 0, parent });
    if (n.kind === 'leaf') {
      nodes[id]!.x = leaves++;
      nodes[id]!.label = isLeft ? 1 : 0;
    } else {
      const a = lay(n.left, depth + 1, id, true);
      const b = lay(n.right, depth + 1, id, false);
      nodes[id]!.x = (nodes[a.id]!.x + nodes[b.id]!.x) / 2;
      nodes[id]!.label = a.label === b.label ? a.label + 1 : Math.max(a.label, b.label);
    }
    return { id, label: nodes[id]!.label };
  };
  lay(tree, 0, null, true);

  // gencode with a register stack (top = R0 at the start) and a temporary stack.
  const rstack = Array.from({ length: r }, (_, i) => `R${r - 1 - i}`); // last element is the top
  const tstack = Array.from({ length: 32 }, (_, i) => `T${31 - i}`);
  const top = () => rstack[rstack.length - 1]!;
  const swap = () => {
    const k = rstack.length;
    [rstack[k - 1], rstack[k - 2]] = [rstack[k - 2]!, rstack[k - 1]!];
  };
  const code: SuInstr[] = [];
  const touched = new Set<string>();
  let stores = 0;
  const emit = (text: string, note: string) => {
    code.push({ text, note });
    for (const m of text.matchAll(/R\d+/g)) touched.add(m[0]);
  };
  const gen = (n: SuNode) => {
    if (n.kind === 'leaf') {
      // Only a leftmost leaf reaches here (right leaves are used from memory by case 1).
      emit(`MOV ${n.name}, ${top()}`, `load ${n.name}`);
      return;
    }
    const op = OPNAME[n.op];
    const l1 = sethiLabel(n.left, true);
    const l2 = sethiLabel(n.right, false);
    if (n.right.kind === 'leaf') {
      gen(n.left);
      emit(`${op} ${n.right.name}, ${top()}`, `right operand ${n.right.name} straight from memory`);
    } else if (l1 < l2 && l1 < r) {
      swap();
      gen(n.right);
      const R = rstack.pop()!;
      gen(n.left);
      emit(`${op} ${R}, ${top()}`, `right side needs more registers (${l2} > ${l1}), so it went first into ${R}`);
      rstack.push(R);
      swap();
    } else if (l2 <= l1 && l2 < r) {
      gen(n.left);
      const R = rstack.pop()!;
      gen(n.right);
      emit(`${op} ${top()}, ${R}`, `left side first (${l1} ≥ ${l2}), held in ${R}`);
      rstack.push(R);
    } else {
      gen(n.right);
      const T = tstack.pop()!;
      stores++;
      emit(`MOV ${top()}, ${T}`, `both sides need ${r} or more registers: store the right side in ${T}`);
      gen(n.left);
      tstack.push(T);
      emit(`${op} ${T}, ${top()}`, `combine with the stored ${T}`);
    }
  };
  gen(tree);
  const need = nodes[0]!.label;
  const pl = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const answer =
    need <= r
      ? `The root's label is ${need}, so ${pl(need, 'register')} ${need === 1 ? 'evaluates' : 'evaluate'} it with no stores: ${pl(code.length, 'instruction')} with ${r} available.`
      : `The root's label is ${need}, more than the ${r} available, so the code spills: ${pl(code.length, 'instruction')} including ${pl(stores, 'store')} to a temporary.`;
  return { input, nodes, need, code, stores, used: touched.size, answer };
}

/** Run the code on a two-address machine: returns R0 at the end. Used by the tests and the practice checks. */
export function runSethi(code: SuInstr[], values: Record<string, number>): number {
  const cell = new Map<string, number>();
  const read = (x: string) => (x.startsWith('#') ? Number(x.slice(1)) : (cell.get(x) ?? values[x] ?? 0));
  for (const { text } of code) {
    const [op, rest] = [text.slice(0, text.indexOf(' ')), text.slice(text.indexOf(' ') + 1)];
    const [src, dst] = rest.split(', ') as [string, string];
    const a = read(dst);
    const b = read(src);
    cell.set(dst, op === 'MOV' ? b : op === 'ADD' ? a + b : op === 'SUB' ? a - b : op === 'MUL' ? a * b : a / b);
  }
  return cell.get('R0') ?? 0;
}
