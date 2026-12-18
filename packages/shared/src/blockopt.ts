/**
 * Local optimisation of one basic block of three-address code. A forward pass walks the block
 * keeping which variables hold a known constant and which are copies of another variable:
 * operands are replaced (constant propagation, copy propagation), constant operations are
 * evaluated (constant folding) and identities such as x + 0, x * 1 and x * 0 are simplified
 * (algebraic simplification). A backward pass then removes assignments whose value is never
 * used later in the block and is not live at its exit (dead-code elimination). The two passes
 * repeat until nothing changes. Integer arithmetic; / truncates towards zero as in C and a
 * division by zero is never folded. Deterministic, no AI.
 */

export const BLOCKOPT_LIMITS = { maxLines: 20, maxConst: 1_000_000, maxFold: 1e9, maxRounds: 10 } as const;

export type BlockOp = '+' | '-' | '*' | '/';

/** An operand: a variable name or an integer constant. */
export type BlockArg = { kind: 'var'; name: string } | { kind: 'num'; value: number };

export interface BlockInstr {
  target: string;
  a: BlockArg;
  op?: BlockOp;
  b?: BlockArg;
}

export interface BlockOptInput {
  code: BlockInstr[];
  /** Variables whose values are needed after the block. */
  liveOut: string[];
}

export type BlockChangeKind = 'constant propagation' | 'copy propagation' | 'constant folding' | 'algebraic simplification' | 'dead code';

export interface BlockOptStep {
  /** The block at this step: one entry per original line, null once removed. */
  code: (BlockInstr | null)[];
  /** The original line (0-based) this step works on, or −1. */
  line: number;
  kinds: BlockChangeKind[];
  note: string;
}

export interface BlockOptResult {
  input: BlockOptInput;
  steps: BlockOptStep[];
  final: BlockInstr[];
  /** Rounds of forward + backward passes until nothing changed (the last one changes nothing). */
  rounds: number;
  counts: Record<BlockChangeKind, number>;
  removed: number;
  answer: string;
}

const IDENT = /^[A-Za-z_][A-Za-z0-9_]{0,7}$/;
const NUM = /^[−-]?\d+$/;

function parseArg(s: string): BlockArg | null {
  if (IDENT.test(s)) return { kind: 'var', name: s };
  if (NUM.test(s)) return { kind: 'num', value: Number(s.replace('−', '-')) };
  return null;
}

export function parseBlockOpt(f: { code: string; liveOut: string }): { values?: BlockOptInput; error?: string } {
  const lines = f.code
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the block, one instruction per line, such as t1 = a + 4.' };
  if (lines.length > BLOCKOPT_LIMITS.maxLines) return { error: `Use at most ${BLOCKOPT_LIMITS.maxLines} instructions.` };
  const code: BlockInstr[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z_][A-Za-z0-9_]*|[−-]?\d+)\s*(?:([+\-−*/×])\s*([A-Za-z_][A-Za-z0-9_]*|[−-]?\d+))?$/.exec(lines[i]!);
    if (!m) return { error: `Line ${i + 1}: write x = y, or x = y op z with op one of + − * /, using names and whole numbers.` };
    if (!IDENT.test(m[1]!)) return { error: `Line ${i + 1}: names are a letter or _, then up to 7 letters, digits or _.` };
    const a = parseArg(m[2]!);
    const b = m[4] !== undefined ? parseArg(m[4]) : undefined;
    if (!a || b === null) return { error: `Line ${i + 1}: names are a letter or _, then up to 7 letters, digits or _.` };
    for (const x of [a, b]) if (x?.kind === 'num' && Math.abs(x.value) > BLOCKOPT_LIMITS.maxConst) return { error: `Line ${i + 1}: keep constants between −${BLOCKOPT_LIMITS.maxConst} and ${BLOCKOPT_LIMITS.maxConst}.` };
    const op = m[3] === undefined ? undefined : (({ '−': '-', '×': '*' } as Record<string, BlockOp>)[m[3]] ?? (m[3] as BlockOp));
    code.push(op ? { target: m[1]!, a, op, b } : { target: m[1]!, a });
  }
  const liveOut = f.liveOut.split(/[\s,]+/).filter(Boolean);
  for (const v of liveOut) if (!IDENT.test(v)) return { error: `“${v}” is not a variable name: list the variables needed after the block, separated by spaces.` };
  if (new Set(liveOut).size !== liveOut.length) return { error: 'A variable is listed twice in “live at exit”.' };
  return { values: { code, liveOut } };
}

export function showBlockArg(x: BlockArg): string {
  return x.kind === 'var' ? x.name : x.value < 0 ? `−${-x.value}` : String(x.value);
}

export function showBlockInstr(x: BlockInstr): string {
  const opText: Record<BlockOp, string> = { '+': '+', '-': '−', '*': '*', '/': '/' };
  return x.op ? `${x.target} = ${showBlockArg(x.a)} ${opText[x.op]} ${showBlockArg(x.b!)}` : `${x.target} = ${showBlockArg(x.a)}`;
}

function apply(op: BlockOp, a: number, b: number): number | null {
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '*') return a * b;
  return b === 0 ? null : Math.trunc(a / b);
}

const num = (value: number): BlockArg => ({ kind: 'num', value: value === 0 ? 0 : value });
const isNum = (x: BlockArg | undefined, v: number) => x?.kind === 'num' && x.value === v;
const sameVar = (x: BlockArg, y: BlockArg | undefined) => x.kind === 'var' && y?.kind === 'var' && x.name === y.name;
const uses = (x: BlockInstr) => [x.a, x.b].filter((y): y is BlockArg => y?.kind === 'var').map((y) => (y as { name: string }).name);

/** Constant folding and identities on one instruction; returns the new instruction and what was applied. */
function simplify(x: BlockInstr): { instr: BlockInstr; kinds: BlockChangeKind[]; why: string[] } {
  if (!x.op) return { instr: x, kinds: [], why: [] };
  const { a, b, op, target } = x;
  if (a.kind === 'num' && b!.kind === 'num') {
    const v = apply(op, a.value, b!.value);
    if (v !== null && Math.abs(v) <= BLOCKOPT_LIMITS.maxFold) return { instr: { target, a: num(v) }, kinds: ['constant folding'], why: [`folded to ${showBlockArg(num(v))}`] };
    return { instr: x, kinds: [], why: [v === null ? 'division by zero is left alone' : 'the result is too large to fold'] };
  }
  const to = (arg: BlockArg, rule: string) => ({ instr: { target, a: arg.kind === 'num' ? num(arg.value) : arg }, kinds: ['algebraic simplification'] as BlockChangeKind[], why: [rule] });
  if (op === '+' && isNum(b, 0)) return to(a, 'x + 0 = x');
  if (op === '+' && isNum(a, 0)) return to(b!, '0 + x = x');
  if (op === '-' && isNum(b, 0)) return to(a, 'x − 0 = x');
  if (op === '-' && sameVar(a, b)) return to(num(0), 'x − x = 0');
  if (op === '*' && isNum(b, 1)) return to(a, 'x * 1 = x');
  if (op === '*' && isNum(a, 1)) return to(b!, '1 * x = x');
  if (op === '*' && (isNum(a, 0) || isNum(b, 0))) return to(num(0), 'x * 0 = 0');
  if (op === '/' && isNum(b, 1)) return to(a, 'x / 1 = x');
  return { instr: x, kinds: [], why: [] };
}

const sameInstr = (p: BlockInstr | null, q: BlockInstr | null) => (p && q ? showBlockInstr(p) === showBlockInstr(q) : p === q);

export function solveBlockOpt(input: BlockOptInput): BlockOptResult {
  let code: (BlockInstr | null)[] = input.code.map((x) => ({ ...x }));
  const steps: BlockOptStep[] = [{ code: [...code], line: -1, kinds: [], note: `The block as written: ${input.code.length} instruction${input.code.length === 1 ? '' : 's'}; live at exit: ${input.liveOut.length ? input.liveOut.join(', ') : 'nothing'}.` }];
  const counts: Record<BlockChangeKind, number> = { 'constant propagation': 0, 'copy propagation': 0, 'constant folding': 0, 'algebraic simplification': 0, 'dead code': 0 };
  let rounds = 0;
  for (let round = 1; round <= BLOCKOPT_LIMITS.maxRounds; round++) {
    rounds = round;
    let changed = false;
    // Forward pass.
    const known = new Map<string, number>();
    const copyOf = new Map<string, string>();
    for (let i = 0; i < code.length; i++) {
      const x = code[i];
      if (!x) continue;
      const kinds: BlockChangeKind[] = [];
      const why: string[] = [];
      const sub = (arg: BlockArg | undefined): BlockArg | undefined => {
        if (arg?.kind !== 'var') return arg;
        const k = known.get(arg.name);
        if (k !== undefined) {
          kinds.push('constant propagation');
          why.push(`${arg.name} is ${showBlockArg(num(k))}`);
          return num(k);
        }
        const c = copyOf.get(arg.name);
        if (c !== undefined) {
          kinds.push('copy propagation');
          why.push(`${arg.name} is a copy of ${c}`);
          return { kind: 'var', name: c };
        }
        return arg;
      };
      let y: BlockInstr = x.op ? { target: x.target, a: sub(x.a)!, op: x.op, b: sub(x.b) } : { target: x.target, a: sub(x.a)! };
      const s = simplify(y);
      y = s.instr;
      kinds.push(...s.kinds);
      why.push(...s.why);
      // The assignment kills what was known about its target and copies of it.
      known.delete(y.target);
      copyOf.delete(y.target);
      for (const [k, v] of [...copyOf]) if (v === y.target) copyOf.delete(k);
      if (!y.op && y.a.kind === 'num') known.set(y.target, y.a.value);
      else if (!y.op && y.a.kind === 'var' && y.a.name !== y.target) copyOf.set(y.target, y.a.name);
      if (!sameInstr(x, y)) {
        changed = true;
        for (const k of kinds) counts[k]++;
        code = code.map((z, j) => (j === i ? y : z));
        steps.push({ code: [...code], line: i, kinds: [...new Set(kinds)], note: `Line ${i + 1}: ${showBlockInstr(x)} becomes ${showBlockInstr(y)} (${[...new Set(why)].join('; ')}).` });
      } else if (why.length && round === 1) steps.push({ code: [...code], line: i, kinds: [], note: `Line ${i + 1}: ${showBlockInstr(x)} stays: ${[...new Set(why)].join('; ')}.` });
    }
    // Backward pass: dead-code elimination.
    const live = new Set(input.liveOut);
    const dead: number[] = [];
    for (let i = code.length - 1; i >= 0; i--) {
      const x = code[i];
      if (!x) continue;
      if (!live.has(x.target)) {
        dead.push(i);
        continue;
      }
      live.delete(x.target);
      for (const u of uses(x)) live.add(u);
    }
    if (dead.length) {
      changed = true;
      counts['dead code'] += dead.length;
      dead.reverse();
      const lines = dead.map((i) => `${i + 1} (${showBlockInstr(code[i]!)})`);
      code = code.map((z, j) => (dead.includes(j) ? null : z));
      steps.push({ code: [...code], line: -1, kinds: ['dead code'], note: `Dead code: line${dead.length === 1 ? '' : 's'} ${lines.join(', ')} ${dead.length === 1 ? 'is' : 'are'} removed: the value is never used later and is not live at exit.` });
    }
    if (!changed) break;
  }
  const final = code.filter((x): x is BlockInstr => x !== null);
  const removed = input.code.length - final.length;
  const names: Record<BlockChangeKind, [string, string]> = {
    'constant propagation': ['constant propagated', 'constants propagated'],
    'copy propagation': ['copy propagated', 'copies propagated'],
    'constant folding': ['constant fold', 'constant folds'],
    'algebraic simplification': ['algebraic simplification', 'algebraic simplifications'],
    'dead code': ['dead assignment removed', 'dead assignments removed'],
  };
  const did = (Object.keys(counts) as BlockChangeKind[]).filter((k) => counts[k]).map((k) => `${counts[k]} ${names[k][counts[k] === 1 ? 0 : 1]}`);
  const n0 = input.code.length;
  const answer = did.length
    ? `The block goes from ${n0} instruction${n0 === 1 ? '' : 's'} to ${final.length}${final.length ? `: ${final.map(showBlockInstr).join('; ')}` : ''}. Changes: ${did.join(', ')}.`
    : `Nothing to optimise: all ${n0} instruction${n0 === 1 ? '' : 's'} stay as written.`;
  return { input, steps, final, rounds, counts, removed, answer };
}

/** Run a block on given inputs; null on a division by zero (for tests and checks). */
export function runBlock(code: BlockInstr[], env: Record<string, number>): Record<string, number> | null {
  const e = { ...env };
  const val = (x: BlockArg) => (x.kind === 'num' ? x.value : (e[x.name] ?? 0));
  for (const x of code) {
    if (!x.op) {
      e[x.target] = val(x.a);
      continue;
    }
    const v = apply(x.op, val(x.a), val(x.b!));
    if (v === null) return null;
    e[x.target] = v;
  }
  return e;
}
