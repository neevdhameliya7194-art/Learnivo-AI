/**
 * One assignment such as X = (A + B) * (C + D), compiled for five kinds of machine as in a
 * computer organisation course: three-address, two-address, one-address (accumulator),
 * zero-address (stack) and load/store (RISC). Every program is listed with the effect of each
 * instruction, the number of instructions, data memory references and registers used, and the
 * stack program can be stepped through. Deterministic, no AI.
 */

export const ADDRCODE_LIMITS = { operands: 8, nameLength: 4 } as const;

export type AddrNode = { k: 'var'; name: string } | { k: 'op'; op: '+' | '-' | '*' | '/'; l: AddrNode; r: AddrNode };

export interface AddrCodeInput {
  target: string;
  tree: AddrNode;
  /** The expression as typed, tidied (spaces round operators). */
  text: string;
}

const MNEMONIC = { '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV' } as const;
const COMMUTES = { '+': true, '-': false, '*': true, '/': false } as const;

/** X = expression, with + − × ÷ (also written - * /), brackets and variable names of up to 4 letters or digits. */
export function parseAddrCode(text: string): { values?: AddrCodeInput; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
  if (!t) return { error: 'Type an assignment such as X = (A + B) * (C + D).' };
  const eq = t.split('=');
  if (eq.length !== 2) return { error: 'Write exactly one = sign, with the variable to store on its left: X = (A + B) * (C + D).' };
  const target = eq[0]!.trim();
  const nameRe = new RegExp(`^[A-Za-z][A-Za-z0-9]{0,${ADDRCODE_LIMITS.nameLength - 1}}$`);
  if (!nameRe.test(target)) return { error: `"${target || ' '}" cannot be stored to. Put one variable name (a letter, then up to ${ADDRCODE_LIMITS.nameLength - 1} letters or digits) left of =.` };
  const reserved = (n: string) => /^[RT]\d+$/i.test(n);
  const reservedMsg = (n: string) => `"${n}" looks like a register or a temporary cell. Choose other names: R1, R2… are registers and T1, T2… temporary cells here.`;
  if (reserved(target)) return { error: reservedMsg(target) };
  const toks = eq[1]!.match(/[A-Za-z][A-Za-z0-9]*|\d+(?:\.\d+)?|[()+\-*/]|\S/g) ?? [];
  if (!toks.length) return { error: 'Type an expression after the = sign.' };
  let i = 0;
  let operands = 0;
  const fail = (msg: string): never => {
    throw new Error(msg);
  };
  const primary = (): AddrNode => {
    const tok = toks[i];
    if (tok === undefined) return fail('The expression ends too soon: an operand is missing at the end.');
    if (tok === '(') {
      i++;
      const e = expr();
      if (toks[i] !== ')') return fail('A bracket is opened but never closed.');
      i++;
      return e;
    }
    if (/^\d/.test(tok)) return fail(`"${tok}" is a number. Give constants a name (such as K) so every operand is in memory.`);
    if (/^[A-Za-z]/.test(tok)) {
      if (!nameRe.test(tok)) return fail(`"${tok}" is too long. Variable names have up to ${ADDRCODE_LIMITS.nameLength} letters or digits.`);
      if (reserved(tok)) return fail(reservedMsg(tok));
      i++;
      operands++;
      if (operands > ADDRCODE_LIMITS.operands) return fail(`Use at most ${ADDRCODE_LIMITS.operands} operands.`);
      return { k: 'var', name: tok };
    }
    if (tok === '-' || tok === '+') return fail('A sign in front of an operand (unary minus) is not supported. Write it as a subtraction, such as (Z - A).');
    return fail(`"${tok}" is not expected here: an operand or an opening bracket should come next.`);
  };
  const term = (): AddrNode => {
    let left = primary();
    while (toks[i] === '*' || toks[i] === '/') {
      const op = toks[i++] as '*' | '/';
      left = { k: 'op', op, l: left, r: primary() };
    }
    return left;
  };
  const expr = (): AddrNode => {
    let left = term();
    while (toks[i] === '+' || toks[i] === '-') {
      const op = toks[i++] as '+' | '-';
      left = { k: 'op', op, l: left, r: term() };
    }
    return left;
  };
  try {
    const tree = expr();
    if (i < toks.length) return { error: toks[i] === ')' ? 'There is a closing bracket without an opening one.' : `"${toks[i]}" is not expected here: an operator should come between two operands.` };
    return { values: { target, tree, text: `${target} = ${showAddrExpr(tree)}` } };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export function showAddrExpr(n: AddrNode, parent = 0, right = false): string {
  if (n.k === 'var') return n.name;
  const prec = n.op === '+' || n.op === '-' ? 1 : 2;
  const s = `${showAddrExpr(n.l, prec)} ${n.op} ${showAddrExpr(n.r, prec, true)}`;
  // Brackets when the parent binds tighter, or on the right of − and ÷ at the same level.
  return prec < parent || (right && prec === parent) ? `(${s})` : s;
}

export type AddrKind = 'three' | 'two' | 'one' | 'zero' | 'risc';
export const ADDR_KINDS: AddrKind[] = ['three', 'two', 'one', 'zero', 'risc'];
export const ADDR_INFO: Record<AddrKind, { name: string; rule: string }> = {
  three: { name: 'Three-address', rule: 'Each instruction names a destination and two sources, in memory or registers: ADD R1, A, B means R1 ← M[A] + M[B].' },
  two: { name: 'Two-address', rule: 'The first operand is both a source and the destination: ADD R1, B means R1 ← R1 + M[B]. MOV copies.' },
  one: { name: 'One-address (accumulator)', rule: 'Every operation works on the accumulator AC and one memory operand: ADD B means AC ← AC + M[B].' },
  zero: { name: 'Zero-address (stack)', rule: 'Operations take their operands from the top of the stack and push the result: SUB computes (second from top) − (top).' },
  risc: { name: 'Load/store (RISC)', rule: 'Only LOAD and STORE touch memory; operations work on registers only: ADD R1, R1, R2.' },
};

export interface AddrInstr {
  text: string;
  effect: string;
  /** Data memory reads and writes (instruction fetches are not counted). */
  mem: number;
  /** Zero-address only: the stack after this instruction, bottom first. */
  stack?: string[];
}

export interface AddrProgram {
  kind: AddrKind;
  code: AddrInstr[];
  instructions: number;
  memRefs: number;
  /** Registers used at once at most (temporary memory cells for the accumulator machine). */
  registers: number;
  temps: number;
}

export interface AddrCodeResult {
  input: AddrCodeInput;
  postfix: string;
  programs: Record<AddrKind, AddrProgram>;
  answer: string;
}

const isVar = (n: AddrNode): n is { k: 'var'; name: string } => n.k === 'var';

/** Lowest-numbered free register first, so the programs look as they do in textbooks. */
function registers() {
  const used = new Set<number>();
  let most = 0;
  return {
    take() {
      let r = 1;
      while (used.has(r)) r++;
      used.add(r);
      most = Math.max(most, used.size);
      return r;
    },
    free(r: number) {
      used.delete(r);
    },
    get most() {
      return most;
    },
  };
}

function three(input: AddrCodeInput): AddrProgram {
  const regs = registers();
  const code: AddrInstr[] = [];
  const { tree, target } = input;
  if (isVar(tree)) code.push({ text: `MOV ${target}, ${tree.name}`, effect: `M[${target}] ← M[${tree.name}]`, mem: 2 });
  // Returns the operand naming where the node's value is: a variable or a register.
  const gen = (n: AddrNode, dest: string | null): string => {
    if (isVar(n)) return n.name;
    const a = gen(n.l, null);
    const b = gen(n.r, null);
    for (const x of [a, b]) if (/^R\d+$/.test(x)) regs.free(Number(x.slice(1)));
    const d = dest ?? `R${regs.take()}`;
    const show = (x: string) => (/^R\d+$/.test(x) ? x : `M[${x}]`);
    const mem = [a, b].filter((x) => !/^R\d+$/.test(x)).length + (dest ? 1 : 0);
    code.push({ text: `${MNEMONIC[n.op]} ${d}, ${a}, ${b}`, effect: `${dest ? `M[${d}]` : d} ← ${show(a)} ${n.op} ${show(b)}`, mem });
    return d;
  };
  if (!isVar(tree)) gen(tree, target);
  return program('three', code, regs.most, 0);
}

function two(input: AddrCodeInput): AddrProgram {
  const regs = registers();
  const code: AddrInstr[] = [];
  const gen = (n: AddrNode): number => {
    if (isVar(n)) {
      const r = regs.take();
      code.push({ text: `MOV R${r}, ${n.name}`, effect: `R${r} ← M[${n.name}]`, mem: 1 });
      return r;
    }
    const a = gen(n.l);
    if (isVar(n.r)) code.push({ text: `${MNEMONIC[n.op]} R${a}, ${n.r.name}`, effect: `R${a} ← R${a} ${n.op} M[${n.r.name}]`, mem: 1 });
    else {
      const b = gen(n.r);
      code.push({ text: `${MNEMONIC[n.op]} R${a}, R${b}`, effect: `R${a} ← R${a} ${n.op} R${b}`, mem: 0 });
      regs.free(b);
    }
    return a;
  };
  const r = gen(input.tree);
  code.push({ text: `MOV ${input.target}, R${r}`, effect: `M[${input.target}] ← R${r}`, mem: 1 });
  return program('two', code, regs.most, 0);
}

function one(input: AddrCodeInput): AddrProgram {
  const code: AddrInstr[] = [];
  let temps = 0;
  let live = 0;
  // Leaves the node's value in AC.
  const gen = (n: AddrNode) => {
    if (isVar(n)) {
      code.push({ text: `LOAD ${n.name}`, effect: `AC ← M[${n.name}]`, mem: 1 });
      return;
    }
    if (isVar(n.r)) {
      gen(n.l);
      code.push({ text: `${MNEMONIC[n.op]} ${n.r.name}`, effect: `AC ← AC ${n.op} M[${n.r.name}]`, mem: 1 });
      return;
    }
    if (COMMUTES[n.op] && isVar(n.l)) {
      gen(n.r);
      code.push({ text: `${MNEMONIC[n.op]} ${n.l.name}`, effect: `AC ← AC ${n.op} M[${n.l.name}] (the order does not matter for ${n.op})`, mem: 1 });
      return;
    }
    // Both sides need work: park one in a temporary cell. For − and ÷ the right side is parked, so the left can be in AC.
    const [first, second] = COMMUTES[n.op] ? [n.l, n.r] : [n.r, n.l];
    gen(first);
    live++;
    temps = Math.max(temps, live);
    const T = `T${live}`;
    code.push({ text: `STORE ${T}`, effect: `M[${T}] ← AC`, mem: 1 });
    gen(second);
    code.push({ text: `${MNEMONIC[n.op]} ${T}`, effect: `AC ← AC ${n.op} M[${T}]`, mem: 1 });
    live--;
  };
  gen(input.tree);
  code.push({ text: `STORE ${input.target}`, effect: `M[${input.target}] ← AC`, mem: 1 });
  return program('one', code, 1, temps);
}

function zero(input: AddrCodeInput): AddrProgram {
  const wrap = (x: string) => (x.includes(' ') ? `(${x})` : x);
  const code: AddrInstr[] = [];
  const stack: string[] = [];
  const gen = (n: AddrNode) => {
    if (isVar(n)) {
      stack.push(n.name);
      code.push({ text: `PUSH ${n.name}`, effect: `TOS ← M[${n.name}]`, mem: 1, stack: [...stack] });
      return;
    }
    gen(n.l);
    gen(n.r);
    const b = stack.pop()!;
    const a = stack.pop()!;
    stack.push(showAddrExpr(n));
    code.push({ text: MNEMONIC[n.op], effect: `pop ${wrap(b)} and ${wrap(a)}, push ${showAddrExpr(n)}`, mem: 0, stack: [...stack] });
  };
  gen(input.tree);
  stack.pop();
  code.push({ text: `POP ${input.target}`, effect: `M[${input.target}] ← TOS`, mem: 1, stack: [] });
  let depth = 0;
  for (const c of code) depth = Math.max(depth, c.stack!.length);
  return program('zero', code, depth, 0);
}

function risc(input: AddrCodeInput): AddrProgram {
  const regs = registers();
  const code: AddrInstr[] = [];
  const gen = (n: AddrNode): number => {
    if (isVar(n)) {
      const r = regs.take();
      code.push({ text: `LOAD R${r}, ${n.name}`, effect: `R${r} ← M[${n.name}]`, mem: 1 });
      return r;
    }
    const a = gen(n.l);
    const b = gen(n.r);
    regs.free(b);
    code.push({ text: `${MNEMONIC[n.op]} R${a}, R${a}, R${b}`, effect: `R${a} ← R${a} ${n.op} R${b}`, mem: 0 });
    return a;
  };
  const r = gen(input.tree);
  code.push({ text: `STORE ${input.target}, R${r}`, effect: `M[${input.target}] ← R${r}`, mem: 1 });
  return program('risc', code, regs.most, 0);
}

function program(kind: AddrKind, code: AddrInstr[], registersUsed: number, temps: number): AddrProgram {
  return { kind, code, instructions: code.length, memRefs: code.reduce((s, c) => s + c.mem, 0), registers: registersUsed, temps };
}

function postfixOf(n: AddrNode): string {
  return isVar(n) ? n.name : `${postfixOf(n.l)} ${postfixOf(n.r)} ${n.op}`;
}

export function solveAddrCode(input: AddrCodeInput): AddrCodeResult {
  const programs = { three: three(input), two: two(input), one: one(input), zero: zero(input), risc: risc(input) };
  const answer = `Instructions: three-address ${programs.three.instructions}, two-address ${programs.two.instructions}, one-address ${programs.one.instructions}, zero-address ${programs.zero.instructions}, load/store ${programs.risc.instructions}.`;
  return { input, postfix: postfixOf(input.tree), programs, answer };
}

/** Runs a program on given memory values; used by the tests to prove every program computes the same answer. */
export function runAddrProgram(p: AddrProgram, memory: Record<string, number>): Record<string, number> {
  const M: Record<string, number> = { ...memory };
  const R: Record<string, number> = {};
  const stack: number[] = [];
  let AC = 0;
  const val = (x: string) => (/^R\d+$/.test(x) ? R[x]! : M[x]!);
  const apply = (op: string, a: number, b: number) => (op === 'ADD' ? a + b : op === 'SUB' ? a - b : op === 'MUL' ? a * b : a / b);
  for (const { text } of p.code) {
    const [mn, rest = ''] = text.split(/ (.*)/s);
    const args = rest.split(',').map((s) => s.trim()).filter(Boolean);
    const isOp = ['ADD', 'SUB', 'MUL', 'DIV'].includes(mn!);
    if (p.kind === 'zero') {
      if (mn === 'PUSH') stack.push(M[args[0]!]!);
      else if (mn === 'POP') M[args[0]!] = stack.pop()!;
      else {
        const b = stack.pop()!;
        const a = stack.pop()!;
        stack.push(apply(mn!, a, b));
      }
    } else if (p.kind === 'one') {
      if (mn === 'LOAD') AC = M[args[0]!]!;
      else if (mn === 'STORE') M[args[0]!] = AC;
      else AC = apply(mn!, AC, M[args[0]!]!);
    } else if (mn === 'MOV') {
      if (/^R\d+$/.test(args[0]!)) R[args[0]!] = val(args[1]!);
      else M[args[0]!] = val(args[1]!);
    } else if (mn === 'LOAD') R[args[0]!] = M[args[1]!]!;
    else if (mn === 'STORE') M[args[0]!] = R[args[1]!]!;
    else if (isOp && args.length === 3) {
      const v = apply(mn!, val(args[1]!), val(args[2]!));
      if (/^R\d+$/.test(args[0]!)) R[args[0]!] = v;
      else M[args[0]!] = v;
    } else if (isOp) R[args[0]!] = apply(mn!, val(args[0]!), val(args[1]!));
  }
  return M;
}

export const ADDRCODE_EXAMPLES = [
  { label: 'X = (A + B) * (C + D)', text: 'X = (A + B) * (C + D)' },
  { label: 'Subtraction order', text: 'Y = A - (B - C) * D' },
  { label: 'Longer expression', text: 'Z = (A + B * C) / (D - E * F)' },
  { label: 'Just a copy', text: 'X = A' },
] as const;
