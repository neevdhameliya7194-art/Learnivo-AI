/**
 * A recursive-descent parser for arithmetic expressions, traced call by call. The grammar has no
 * left recursion and is LL(1):
 *   E  → T E'        E' → + T E' | − T E' | ε
 *   T  → F T'        T' → * F T' | / F T' | ε
 *   F  → ( E ) | name | number
 * Each nonterminal is one procedure that looks at the next token to choose a rule. The parser also
 * emits postfix (a translation scheme: print an operator after both operands). Deterministic, no AI.
 */

export const RECDESC_LIMITS = { maxTokens: 30 } as const;

export type RdTokenKind = 'name' | 'number' | 'op' | '(' | ')';
export interface RdToken {
  kind: RdTokenKind;
  text: string;
}

export interface RdInput {
  tokens: RdToken[];
}

export interface RdRow {
  step: number;
  depth: number;
  /** The call stack after this step, outermost first. */
  stack: string[];
  /** Index of the next token (tokens.length = end). */
  pos: number;
  note: string;
}

export interface RdResult {
  input: RdInput;
  rows: RdRow[];
  ok: boolean;
  /** 1-based token number where parsing failed. */
  errorAt?: number;
  postfix: string[];
  calls: number;
  maxDepth: number;
  answer: string;
}

const MINUS = '−';

export function parseRecDesc(text: string): { values?: RdInput; error?: string } {
  const tokens: RdToken[] = [];
  let i = 0;
  const s = text;
  while (i < s.length) {
    const ch = s[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j]!)) j++;
      tokens.push({ kind: 'name', text: s.slice(i, j) });
      i = j;
    } else if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < s.length && /[0-9.]/.test(s[j]!)) j++;
      const num = s.slice(i, j);
      if (!/^\d+(\.\d+)?$/.test(num)) return { error: `"${num}" is not a number.` };
      tokens.push({ kind: 'number', text: num });
      i = j;
    } else if ('+-−*×/÷'.includes(ch)) {
      tokens.push({ kind: 'op', text: ch === '-' ? MINUS : ch === '×' ? '*' : ch === '÷' ? '/' : ch });
      i++;
    } else if (ch === '(' || ch === ')') {
      tokens.push({ kind: ch, text: ch });
      i++;
    } else return { error: `"${ch}" cannot appear in an expression. Use names, numbers, + − * / and brackets.` };
  }
  if (!tokens.length) return { error: 'Type an expression, such as a + b * c.' };
  if (tokens.length > RECDESC_LIMITS.maxTokens) return { error: `Use at most ${RECDESC_LIMITS.maxTokens} tokens.` };
  return { values: { tokens } };
}

class RdFail extends Error {
  constructor(
    readonly pos: number,
    readonly why: string,
  ) {
    super(why);
  }
}

export function solveRecDesc(input: RdInput): RdResult {
  const { tokens } = input;
  const rows: RdRow[] = [];
  const stack: string[] = [];
  const postfix: string[] = [];
  let pos = 0;
  let calls = 0;
  let maxDepth = 0;
  const show = (p: number) => (p < tokens.length ? `“${tokens[p]!.text}”` : 'the end');
  const log = (note: string) => rows.push({ step: rows.length + 1, depth: stack.length, stack: stack.slice(), pos, note });
  const enter = (name: string, why: string) => {
    stack.push(name);
    calls++;
    maxDepth = Math.max(maxDepth, stack.length);
    log(`${name}: ${why}`);
  };
  const leave = () => {
    stack.pop();
  };
  const peek = () => tokens[pos];
  const isOp = (ops: string) => peek()?.kind === 'op' && ops.includes(peek()!.text);

  const E = () => {
    enter('E', `next is ${show(pos)}; use E → T E′.`);
    T();
    Ep();
    leave();
  };
  const Ep = () => {
    if (isOp(`+${MINUS}`)) {
      const op = peek()!.text;
      enter('E′', `next is “${op}”; use E′ → ${op} T E′.`);
      pos++;
      log(`match “${op}”.`);
      T();
      postfix.push(op);
      log(`print “${op}” after both operands. Postfix so far: ${postfix.join(' ')}`);
      Ep();
      leave();
    } else {
      enter('E′', `next is ${show(pos)}, not + or ${MINUS}; use E′ → ε and return.`);
      leave();
    }
  };
  const T = () => {
    enter('T', `next is ${show(pos)}; use T → F T′.`);
    F();
    Tp();
    leave();
  };
  const Tp = () => {
    if (isOp('*/')) {
      const op = peek()!.text;
      enter('T′', `next is “${op}”; use T′ → ${op} F T′.`);
      pos++;
      log(`match “${op}”.`);
      F();
      postfix.push(op);
      log(`print “${op}” after both operands. Postfix so far: ${postfix.join(' ')}`);
      Tp();
      leave();
    } else {
      enter('T′', `next is ${show(pos)}, not * or /; use T′ → ε and return.`);
      leave();
    }
  };
  const F = () => {
    const t = peek();
    if (t?.kind === '(') {
      enter('F', 'next is “(”; use F → ( E ).');
      pos++;
      log('match “(”.');
      E();
      if (peek()?.kind !== ')') {
        log(`F expects “)” but finds ${show(pos)}.`);
        throw new RdFail(pos, `F expects “)” to close the bracket but finds ${show(pos)}.`);
      }
      pos++;
      log('match “)”.');
      leave();
    } else if (t?.kind === 'name' || t?.kind === 'number') {
      enter('F', `next is “${t.text}”; use F → ${t.kind}.`);
      pos++;
      postfix.push(t.text);
      log(`match ${t.kind} “${t.text}” and print it. Postfix so far: ${postfix.join(' ')}`);
      leave();
    } else {
      enter('F', `next is ${show(pos)}: no rule of F starts with it.`);
      throw new RdFail(pos, `F expects “(”, a name or a number but finds ${show(pos)}.`);
    }
  };

  let ok = true;
  let errorAt: number | undefined;
  let why = '';
  try {
    E();
    if (pos < tokens.length) {
      log(`E has returned but ${show(pos)} is left over.`);
      throw new RdFail(pos, `the expression is complete before ${show(pos)}, which is left over.`);
    }
    log('E has returned at the end of the input: accepted.');
  } catch (e) {
    if (!(e instanceof RdFail)) throw e;
    ok = false;
    errorAt = e.pos + 1;
    why = e.why;
  }
  const n = tokens.length;
  const answer = ok
    ? `Accepted: ${n} token${n === 1 ? '' : 's'}, ${calls} procedure calls, call stack at most ${maxDepth} deep. Postfix: ${postfix.join(' ')}`
    : `Rejected at ${errorAt! > n ? 'the end' : `token ${errorAt}`}: ${why}`;
  return { input, rows, ok, errorAt, postfix, calls, maxDepth, answer };
}
