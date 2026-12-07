/**
 * Stack applications from the data-structures syllabus, worked step by step: infix to postfix
 * (shunting-yard) with the stack at every symbol, prefix through the expression tree, evaluation
 * of postfix and prefix; and recurrence relations by the master theorem.
 */

export const EXPR_LIMITS = { maxTokens: 60 } as const;

export type ExprToken = { kind: 'operand'; text: string } | { kind: 'op'; text: string } | { kind: 'open' | 'close'; text: string };

const PREC: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3 };
const RIGHT = new Set(['^']);
const isOp = (t: string) => t in PREC;
const NORMAL: Record<string, string> = { '×': '*', '·': '*', '÷': '/', '−': '-', '–': '-', '[': '(', '{': '(', ']': ')', '}': ')' };

/** Splits an infix expression into operands (names or numbers), operators and brackets, and checks its shape. */
export function infixTokens(text: string): { tokens?: ExprToken[]; error?: string } {
  const s = [...text].map((ch) => NORMAL[ch] ?? ch).join('');
  const tokens: ExprToken[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i]!;
    if (/\s/.test(ch)) {
      i++;
    } else if (/[A-Za-z0-9_.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_.]/.test(s[j]!)) j++;
      const word = s.slice(i, j);
      if (/^[0-9.]/.test(word) && !/^\d+(\.\d+)?$/.test(word)) return { error: `"${word}" is not a number or a name.` };
      tokens.push({ kind: 'operand', text: word });
      i = j;
    } else if (isOp(ch)) {
      tokens.push({ kind: 'op', text: ch });
      i++;
    } else if (ch === '(' || ch === ')') {
      tokens.push({ kind: ch === '(' ? 'open' : 'close', text: ch });
      i++;
    } else {
      return { error: `"${ch}" cannot be used here. Use names, numbers, + - * / % ^ and brackets.` };
    }
  }
  if (!tokens.length) return { error: 'Type an expression, for example A + B * (C - D).' };
  if (tokens.length > EXPR_LIMITS.maxTokens) return { error: `Use at most ${EXPR_LIMITS.maxTokens} symbols.` };
  // Shape: operand or "(" where a value is expected; operator or ")" after a value.
  let wantValue = true;
  let depth = 0;
  for (const t of tokens) {
    if (wantValue) {
      if (t.kind === 'operand') wantValue = false;
      else if (t.kind === 'open') depth++;
      else if (t.kind === 'op' && (t.text === '-' || t.text === '+')) return { error: `A sign in front of a value (unary ${t.text}) is not supported. Write (0 ${t.text} A) instead.` };
      else return { error: t.kind === 'close' ? 'A closing bracket comes where a value is expected.' : `The operator ${t.text} has nothing on its left.` };
    } else if (t.kind === 'op') {
      wantValue = true;
    } else if (t.kind === 'close') {
      if (--depth < 0) return { error: 'There is a closing bracket with no opening bracket.' };
    } else {
      return { error: `An operator is missing before "${t.text}".` };
    }
  }
  if (wantValue) return { error: 'The expression ends with an operator; a value is missing.' };
  if (depth) return { error: `${depth} opening bracket${depth === 1 ? ' is' : 's are'} never closed.` };
  return { tokens };
}

export interface ConvertRow {
  symbol: string;
  action: string;
  stack: string;
  output: string;
}

/** Shunting-yard, recording the stack and the output after every symbol. */
export function infixToPostfix(tokens: readonly ExprToken[]): { postfix: string[]; rows: ConvertRow[] } {
  const stack: string[] = [];
  const out: string[] = [];
  const rows: ConvertRow[] = [];
  const snap = (symbol: string, action: string) => rows.push({ symbol, action, stack: stack.join(' ') || '(empty)', output: out.join(' ') });
  for (const t of tokens) {
    if (t.kind === 'operand') {
      out.push(t.text);
      snap(t.text, 'Operand: add to the output');
    } else if (t.kind === 'open') {
      stack.push('(');
      snap('(', 'Push (');
    } else if (t.kind === 'close') {
      const popped: string[] = [];
      while (stack.length && stack[stack.length - 1] !== '(') popped.push(stack.pop()!);
      stack.pop();
      out.push(...popped);
      snap(')', popped.length ? `Pop ${popped.join(' ')} to the output until (, then discard (` : 'Discard the matching (');
    } else {
      const popped: string[] = [];
      while (stack.length) {
        const top = stack[stack.length - 1]!;
        if (top === '(') break;
        const higher = PREC[top]! > PREC[t.text]!;
        const equalLeft = PREC[top]! === PREC[t.text]! && !RIGHT.has(t.text);
        if (!higher && !equalLeft) break;
        popped.push(stack.pop()!);
      }
      out.push(...popped);
      stack.push(t.text);
      snap(t.text, popped.length ? `Pop ${popped.join(' ')} (${popped.length === 1 ? 'it has' : 'they have'} higher or equal precedence), then push ${t.text}` : `Push ${t.text}`);
    }
  }
  if (stack.length) {
    const rest = [...stack].reverse();
    out.push(...rest);
    stack.length = 0;
    snap('end', `Pop what is left: ${rest.join(' ')}`);
  }
  return { postfix: out, rows };
}

export type ExprTree = { leaf: string } | { op: string; left: ExprTree; right: ExprTree };

/** Builds the expression tree from postfix. Returns null when the postfix is not well formed. */
export function postfixToTree(postfix: readonly string[]): ExprTree | null {
  const st: ExprTree[] = [];
  for (const t of postfix) {
    if (isOp(t)) {
      const right = st.pop();
      const left = st.pop();
      if (!left || !right) return null;
      st.push({ op: t, left, right });
    } else st.push({ leaf: t });
  }
  return st.length === 1 ? st[0]! : null;
}

export function treeToPrefix(t: ExprTree): string[] {
  return 'leaf' in t ? [t.leaf] : [t.op, ...treeToPrefix(t.left), ...treeToPrefix(t.right)];
}

/** Infix with every operation bracketed, so the order of evaluation is plain. */
export function treeToInfix(t: ExprTree, outer = true): string {
  if ('leaf' in t) return t.leaf;
  const s = `${treeToInfix(t.left, false)} ${t.op} ${treeToInfix(t.right, false)}`;
  return outer ? s : `(${s})`;
}

/** The tree as indented lines: operator, then its left and right parts. */
export function treeLines(t: ExprTree, depth = 0): { depth: number; text: string }[] {
  if ('leaf' in t) return [{ depth, text: t.leaf }];
  return [{ depth, text: t.op }, ...treeLines(t.left, depth + 1), ...treeLines(t.right, depth + 1)];
}

/** Tokens of a typed postfix or prefix expression: by spaces when there are any, otherwise one character each. */
export function fixTokens(text: string): { tokens?: string[]; error?: string } {
  const s = [...text.trim()].map((ch) => NORMAL[ch] ?? ch).join('');
  if (!s) return { error: 'Type an expression, for example 2 3 1 * + 9 -.' };
  const tokens = /\s/.test(s) ? s.split(/\s+/) : [...s];
  if (tokens.length > EXPR_LIMITS.maxTokens) return { error: `Use at most ${EXPR_LIMITS.maxTokens} symbols.` };
  for (const t of tokens) {
    if (!isOp(t) && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(t) && !/^\d+(\.\d+)?$/.test(t)) return { error: `"${t}" is not a value or one of + - * / % ^.` };
  }
  return { tokens };
}

export interface EvalRow {
  symbol: string;
  action: string;
  stack: string;
}

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6));

function apply(op: string, a: number, b: number): number | string {
  if ((op === '/' || op === '%') && b === 0) return `Division by zero: ${show(a)} ${op} 0.`;
  const v = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? a / b : op === '%' ? a % b : a ** b;
  return Number.isFinite(v) ? v : `${show(a)} ${op} ${show(b)} is too large or undefined.`;
}

/** Evaluates postfix (left to right) or prefix (right to left) with the stack after every symbol. */
export function evalFix(tokens: readonly string[], form: 'postfix' | 'prefix'): { value?: number; rows: EvalRow[]; error?: string; symbolic?: boolean } {
  const rows: EvalRow[] = [];
  if (tokens.some((t) => !isOp(t) && !/^\d/.test(t))) {
    return { rows, symbolic: true, error: 'Evaluation needs numbers. With names such as A and B the expression can be converted but not evaluated.' };
  }
  const st: number[] = [];
  const order = form === 'postfix' ? tokens : [...tokens].reverse();
  for (const t of order) {
    if (!isOp(t)) {
      st.push(Number(t));
      rows.push({ symbol: t, action: `Push ${t}`, stack: st.map(show).join(' ') });
      continue;
    }
    if (st.length < 2) return { rows, error: `The operator ${t} needs two values, but the stack holds ${st.length}. This is not a valid ${form} expression.` };
    // Postfix: the first value popped is the right operand. Prefix (scanned from the right): it is the left one.
    const first = st.pop()!;
    const second = st.pop()!;
    const [a, b] = form === 'postfix' ? [second, first] : [first, second];
    const v = apply(t, a, b);
    if (typeof v === 'string') return { rows, error: v };
    st.push(v);
    rows.push({ symbol: t, action: `Pop ${show(first)} and ${show(second)}; push ${show(a)} ${t} ${show(b)} = ${show(v)}`, stack: st.map(show).join(' ') });
  }
  if (st.length !== 1) return { rows, error: `${st.length} values are left on the stack, so an operator is missing. This is not a valid ${form} expression.` };
  return { value: st[0]!, rows };
}

/** Tree of a typed prefix expression, or null when it is not well formed. */
export function prefixToTree(prefix: readonly string[]): ExprTree | null {
  let i = 0;
  const read = (): ExprTree | null => {
    const t = prefix[i++];
    if (t === undefined) return null;
    if (!isOp(t)) return { leaf: t };
    const left = read();
    const right = left && read();
    return left && right ? { op: t, left, right } : null;
  };
  const tree = read();
  return tree && i === prefix.length ? tree : null;
}

export function treeToPostfix(t: ExprTree): string[] {
  return 'leaf' in t ? [t.leaf] : [...treeToPostfix(t.left), ...treeToPostfix(t.right), t.op];
}

// ---------- Recurrences ----------

export interface RecurrenceResult {
  /** e.g. "Θ(n log n)" */
  answer: string;
  caseName: string;
  steps: string[];
}

const num = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000));

function power(base: string, exp: number): string {
  if (exp === 0) return '';
  if (exp === 1) return base;
  return `${base}^${num(exp)}`;
}

/** n^k · log^p n written the way textbooks do; "1" when both exponents are zero. */
export function polyLog(k: number, p: number): string {
  const n = power('n', k);
  const l = p === 0 ? '' : p === 1 ? 'log n' : `log^${num(p)} n`;
  return [n, l].filter(Boolean).join(' ') || '1';
}

export function checkMaster(a: number, b: number, k: number, p: number): string | null {
  if (!Number.isFinite(a) || a < 1) return 'a (the number of subproblems) must be 1 or more.';
  if (!Number.isFinite(b) || b <= 1) return 'b (how much the input shrinks) must be greater than 1.';
  if (!Number.isFinite(k) || k < 0) return 'k (the power of n in the extra work) must be 0 or more.';
  if (!Number.isFinite(p)) return 'p (the power of log n) must be a number; use 0 when there is no log.';
  return null;
}

/** Master theorem (extended form) for T(n) = a·T(n/b) + Θ(n^k · log^p n). */
export function masterTheorem(a: number, b: number, k: number, p: number): RecurrenceResult {
  const c = Math.log(a) / Math.log(b);
  const cText = Math.abs(c - Math.round(c)) < 1e-9 ? String(Math.round(c)) : num(c);
  const bk = b ** k;
  const steps = [
    `T(n) = ${a === 1 ? '' : num(a)}T(n/${num(b)}) + Θ(${polyLog(k, p)}), so a = ${num(a)}, b = ${num(b)}, k = ${num(k)}, p = ${num(p)}.`,
    `Compare a with b^k: b^k = ${num(b)}^${num(k)} = ${num(bk)}, and log_b a = log_${num(b)} ${num(a)} = ${cText}.`,
  ];
  const same = Math.abs(a - bk) < 1e-9 * Math.max(1, a);
  if (!same && a > bk) {
    const ans = `Θ(${polyLog(Number(cText), 0)})`;
    return { answer: ans, caseName: 'Case 1: a > b^k', steps: [...steps, `a = ${num(a)} > ${num(bk)} = b^k: the recursive calls dominate, so T(n) = Θ(n^(log_b a)) = ${ans}.`] };
  }
  if (same) {
    if (p > -1) {
      const ans = `Θ(${polyLog(k, p + 1)})`;
      return { answer: ans, caseName: 'Case 2: a = b^k', steps: [...steps, `a = b^k and p = ${num(p)} > −1: every level costs about the same, so one more log factor appears: T(n) = Θ(n^k log^(p+1) n) = ${ans}.`] };
    }
    if (p === -1) {
      const ans = `Θ(${[power('n', k), 'log log n'].filter(Boolean).join(' ')})`;
      return { answer: ans, caseName: 'Case 2: a = b^k, p = −1', steps: [...steps, `a = b^k and p = −1: T(n) = Θ(n^k log log n) = ${ans}.`] };
    }
    const ans = `Θ(${polyLog(k, 0)})`;
    return { answer: ans, caseName: 'Case 2: a = b^k, p < −1', steps: [...steps, `a = b^k and p = ${num(p)} < −1: T(n) = Θ(n^k) = ${ans}.`] };
  }
  const ans = p >= 0 ? `Θ(${polyLog(k, p)})` : `Θ(${polyLog(k, 0)})`;
  return { answer: ans, caseName: 'Case 3: a < b^k', steps: [...steps, `a = ${num(a)} < ${num(bk)} = b^k: the work outside the recursive calls dominates, so T(n) = ${p >= 0 ? 'Θ(n^k log^p n)' : 'Θ(n^k), since p < 0'} = ${ans}.`] };
}

export function checkSubtract(a: number, b: number, k: number): string | null {
  if (!Number.isFinite(a) || a <= 0) return 'a (the number of subproblems) must be greater than 0.';
  if (!Number.isFinite(b) || b <= 0) return 'b (how much the input is reduced by) must be greater than 0.';
  if (!Number.isFinite(k) || k < 0) return 'k (the power of n in the extra work) must be 0 or more.';
  return null;
}

/** Subtract-and-conquer: T(n) = a·T(n − b) + Θ(n^k). */
export function subtractRecurrence(a: number, b: number, k: number): RecurrenceResult {
  const head = `T(n) = ${a === 1 ? '' : num(a)}T(n − ${num(b)}) + Θ(${polyLog(k, 0)}), so a = ${num(a)}, b = ${num(b)}, k = ${num(k)}.`;
  if (a < 1) {
    const ans = `Θ(${polyLog(k, 0)})`;
    return { answer: ans, caseName: 'a < 1', steps: [head, `a < 1: the recursive part shrinks at every level, so the first call dominates: T(n) = Θ(n^k) = ${ans}.`] };
  }
  if (a === 1) {
    const ans = `Θ(${polyLog(k + 1, 0)})`;
    return { answer: ans, caseName: 'a = 1', steps: [head, `a = 1: there are n/b levels and each costs up to n^k, so T(n) = Θ(n^(k+1)) = ${ans}.`] };
  }
  const base = b === 1 ? num(a) : `${num(a)}^(n/${num(b)})`;
  const ans = `Θ(${[power('n', k), b === 1 ? `${num(a)}^n` : base].filter(Boolean).join(' · ')})`;
  return { answer: ans, caseName: 'a > 1', steps: [head, `a > 1: the number of calls multiplies by ${num(a)} at each of the n/b levels, so T(n) = Θ(n^k · a^(n/b)) = ${ans}. This is exponential.`] };
}

export const RECURRENCE_EXAMPLES = [
  { label: 'Merge sort', form: 'divide', a: 2, b: 2, k: 1, p: 0 },
  { label: 'Binary search', form: 'divide', a: 1, b: 2, k: 0, p: 0 },
  { label: 'Strassen', form: 'divide', a: 7, b: 2, k: 2, p: 0 },
  { label: 'Karatsuba', form: 'divide', a: 3, b: 2, k: 1, p: 0 },
  { label: 'Linear recursion', form: 'subtract', a: 1, b: 1, k: 0, p: 0 },
  { label: 'Towers of Hanoi', form: 'subtract', a: 2, b: 1, k: 0, p: 0 },
] as const;
