/**
 * One-pass code generation for Boolean expressions and flow of control with backpatching, as in the
 * dragon book: jumps are written with an empty target, kept on true, false and next lists, and filled
 * in when the target instruction is known. Deterministic, no AI; nothing the student types is run.
 */

export const BACKPATCH_LIMITS = { maxInstructions: 40, first: 100 } as const;

export type BpExpr =
  | { k: 'rel'; a: string; op: string; b: string }
  | { k: 'const'; v: boolean }
  | { k: 'not'; a: BpExpr }
  | { k: 'and' | 'or'; a: BpExpr; b: BpExpr };

export type BpStmt =
  | { k: 'assign'; to: string; a: string; op: string | null; b: string | null }
  | { k: 'if'; cond: BpExpr; then: BpStmt; else: BpStmt | null }
  | { k: 'while'; cond: BpExpr; body: BpStmt }
  | { k: 'block'; body: BpStmt[] };

export interface BackpatchInput {
  program: BpStmt[];
}

export interface BpInstr {
  /** Text before the jump target, e.g. "if a < b goto", or the whole instruction when it is no jump. */
  text: string;
  jump: boolean;
  target: number | null;
}

export interface BpStep {
  note: string;
  code: BpInstr[];
  /** Instruction numbers written or filled in at this step. */
  changed: number[];
}

export interface BackpatchResult {
  input: BackpatchInput;
  code: BpInstr[];
  /** The first number after the code. */
  end: number;
  steps: BpStep[];
  patches: number;
  lines: string[];
  answer: string;
}

type Tok = { t: 'id' | 'op' | 'word'; v: string };
const WORDS = new Set(['if', 'else', 'while', 'true', 'false']);

function scan(text: string): Tok[] {
  const toks: Tok[] = [];
  const re = /\s+|([A-Za-z_]\w*|\d+)|(&&|\|\||==|!=|<=|>=|[-+*/%<>!=(){};])|(.)/gy;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m[3]) throw new Error(`"${m[3]}" is not understood here.`);
    if (m[1]) toks.push({ t: WORDS.has(m[1]) ? 'word' : 'id', v: m[1] });
    else if (m[2]) toks.push({ t: 'op', v: m[2] });
  }
  return toks;
}

const RELS = new Set(['<', '>', '<=', '>=', '==', '!=']);

export function parseBackpatch(text: string): { values?: BackpatchInput; error?: string } {
  if (!text.trim()) return { error: 'Type a statement, like if (a < b) x = 1;' };
  try {
    const toks = scan(text.replace(/−/g, '-'));
    let i = 0;
    const is = (v: string) => toks[i]?.v === v;
    const eat = (v: string, where: string) => {
      if (!is(v)) throw new Error(`"${v}" is missing ${where}${toks[i] ? `, before "${toks[i]!.v}"` : ' at the end'}.`);
      i++;
    };
    const operand = (): string => {
      const p = toks[i];
      if (p?.t !== 'id') throw new Error(`A name or a whole number is missing ${p ? `before "${p.v}"` : 'at the end'}.`);
      i++;
      return p.v;
    };
    const primary = (): BpExpr => {
      if (is('!')) {
        i++;
        return { k: 'not', a: primary() };
      }
      if (is('(')) {
        i++;
        const e = or();
        eat(')', 'after a condition');
        return e;
      }
      if (is('true') || is('false')) return { k: 'const', v: toks[i++]!.v === 'true' };
      const a = operand();
      const op = toks[i]?.v ?? '';
      if (!RELS.has(op)) throw new Error(`Compare "${a}" with something, like ${a} < 10.`);
      i++;
      return { k: 'rel', a, op, b: operand() };
    };
    const and = (): BpExpr => {
      let e = primary();
      while (is('&&')) {
        i++;
        e = { k: 'and', a: e, b: primary() };
      }
      return e;
    };
    const or = (): BpExpr => {
      let e = and();
      while (is('||')) {
        i++;
        e = { k: 'or', a: e, b: and() };
      }
      return e;
    };
    const condition = (word: string) => {
      eat('(', `after ${word}`);
      const e = or();
      eat(')', 'after a condition');
      return e;
    };
    const statement = (): BpStmt => {
      if (is('if')) {
        i++;
        const cond = condition('if');
        const then = statement();
        if (!is('else')) return { k: 'if', cond, then, else: null };
        i++;
        return { k: 'if', cond, then, else: statement() };
      }
      if (is('while')) {
        i++;
        const cond = condition('while');
        return { k: 'while', cond, body: statement() };
      }
      if (is('{')) {
        i++;
        const body: BpStmt[] = [];
        while (toks[i] && !is('}')) body.push(statement());
        eat('}', 'after a block');
        if (!body.length) throw new Error('Put at least one statement inside { }.');
        return { k: 'block', body };
      }
      const p = toks[i];
      if (p?.t !== 'id' || /^\d/.test(p.v)) throw new Error(`A statement is missing ${p ? `before "${p.v}"` : 'at the end'}. Use an assignment, if, while or { }.`);
      i++;
      eat('=', `after ${p.v}`);
      const a = operand();
      const op = toks[i] && '+-*/%'.includes(toks[i]!.v) ? toks[i++]!.v : null;
      const b = op ? operand() : null;
      if (toks[i] && '+-*/%'.includes(toks[i]!.v)) throw new Error('Use at most one arithmetic operator in an assignment, like x = y + 1.');
      eat(';', 'after an assignment');
      return { k: 'assign', to: p.v, a, op, b };
    };
    const program: BpStmt[] = [];
    while (i < toks.length) program.push(statement());
    const values = { program };
    if (solveBackpatch(values).code.length > BACKPATCH_LIMITS.maxInstructions) return { error: `This makes more than ${BACKPATCH_LIMITS.maxInstructions} instructions. Use a shorter program.` };
    return { values };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const listText = (xs: number[]) => `{${xs.join(', ')}}`;

export function solveBackpatch(input: BackpatchInput): BackpatchResult {
  const code: BpInstr[] = [];
  const steps: BpStep[] = [];
  let patches = 0;
  const next = () => BACKPATCH_LIMITS.first + code.length;
  const step = (note: string, changed: number[] = []) => steps.push({ note, code: code.map((x) => ({ ...x })), changed });
  const emit = (text: string, jump = false, target: number | null = null): number => {
    code.push({ text, jump, target });
    return next() - 1;
  };
  const patch = (list: number[], target: number, why: string) => {
    if (!list.length) return;
    for (const n of list) code[n - BACKPATCH_LIMITS.first]!.target = target;
    patches += list.length;
    step(`backpatch(${listText(list)}, ${target}): ${why}.`, list);
  };

  const expr = (e: BpExpr): { t: number[]; f: number[] } => {
    if (e.k === 'rel') {
      const t = [emit(`if ${e.a} ${e.op} ${e.b} goto`, true)];
      const f = [emit('goto', true)];
      step(`${e.a} ${e.op} ${e.b}: write two jumps with empty targets. truelist = ${listText(t)}, falselist = ${listText(f)}.`, [...t, ...f]);
      return { t, f };
    }
    if (e.k === 'const') {
      const n = [emit('goto', true)];
      step(`${e.v}: one jump, on the ${e.v ? 'truelist' : 'falselist'} ${listText(n)}.`, n);
      return e.v ? { t: n, f: [] } : { t: [], f: n };
    }
    if (e.k === 'not') {
      const a = expr(e.a);
      step(`!: no code, just swap the lists. truelist = ${listText(a.f)}, falselist = ${listText(a.t)}.`);
      return { t: a.f, f: a.t };
    }
    const a = expr(e.a);
    const m = next();
    if (e.k === 'or') {
      patch(a.f, m, 'if the left side of || is false, test the right side');
      const b = expr(e.b);
      const t = [...a.t, ...b.t];
      step(`||: merge the truelists into ${listText(t)}; falselist = ${listText(b.f)}.`);
      return { t, f: b.f };
    }
    patch(a.t, m, 'if the left side of && is true, test the right side');
    const b = expr(e.b);
    const f = [...a.f, ...b.f];
    step(`&&: merge the falselists into ${listText(f)}; truelist = ${listText(b.t)}.`);
    return { t: b.t, f };
  };

  /** Returns the nextlist: jumps to whatever follows the statement. */
  const statement = (s: BpStmt): number[] => {
    if (s.k === 'assign') {
      const n = emit(`${s.to} = ${s.a}${s.op ? ` ${s.op} ${s.b}` : ''}`);
      step('An assignment is written at once: there is nothing to fill in.', [n]);
      return [];
    }
    if (s.k === 'block') return sequence(s.body);
    if (s.k === 'if') {
      const c = expr(s.cond);
      patch(c.t, next(), 'the condition is true, so go to the then part');
      const a = statement(s.then);
      if (!s.else) {
        const out = [...c.f, ...a];
        step(`if: a false condition skips the then part. nextlist = ${listText(out)}.`);
        return out;
      }
      const skip = emit('goto', true);
      step(`Before else, write a jump over the else part. It joins the nextlist: ${listText([skip])}.`, [skip]);
      patch(c.f, next(), 'the condition is false, so go to the else part');
      const b = statement(s.else);
      const out = [...a, skip, ...b];
      step(`if–else: nextlist = ${listText(out)}.`);
      return out;
    }
    const begin = next();
    const c = expr(s.cond);
    patch(c.t, next(), 'the condition is true, so go to the loop body');
    const a = statement(s.body);
    patch(a, begin, 'after the body, test the condition again');
    const back = emit('goto', true, begin);
    step(`End of the loop body: jump back to the test at ${begin}. nextlist = the falselist ${listText(c.f)}.`, [back]);
    return c.f;
  };

  function sequence(list: BpStmt[]): number[] {
    let open: number[] = [];
    list.forEach((s, i) => {
      if (i) patch(open, next(), 'the next statement starts here');
      open = statement(s);
    });
    return open;
  }

  const open = sequence(input.program);
  patch(open, next(), 'the program ends here');
  const jumps = code.filter((x) => x.jump).length;
  const end = next();
  const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  return {
    input,
    code,
    end,
    steps,
    patches,
    lines: [
      `Instructions are numbered from ${BACKPATCH_LIMITS.first}; ${end} is the first place after the code.`,
      `${plural(jumps, 'jump')}, of which ${patches} ${patches === 1 ? 'was' : 'were'} filled in later${jumps > patches ? `; the ${jumps - patches === 1 ? 'one' : jumps - patches} going back to a loop test ${jumps - patches === 1 ? 'was' : 'were'} known at once` : ''}.`,
    ],
    answer: `One pass gives ${plural(code.length, 'instruction')}, with ${plural(patches, 'jump target')} backpatched.`,
  };
}

/** One instruction as text; an empty target is shown as a line. */
export const bpInstrText = (x: BpInstr) => (x.jump ? `${x.text} ${x.target ?? '_'}` : x.text);
