/**
 * fork() process trees, the classic operating-systems exam question ("how many times is hello printed?").
 * A small C-like program is compiled to a few instructions and every process is run to the end:
 * fork() copies the calling process, returning a positive pid in the parent and 0 in the child, and
 * && and || short-circuit as in C, so `fork() && fork() || fork()` makes 5 processes.
 * Supported: fork(); printf("text"); for (i = 0; i < n; i++) …; if (…) … else …; exit(0);
 * blocks in braces, ! and comparisons of fork() with 0. Output is treated as unbuffered.
 * Deterministic, no AI.
 */

export const FORKTREE_LIMITS = { maxProcesses: 64, maxLoop: 6, maxChars: 600, maxSteps: 20000 } as const;

type Op =
  | { op: 'fork'; site: number }
  | { op: 'not' }
  | { op: 'jz'; to: number }
  | { op: 'jnz'; to: number }
  | { op: 'jmp'; to: number }
  | { op: 'print'; text: string }
  | { op: 'exit' }
  | { op: 'loopInit'; slot: number }
  | { op: 'loopTest'; slot: number; n: number; to: number }
  | { op: 'loopInc'; slot: number };

export interface FtInput {
  code: string;
  ops: Op[];
  sites: number;
}

export interface FtProcess {
  id: number;
  parent: number | null;
  /** Which fork() in the code (1 = first in the text) created it; null for the original process. */
  site: number | null;
  depth: number;
  prints: string[];
  /** Children in the order they were created. */
  children: number[];
  exited: boolean;
}

export interface FtResult {
  input: FtInput;
  processes: FtProcess[];
  forks: number;
  printCounts: { text: string; count: number }[];
  totalPrints: number;
  steps: string[];
  answer: string;
}

export const FORKTREE_EXAMPLES = [
  { label: 'Three forks', code: 'fork();\nfork();\nfork();\nprintf("hi\\n");' },
  { label: 'Loop with printf', code: 'for (i = 0; i < 3; i++) {\n  fork();\n  printf("hi\\n");\n}' },
  { label: '&& and ||', code: 'fork() && fork() || fork();\nprintf("x\\n");' },
  { label: 'Child and parent', code: 'if (fork() == 0) {\n  printf("child\\n");\n  fork();\n} else {\n  printf("parent\\n");\n}\nprintf("end\\n");' },
];

type Tok = { t: string; v: string };

function tokenize(src: string): { toks?: Tok[]; error?: string } {
  const toks: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (src.startsWith('//', i)) {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let text = '';
      while (j < src.length && src[j] !== '"') {
        if (src[j] === '\\' && j + 1 < src.length) {
          text += src[j + 1] === 'n' ? '' : src[j + 1];
          j += 2;
        } else text += src[j++];
      }
      if (j >= src.length) return { error: 'A string is missing its closing quote (").' };
      toks.push({ t: 'str', v: text.trim() });
      i = j + 1;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (['&&', '||', '==', '!=', '<=', '>=', '++'].includes(two)) {
      toks.push({ t: two, v: two });
      i += 2;
      continue;
    }
    if ('(){};!<>=,'.includes(ch)) {
      toks.push({ t: ch, v: ch });
      i++;
      continue;
    }
    const w = /^[A-Za-z_][A-Za-z0-9_]*|^\d+/.exec(src.slice(i));
    if (w) {
      toks.push({ t: /^\d/.test(w[0]) ? 'num' : 'id', v: w[0] });
      i += w[0].length;
      continue;
    }
    return { error: `"${ch}" is not understood here. Use fork(), printf("…"), for, if, else, exit(0), braces and && || !.` };
  }
  return { toks };
}

class Parser {
  ops: Op[] = [];
  sites = 0;
  loops = 0;
  k = 0;
  constructor(private toks: Tok[]) {}
  peek(o = 0) {
    return this.toks[this.k + o];
  }
  eat(t: string, what?: string): Tok {
    const x = this.toks[this.k];
    if (!x || x.t !== t) throw new Error(`Expected ${what ?? `"${t}"`}${x ? ` but found "${x.v}"` : ' but the code ended'}.`);
    this.k++;
    return x;
  }
  isWord(v: string, o = 0) {
    const x = this.peek(o);
    return !!x && x.t === 'id' && x.v === v;
  }
  emit(o: Op) {
    this.ops.push(o);
    return this.ops.length - 1;
  }
  program() {
    while (this.k < this.toks.length) this.stmt();
  }
  stmt(): void {
    const x = this.peek()!;
    if (x.t === '{') {
      this.k++;
      while (this.peek() && this.peek()!.t !== '}') this.stmt();
      this.eat('}', 'a closing brace }');
      return;
    }
    if (x.t === ';') {
      this.k++;
      return;
    }
    if (x.t === 'id' && (x.v === 'int' || x.v === 'void') && this.isWord('main', 1)) {
      // int main() { … }: the wrapper is skipped and its block runs.
      this.k += 2;
      this.eat('(');
      if (this.isWord('void')) this.k++;
      this.eat(')');
      return;
    }
    if (x.t === 'id' && x.v === 'for') return this.forStmt();
    if (x.t === 'id' && x.v === 'if') return this.ifStmt();
    if (x.t === 'id' && (x.v === 'printf' || x.v === 'print' || x.v === 'puts')) {
      this.k++;
      this.eat('(');
      const s = this.eat('str', 'a string in quotes, such as "hi"');
      // Extra printf arguments are not supported.
      this.eat(')', 'a closing bracket after the string');
      this.eat(';', 'a semicolon');
      this.emit({ op: 'print', text: s.v || '(empty line)' });
      return;
    }
    if (x.t === 'id' && (x.v === 'exit' || x.v === 'return')) {
      this.k++;
      if (x.v === 'exit') {
        this.eat('(');
        this.eat('num', 'a number such as exit(0)');
        this.eat(')');
      } else if (this.peek()?.t === 'num') this.k++;
      this.eat(';', 'a semicolon');
      this.emit({ op: 'exit' });
      return;
    }
    if (x.t === 'id' && x.v === 'wait') {
      // wait() changes the order processes run in, not how many there are or what they print.
      this.k++;
      this.eat('(');
      while (this.peek() && this.peek()!.t !== ')') this.k++;
      this.eat(')');
      this.eat(';', 'a semicolon');
      return;
    }
    this.expr();
    this.eat(';', 'a semicolon');
  }
  forStmt() {
    this.k++;
    this.eat('(');
    if (this.isWord('int')) this.k++;
    const v = this.eat('id', 'a loop variable such as i').v;
    this.eat('=');
    const start = this.eat('num', 'a starting value such as 0');
    this.eat(';');
    const v2 = this.eat('id', 'the loop variable').v;
    const rel = this.peek();
    if (!rel || (rel.t !== '<' && rel.t !== '<=')) throw new Error(`Write the loop test as ${v} < n or ${v} <= n.`);
    this.k++;
    const end = Number(this.eat('num', 'a whole number').v);
    this.eat(';');
    if (this.peek()?.t === '++') {
      this.k++;
      this.eat('id', 'the loop variable');
    } else {
      this.eat('id', 'the loop variable');
      this.eat('++', `${v}++`);
    }
    this.eat(')');
    if (v2 !== v) throw new Error(`The loop starts ${v} but tests ${v2}; use one variable.`);
    const n = Math.max(0, (rel.t === '<=' ? end + 1 : end) - Number(start.v));
    if (n > FORKTREE_LIMITS.maxLoop) throw new Error(`Keep loops to at most ${FORKTREE_LIMITS.maxLoop} rounds.`);
    const slot = this.loops++;
    this.emit({ op: 'loopInit', slot });
    const test = this.emit({ op: 'loopTest', slot, n, to: -1 });
    this.stmt();
    this.emit({ op: 'loopInc', slot });
    this.emit({ op: 'jmp', to: test });
    (this.ops[test] as { to: number }).to = this.ops.length;
  }
  ifStmt() {
    this.k++;
    this.eat('(');
    this.expr();
    this.eat(')', 'a closing bracket after the condition');
    const jz = this.emit({ op: 'jz', to: -1 });
    this.stmt();
    if (this.isWord('else')) {
      this.k++;
      const jmp = this.emit({ op: 'jmp', to: -1 });
      (this.ops[jz] as { to: number }).to = this.ops.length;
      this.stmt();
      (this.ops[jmp] as { to: number }).to = this.ops.length;
    } else (this.ops[jz] as { to: number }).to = this.ops.length;
  }
  expr() {
    this.and();
    while (this.peek()?.t === '||') {
      this.k++;
      const j = this.emit({ op: 'jnz', to: -1 });
      this.and();
      (this.ops[j] as { to: number }).to = this.ops.length;
    }
  }
  and() {
    this.unary();
    while (this.peek()?.t === '&&') {
      this.k++;
      const j = this.emit({ op: 'jz', to: -1 });
      this.unary();
      (this.ops[j] as { to: number }).to = this.ops.length;
    }
  }
  unary(): void {
    if (this.peek()?.t === '!') {
      this.k++;
      this.unary();
      this.emit({ op: 'not' });
      return;
    }
    if (this.peek()?.t === '(') {
      this.k++;
      this.expr();
      this.eat(')');
    } else if (this.isWord('fork')) {
      this.k++;
      this.eat('(');
      this.eat(')', 'fork()');
      this.emit({ op: 'fork', site: ++this.sites });
    } else {
      const x = this.peek();
      throw new Error(x ? `"${x.v}" is not understood here: a statement is fork(), printf("…"), for, if or exit(0).` : 'The code ends too early.');
    }
    const c = this.peek();
    if (c && (c.t === '==' || c.t === '!=' || c.t === '>')) {
      this.k++;
      const num = this.eat('num', 'a number');
      if (num.v !== '0') throw new Error('Compare fork() with 0 only: == 0 means the child, != 0 or > 0 the parent.');
      if (c.t === '==') this.emit({ op: 'not' });
    }
  }
}

/** Parse the program into instructions. */
export function parseForkTree(code: string): { values?: FtInput; error?: string } {
  const src = code.replace(/[“”]/g, '"').replace(/^\s*#.*$/gm, '');
  if (!src.trim()) return { error: 'Type a program, such as fork(); fork(); printf("hi");' };
  if (src.length > FORKTREE_LIMITS.maxChars) return { error: `Keep the program under ${FORKTREE_LIMITS.maxChars} characters.` };
  const tk = tokenize(src);
  if (!tk.toks) return { error: tk.error };
  const p = new Parser(tk.toks);
  try {
    p.program();
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!p.sites) return { error: 'The program has no fork(), so it stays one process. Add a fork().' };
  return { values: { code, ops: p.ops, sites: p.sites } };
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export function solveForkTree(input: FtInput): FtResult {
  type Live = { id: number; pc: number; acc: number; loops: number[] };
  const processes: FtProcess[] = [{ id: 0, parent: null, site: null, depth: 0, prints: [], children: [], exited: false }];
  const queue: Live[] = [{ id: 0, pc: 0, acc: 0, loops: [] }];
  let steps = 0;
  let tooMany = false;
  // Run each process to its end in order of creation (a real scheduler may interleave them).
  for (let q = 0; q < queue.length && !tooMany; q++) {
    const p = queue[q]!;
    const me = processes[p.id]!;
    while (p.pc < input.ops.length) {
      if (++steps > FORKTREE_LIMITS.maxSteps) break;
      const o = input.ops[p.pc]!;
      p.pc++;
      if (o.op === 'fork') {
        if (processes.length >= FORKTREE_LIMITS.maxProcesses) {
          tooMany = true;
          break;
        }
        const id = processes.length;
        processes.push({ id, parent: p.id, site: o.site, depth: me.depth + 1, prints: [], children: [], exited: false });
        me.children.push(id);
        queue.push({ id, pc: p.pc, acc: 0, loops: [...p.loops] });
        p.acc = 1;
      } else if (o.op === 'not') p.acc = p.acc ? 0 : 1;
      else if (o.op === 'jz') {
        if (!p.acc) p.pc = o.to;
      } else if (o.op === 'jnz') {
        if (p.acc) p.pc = o.to;
      } else if (o.op === 'jmp') p.pc = o.to;
      else if (o.op === 'print') me.prints.push(o.text);
      else if (o.op === 'exit') {
        me.exited = true;
        break;
      } else if (o.op === 'loopInit') p.loops[o.slot] = 0;
      else if (o.op === 'loopTest') {
        if ((p.loops[o.slot] ?? 0) >= o.n) p.pc = o.to;
      } else p.loops[o.slot] = (p.loops[o.slot] ?? 0) + 1;
    }
  }
  if (tooMany) {
    return {
      input,
      processes,
      forks: processes.length - 1,
      printCounts: [],
      totalPrints: 0,
      steps: [`The program makes more than ${FORKTREE_LIMITS.maxProcesses} processes, so it was stopped.`],
      answer: `This program makes more than ${FORKTREE_LIMITS.maxProcesses} processes; shrink a loop or remove a fork() to see the whole tree.`,
    };
  }
  const counts = new Map<string, number>();
  for (const p of processes) for (const t of p.prints) counts.set(t, (counts.get(t) ?? 0) + 1);
  const printCounts = [...counts].map(([text, count]) => ({ text, count }));
  const totalPrints = printCounts.reduce((s, x) => s + x.count, 0);
  const forks = processes.length - 1;
  const stepsText = processes.map((p) => {
    const made = p.parent === null ? 'P0 is the original process' : `P${p.id} is made by P${p.parent} at the ${ordinal(p.site!)} fork() in the code (it gets 0 there; its parent gets P${p.id}'s pid)`;
    const kids = p.children.length ? `; it creates ${p.children.map((c) => `P${c}`).join(', ')}` : '';
    const out = p.prints.length ? `; it prints ${p.prints.join(', ')}` : '; it prints nothing';
    return `${made}${kids}${out}${p.exited ? ' and exits' : ''}.`;
  });
  const printPart = printCounts.length ? `; ${printCounts.map((x) => `"${x.text}" is printed ${times(x.count)}`).join(', ')}` : '; nothing is printed';
  const answer = `The program ends with ${processes.length} processes (the original and ${forks} made by fork())${printPart}.`;
  return { input, processes, forks, printCounts, totalPrints, steps: stepsText, answer };
}
