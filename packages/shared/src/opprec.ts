/**
 * Operator-precedence parsing of E → E + E | E − E | E * E | E / E | E ^ E | ( E ) | id.
 * Relations between the topmost terminal a on the stack and the next input b:
 *   a ⋖ b or a ≐ b: shift b;  a ⋗ b: reduce the handle (pop back to the last ⋖);  $ and $: accept.
 * ^ is highest and right-associative; * and / beat + and −; those four are left-associative.
 * Deterministic, no AI.
 */

export const OPPREC_LIMITS = { maxTokens: 15 } as const;

export const OPPREC_TERMINALS = ['+', '-', '*', '/', '^', 'id', '(', ')', '$'] as const;
export type OpPrecTerminal = (typeof OPPREC_TERMINALS)[number];
export type OpPrecRelation = '⋖' | '≐' | '⋗' | '';

export interface OpPrecToken {
  /** What the student typed: a name, a number or an operator. */
  text: string;
  kind: OpPrecTerminal;
}

export interface OpPrecInput {
  tokens: OpPrecToken[];
}

export interface OpPrecSymbol {
  /** 'E' for a reduced non-terminal, otherwise the token text. */
  text: string;
  kind: OpPrecTerminal | 'E';
}

export interface OpPrecRow {
  step: number;
  /** Stack before the action, bottom first ($ at the bottom). */
  stack: OpPrecSymbol[];
  /** Unread input before the action, ending with $. */
  input: OpPrecToken[];
  /** Relation between the top terminal and the next input. */
  rel: OpPrecRelation;
  action: 'shift' | 'reduce' | 'accept' | 'error';
  /** For a reduce: the stack index where the handle starts. */
  handleFrom?: number;
  production?: string;
  note: string;
}

export interface OpPrecResult {
  input: OpPrecInput;
  rows: OpPrecRow[];
  accepted: boolean;
  shifts: number;
  reductions: string[];
  /** Terminals that occur, in table order, for the relation table. */
  used: OpPrecTerminal[];
  answer: string;
}

const PREC: Partial<Record<OpPrecTerminal, number>> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
const isOp = (t: OpPrecTerminal) => PREC[t] !== undefined;
const show = (t: string) => t.replace('-', '−');

/** The operator-precedence relation between a (top terminal on the stack) and b (next input). */
export function opPrecRelation(a: OpPrecTerminal, b: OpPrecTerminal): OpPrecRelation {
  if (a === '$') return b === '$' || b === ')' ? '' : '⋖';
  if (b === '$') return a === '(' ? '' : '⋗';
  if (a === 'id' || a === ')') return b === 'id' || b === '(' ? '' : '⋗';
  if (a === '(') return b === ')' ? '≐' : '⋖';
  // a is an operator.
  if (b === 'id' || b === '(') return '⋖';
  if (b === ')') return '⋗';
  const [pa, pb] = [PREC[a]!, PREC[b]!];
  if (pa !== pb) return pa > pb ? '⋗' : '⋖';
  return a === '^' ? '⋖' : '⋗';
}

export function parseOpPrec(text: string): { values?: OpPrecInput; error?: string } {
  const src = text.replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/');
  if (!src.trim()) return { error: 'Type an expression, such as id + id * id.' };
  const tokens: OpPrecToken[] = [];
  const re = /\s*(?:([A-Za-z_][A-Za-z0-9_]*|\d+(?:\.\d+)?)|([-+*/^()]))/y;
  let i = 0;
  while (i < src.length) {
    if (/^\s+$/.test(src.slice(i))) break;
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) {
      const ch = src.slice(i).trim()[0]!;
      return { error: `"${ch}" is not allowed. Use names or numbers, + − * / ^ and brackets.` };
    }
    tokens.push(m[1] ? { text: m[1], kind: 'id' } : { text: m[2]!, kind: m[2] as OpPrecTerminal });
    i = re.lastIndex;
  }
  if (tokens.length > OPPREC_LIMITS.maxTokens) return { error: `Use at most ${OPPREC_LIMITS.maxTokens} tokens (names, numbers, operators and brackets).` };
  return { values: { tokens } };
}

const symText = (s: OpPrecSymbol[]) => s.map((x) => show(x.text)).join(' ');

export function solveOpPrec(input: OpPrecInput): OpPrecResult {
  const stack: OpPrecSymbol[] = [{ text: '$', kind: '$' }];
  const rest: OpPrecToken[] = [...input.tokens, { text: '$', kind: '$' }];
  const rows: OpPrecRow[] = [];
  const reductions: string[] = [];
  let shifts = 0;
  let accepted = false;
  const topTerminal = (upTo = stack.length - 1) => {
    for (let k = upTo; k >= 0; k--) if (stack[k]!.kind !== 'E') return k;
    return 0;
  };
  for (let guard = 0; guard < 200; guard++) {
    const t = topTerminal();
    const a = stack[t]!.kind as OpPrecTerminal;
    const aText = show(stack[t]!.text);
    const b = rest[0]!;
    const rel = opPrecRelation(a, b.kind);
    const base = { step: rows.length + 1, stack: stack.slice(), input: rest.slice(), rel };
    if (a === '$' && b.kind === '$') {
      const ok = stack.length === 2 && stack[1]!.kind === 'E';
      accepted = ok;
      rows.push({ ...base, action: ok ? 'accept' : 'error', note: ok ? 'Only $ E is on the stack and the input is used up: accept.' : 'The input is empty, so there is nothing to parse.' });
      break;
    }
    if (rel === '⋖' || rel === '≐') {
      stack.push({ text: b.text, kind: b.kind });
      rest.shift();
      shifts++;
      rows.push({ ...base, action: 'shift', note: `${aText} ${rel} ${show(b.text)}, so shift ${show(b.text)}.` });
      continue;
    }
    if (rel === '') {
      rows.push({ ...base, action: 'error', note: `There is no relation between ${show(a)} and ${show(b.kind)}, so the expression is not well formed: reject.` });
      break;
    }
    // a ⋗ b: find the handle by going down to the terminal related ⋖ to the one above it.
    let top = t;
    let below = topTerminal(top - 1);
    while (opPrecRelation(stack[below]!.kind as OpPrecTerminal, stack[top]!.kind as OpPrecTerminal) === '≐') {
      top = below;
      below = topTerminal(top - 1);
    }
    const from = below + 1;
    const handle = stack.slice(from);
    const kinds = handle.map((x) => x.kind).join(' ');
    let production = '';
    if (kinds === 'id') production = `E → id`;
    else if (handle.length === 3 && handle[0]!.kind === 'E' && isOp(handle[1]!.kind as OpPrecTerminal) && handle[2]!.kind === 'E') production = `E → E ${show(handle[1]!.text)} E`;
    else if (kinds === '( E )') production = 'E → ( E )';
    if (!production) {
      rows.push({ ...base, action: 'error', handleFrom: from, note: `${aText} ⋗ ${show(b.text)}, but the handle ${symText(handle)} matches no production: reject.` });
      break;
    }
    const label = kinds === 'id' ? `E → ${handle[0]!.text}` : production;
    reductions.push(label);
    stack.splice(from, handle.length, { text: 'E', kind: 'E' });
    rows.push({ ...base, action: 'reduce', handleFrom: from, production: label, note: `${aText} ⋗ ${show(b.text)}, so reduce the handle ${symText(handle)} by ${label}.` });
  }
  const present = new Set<OpPrecTerminal>(['$', ...input.tokens.map((t) => t.kind)]);
  const used = OPPREC_TERMINALS.filter((t) => present.has(t));
  const last = rows.at(-1)!;
  const answer = accepted
    ? `Accepted in ${rows.length} steps: ${shifts} shift${shifts === 1 ? '' : 's'} and ${reductions.length} reduction${reductions.length === 1 ? '' : 's'}.`
    : `Rejected at step ${last.step}: ${last.note.replace(/: reject\.$/, '.').replace(/^There/, 'there')}`;
  return { input, rows, accepted, shifts, reductions, used, answer };
}
