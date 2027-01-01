/**
 * Syntax-directed translation on the expression grammar
 *   E → E + T | E − T | T      T → T * F | F      F → ( E ) | num
 * The expression is parsed into its parse tree; the synthesized attribute val is evaluated
 * bottom-up (post-order) with one semantic rule per production, and a second translation scheme
 * prints postfix (num prints its value, E → E + T prints + after both operands). Deterministic,
 * no AI and no eval.
 */

export const SDT_LIMITS = { maxTokens: 15, maxNumber: 99, maxValue: 1e12 } as const;

export type SdtSym = 'E' | 'T' | 'F' | 'num' | '+' | '−' | '*' | '(' | ')';

export interface SdtNode {
  id: number;
  sym: SdtSym;
  children: number[];
  depth: number;
  /** Leaf order position (leaves) or the middle of the children (interior nodes). */
  x: number;
  /** val for E, T, F; lexval for num. */
  val?: number;
}

export interface SdtStep {
  node: number;
  production: string;
  rule: string;
  /** Postfix printed so far. */
  printed: string;
  note: string;
}

export interface SdtInput {
  text: string;
  tokens: string[];
}

export interface SdtResult {
  input: SdtInput;
  nodes: SdtNode[];
  root: number;
  leaves: number;
  height: number;
  steps: SdtStep[];
  value: number;
  postfix: string;
  answer: string;
}

const show = (v: number) => (v < 0 ? `−${-v}` : String(v));

function tokenize(text: string): { tokens?: string[]; error?: string } {
  const tokens: string[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch)) {
      let j = i;
      while (j < text.length && /\d/.test(text[j]!)) j++;
      const n = Number(text.slice(i, j));
      if (n > SDT_LIMITS.maxNumber) return { error: `Numbers go from 0 to ${SDT_LIMITS.maxNumber} here.` };
      tokens.push(String(n));
      i = j;
      continue;
    }
    const op = ch === '-' || ch === '−' ? '−' : ch === '*' || ch === '×' ? '*' : ch;
    if (!['+', '−', '*', '(', ')'].includes(op)) return { error: `"${ch}" cannot be read. Use whole numbers 0 to ${SDT_LIMITS.maxNumber}, + − * and brackets.` };
    tokens.push(op);
    i++;
  }
  return { tokens };
}

interface Built {
  nodes: SdtNode[];
  root: number;
}

function build(tokens: string[]): { built?: Built; error?: string } {
  const nodes: SdtNode[] = [];
  let p = 0;
  const add = (sym: SdtSym, children: number[], val?: number) => {
    nodes.push({ id: nodes.length, sym, children, depth: 0, x: 0, val });
    return nodes.length - 1;
  };
  const fail = (msg: string): never => {
    throw new Error(msg);
  };
  const missing = () => (p === 0 ? 'Type an expression such as 3 * 5 + 4.' : `Something is missing after "${tokens[p - 1]}".`);
  const parseF = (): number => {
    const t = tokens[p];
    if (t === undefined) fail(missing());
    if (t === '(') {
      const open = add('(', []);
      p++;
      const e = parseE();
      if (tokens[p] !== ')') fail('A bracket is not closed.');
      const close = add(')', []);
      p++;
      return add('F', [open, e, close]);
    }
    if (/^\d+$/.test(t!)) {
      const leaf = add('num', [], Number(t));
      p++;
      return add('F', [leaf]);
    }
    if (t === ')') fail('There is a ) without its (, or nothing inside the brackets.');
    return fail(`"${t}" is in the wrong place.`);
  };
  const parseT = (): number => {
    let node = add('T', [parseF()]);
    while (tokens[p] === '*') {
      const op = add('*', []);
      p++;
      node = add('T', [node, op, parseF()]);
    }
    return node;
  };
  const parseE = (): number => {
    let node = add('E', [parseT()]);
    while (tokens[p] === '+' || tokens[p] === '−') {
      const op = add(tokens[p] as SdtSym, []);
      p++;
      node = add('E', [node, op, parseT()]);
    }
    return node;
  };
  try {
    const root = parseE();
    if (p < tokens.length) fail(tokens[p] === ')' ? 'There is a ) without its (.' : `"${tokens[p]}" is in the wrong place.`);
    return { built: { nodes, root } };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export function parseSdt(text: string): { values?: SdtInput; error?: string } {
  const t = text.trim();
  if (!t) return { error: 'Type an expression such as 3 * 5 + 4.' };
  const tk = tokenize(t);
  if (!tk.tokens) return { error: tk.error };
  if (tk.tokens.length > SDT_LIMITS.maxTokens) return { error: `Use at most ${SDT_LIMITS.maxTokens} symbols (numbers, operators and brackets).` };
  const b = build(tk.tokens);
  if (!b.built) return { error: b.error };
  const values = { text: t, tokens: tk.tokens };
  if (solveSdt(values).nodes.some((n) => n.val !== undefined && Math.abs(n.val) > SDT_LIMITS.maxValue)) return { error: 'A value grows past a trillion; use smaller numbers.' };
  return { values };
}

export function solveSdt(input: SdtInput): SdtResult {
  const { nodes, root } = build(input.tokens).built!;
  // Depths and x positions: leaves left to right, parents centred over their children.
  let leafX = 0;
  let height = 0;
  const place = (id: number, depth: number) => {
    const n = nodes[id]!;
    n.depth = depth;
    height = Math.max(height, depth);
    if (!n.children.length) {
      n.x = leafX++;
      return;
    }
    for (const ch of n.children) place(ch, depth + 1);
    n.x = (nodes[n.children[0]!]!.x + nodes[n.children.at(-1)!]!.x) / 2;
  };
  place(root, 0);
  const steps: SdtStep[] = [];
  const out: string[] = [];
  const sub = (s: SdtSym) => (s === 'E' ? 'E₁' : 'T₁');
  const visit = (id: number) => {
    const n = nodes[id]!;
    for (const ch of n.children) visit(ch);
    if (n.sym !== 'E' && n.sym !== 'T' && n.sym !== 'F') return;
    const kids = n.children.map((c) => nodes[c]!);
    let production: string;
    let rule: string;
    let note: string;
    if (kids.length === 1 && kids[0]!.sym === 'num') {
      n.val = kids[0]!.val!;
      out.push(show(n.val));
      production = 'F → num';
      rule = `F.val = num.lexval = ${show(n.val)}`;
      note = `{ print(${show(n.val)}) }`;
    } else if (kids.length === 1) {
      n.val = kids[0]!.val!;
      production = `${n.sym} → ${kids[0]!.sym}`;
      rule = `${n.sym}.val = ${kids[0]!.sym}.val = ${show(n.val)}`;
      note = 'copies the value up; prints nothing';
    } else if (kids[0]!.sym === '(') {
      n.val = kids[1]!.val!;
      production = 'F → ( E )';
      rule = `F.val = E.val = ${show(n.val)}`;
      note = 'the brackets only group; prints nothing';
    } else {
      const a = kids[0]!.val!;
      const b = kids[2]!.val!;
      const op = kids[1]!.sym;
      n.val = op === '+' ? a + b : op === '−' ? a - b : a * b;
      out.push(op);
      const right = kids[2]!.sym;
      production = `${n.sym} → ${n.sym} ${op} ${right}`;
      rule = `${n.sym}.val = ${sub(n.sym)}.val ${op === '*' ? '×' : op} ${right}.val = ${show(a)} ${op === '*' ? '×' : op} ${show(b)} = ${show(n.val)}`;
      note = `{ print('${op}') } after both operands`;
    }
    steps.push({ node: id, production, rule, printed: out.join(' '), note });
  };
  visit(root);
  const value = nodes[root]!.val!;
  const postfix = out.join(' ');
  const shown = input.tokens.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
  const answer = `${shown} has a parse tree of ${nodes.length} nodes; evaluating val bottom-up gives E.val = ${show(value)} at the root, and the postfix translation prints ${postfix}.`;
  return { input, nodes, root, leaves: leafX, height, steps, value, postfix, answer };
}
