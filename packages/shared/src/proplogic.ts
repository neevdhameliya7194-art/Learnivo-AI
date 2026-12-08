/**
 * Propositional logic: read a formula, build its truth table with a column for every step,
 * and say whether it is a tautology, a contradiction or a contingency. Two formulas can be
 * compared for logical equivalence. Deterministic, no AI.
 */

export const LOGIC_LIMITS = { maxVariables: 5, maxLength: 120 } as const;

export type Formula =
  | { kind: 'var'; name: string }
  | { kind: 'const'; value: boolean }
  | { kind: 'not'; a: Formula }
  | { kind: 'and' | 'or' | 'xor' | 'implies' | 'iff'; a: Formula; b: Formula };

type Token = { t: 'var'; name: string } | { t: 'const'; value: boolean } | { t: 'op'; op: 'not' | 'and' | 'or' | 'xor' | 'implies' | 'iff' } | { t: '(' } | { t: ')' };

const WORDS: Record<string, Token> = {
  NOT: { t: 'op', op: 'not' },
  AND: { t: 'op', op: 'and' },
  OR: { t: 'op', op: 'or' },
  XOR: { t: 'op', op: 'xor' },
  IMPLIES: { t: 'op', op: 'implies' },
  IFF: { t: 'op', op: 'iff' },
  TRUE: { t: 'const', value: true },
  FALSE: { t: 'const', value: false },
};
const SYMBOLS: [string, Token][] = [
  ['<->', { t: 'op', op: 'iff' }],
  ['<=>', { t: 'op', op: 'iff' }],
  ['->', { t: 'op', op: 'implies' }],
  ['=>', { t: 'op', op: 'implies' }],
  ['↔', { t: 'op', op: 'iff' }],
  ['⇔', { t: 'op', op: 'iff' }],
  ['≡', { t: 'op', op: 'iff' }],
  ['→', { t: 'op', op: 'implies' }],
  ['⇒', { t: 'op', op: 'implies' }],
  ['¬', { t: 'op', op: 'not' }],
  ['~', { t: 'op', op: 'not' }],
  ['!', { t: 'op', op: 'not' }],
  ['∧', { t: 'op', op: 'and' }],
  ['&&', { t: 'op', op: 'and' }],
  ['&', { t: 'op', op: 'and' }],
  ['^', { t: 'op', op: 'and' }],
  ['∨', { t: 'op', op: 'or' }],
  ['||', { t: 'op', op: 'or' }],
  ['|', { t: 'op', op: 'or' }],
  ['⊕', { t: 'op', op: 'xor' }],
  ['(', { t: '(' }],
  [')', { t: ')' }],
  ['[', { t: '(' }],
  [']', { t: ')' }],
];

function tokenise(text: string): { tokens?: Token[]; error?: string } {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const sym = SYMBOLS.find(([s]) => text.startsWith(s, i));
    if (sym) {
      tokens.push(sym[1]);
      i += sym[0].length;
      continue;
    }
    const word = /^[A-Za-z]+/.exec(text.slice(i));
    if (word) {
      const w = word[0];
      const known = WORDS[w.toUpperCase()];
      if (known && w.length > 1) tokens.push(known);
      else if (w.length === 1) tokens.push(w === 'T' ? { t: 'const', value: true } : w === 'F' ? { t: 'const', value: false } : { t: 'var', name: w.toLowerCase() });
      else return { error: `"${w.slice(0, 12)}" is not a word this lab knows. Use single letters like p, q, r for statements, and not, and, or, xor, implies, iff.` };
      i += w.length;
      continue;
    }
    if (ch === '1' || ch === '0') {
      tokens.push({ t: 'const', value: ch === '1' });
      i++;
      continue;
    }
    return { error: `"${ch}" is not a symbol this lab knows. Use ~ for not, & for and, | for or, -> for implies and <-> for if and only if.` };
  }
  return { tokens };
}

/** Precedence, loosest first: iff, implies (right to left), or / xor, and, not. */
export function parseFormula(text: string): { formula?: Formula; variables?: string[]; error?: string } {
  if (!text.trim()) return { error: 'Type a formula, like (p -> q) & p -> q.' };
  if (text.length > LOGIC_LIMITS.maxLength) return { error: `Keep the formula under ${LOGIC_LIMITS.maxLength} characters.` };
  const lex = tokenise(text);
  if (!lex.tokens) return { error: lex.error };
  const tokens = lex.tokens;
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (op: string) => {
    const t = peek();
    return t !== undefined && t.t === 'op' && t.op === op;
  };
  class Bad extends Error {}
  const iff = (): Formula => {
    let a = implies();
    while (isOp('iff')) {
      pos++;
      a = { kind: 'iff', a, b: implies() };
    }
    return a;
  };
  const implies = (): Formula => {
    const a = or();
    if (isOp('implies')) {
      pos++;
      return { kind: 'implies', a, b: implies() };
    }
    return a;
  };
  const or = (): Formula => {
    let a = and();
    while (isOp('or') || isOp('xor')) {
      const kind = (peek() as { op: 'or' | 'xor' }).op;
      pos++;
      a = { kind, a, b: and() };
    }
    return a;
  };
  const and = (): Formula => {
    let a = not();
    while (isOp('and')) {
      pos++;
      a = { kind: 'and', a, b: not() };
    }
    return a;
  };
  const not = (): Formula => {
    if (isOp('not')) {
      pos++;
      return { kind: 'not', a: not() };
    }
    return atom();
  };
  const atom = (): Formula => {
    const t = peek();
    if (!t) throw new Bad('The formula ends too early: something is missing after the last symbol.');
    pos++;
    if (t.t === 'var') return { kind: 'var', name: t.name };
    if (t.t === 'const') return { kind: 'const', value: t.value };
    if (t.t === '(') {
      const inner = iff();
      if (peek()?.t !== ')') throw new Bad('A bracket is opened but never closed.');
      pos++;
      return inner;
    }
    if (t.t === ')') throw new Bad('There is a closing bracket with nothing before it to close.');
    throw new Bad('Two connectives are next to each other, or one has nothing on one side.');
  };
  try {
    const formula = iff();
    if (pos < tokens.length) {
      const t = tokens[pos]!;
      throw new Bad(t.t === ')' ? 'There is a closing bracket without an opening one.' : 'Two statements are next to each other with no connective between them.');
    }
    const variables = [...new Set(collect(formula))].sort();
    if (variables.length > LOGIC_LIMITS.maxVariables) return { error: `This formula has ${variables.length} different letters. Use at most ${LOGIC_LIMITS.maxVariables}, so the table stays readable.` };
    return { formula, variables };
  } catch (e) {
    if (e instanceof Bad) return { error: e.message };
    throw e;
  }
}

function collect(f: Formula): string[] {
  if (f.kind === 'var') return [f.name];
  if (f.kind === 'const') return [];
  if (f.kind === 'not') return collect(f.a);
  return [...collect(f.a), ...collect(f.b)];
}

const SIGN = { and: '∧', or: '∨', xor: '⊕', implies: '→', iff: '↔' } as const;
const LEVEL = { iff: 1, implies: 2, or: 3, xor: 3, and: 4, not: 5, var: 6, const: 6 } as const;

/** The formula written with the standard symbols and only the brackets it needs. */
export function showFormula(f: Formula): string {
  if (f.kind === 'var') return f.name;
  if (f.kind === 'const') return f.value ? 'T' : 'F';
  const wrap = (g: Formula, need: boolean) => (need ? `(${showFormula(g)})` : showFormula(g));
  if (f.kind === 'not') return `¬${wrap(f.a, LEVEL[f.a.kind] < LEVEL.not)}`;
  const mine = LEVEL[f.kind];
  // Brackets are kept for a looser connective inside, and wherever two different or same-level ones could be misread.
  const left = LEVEL[f.a.kind] < mine || (LEVEL[f.a.kind] === mine && (f.kind === 'implies' || f.a.kind !== f.kind));
  const right = LEVEL[f.b.kind] < mine || (LEVEL[f.b.kind] === mine && f.kind !== 'implies' && f.b.kind !== f.kind);
  return `${wrap(f.a, left)} ${SIGN[f.kind]} ${wrap(f.b, right)}`;
}

export function evaluate(f: Formula, env: Readonly<Record<string, boolean>>): boolean {
  switch (f.kind) {
    case 'var':
      return env[f.name] ?? false;
    case 'const':
      return f.value;
    case 'not':
      return !evaluate(f.a, env);
    case 'and':
      return evaluate(f.a, env) && evaluate(f.b, env);
    case 'or':
      return evaluate(f.a, env) || evaluate(f.b, env);
    case 'xor':
      return evaluate(f.a, env) !== evaluate(f.b, env);
    case 'implies':
      return !evaluate(f.a, env) || evaluate(f.b, env);
    case 'iff':
      return evaluate(f.a, env) === evaluate(f.b, env);
  }
}

/** Every compound part of the formula, inner parts first, each once; the whole formula is last. */
export function subformulas(f: Formula): Formula[] {
  const seen = new Set<string>();
  const out: Formula[] = [];
  const walk = (g: Formula) => {
    if (g.kind === 'var' || g.kind === 'const') return;
    if (g.kind === 'not') walk(g.a);
    else {
      walk(g.a);
      walk(g.b);
    }
    const key = showFormula(g);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(g);
    }
  };
  walk(f);
  return out;
}

export type LogicKind = 'tautology' | 'contradiction' | 'contingency';
export interface TruthTable {
  variables: string[];
  /** Column headings after the variables. */
  columns: string[];
  /** One row per assignment, T first: variable values, then each column. */
  rows: boolean[][];
  /** Value of the whole formula in each row. */
  result: boolean[];
  trueCount: number;
  kind: LogicKind;
  summary: string;
}

/** Rows in the usual textbook order: all true first, all false last. */
export function assignments(variables: readonly string[]): Record<string, boolean>[] {
  const n = variables.length;
  return Array.from({ length: 2 ** n }, (_, r) => Object.fromEntries(variables.map((v, i) => [v, ((r >> (n - 1 - i)) & 1) === 0])));
}

export function logicTable(f: Formula, variables: readonly string[]): TruthTable {
  const parts = subformulas(f);
  const cols = parts.length ? parts : [f];
  const envs = assignments(variables);
  const rows = envs.map((env) => [...variables.map((v) => env[v]!), ...cols.map((p) => evaluate(p, env))]);
  const result = envs.map((env) => evaluate(f, env));
  const trueCount = result.filter(Boolean).length;
  const kind: LogicKind = trueCount === result.length ? 'tautology' : trueCount === 0 ? 'contradiction' : 'contingency';
  const summary =
    kind === 'tautology'
      ? `Tautology: true in all ${result.length} rows.`
      : kind === 'contradiction'
        ? `Contradiction: false in all ${result.length} rows.`
        : `Contingency: true in ${trueCount} of ${result.length} rows and false in ${result.length - trueCount}.`;
  return { variables: [...variables], columns: cols.map(showFormula), rows, result, trueCount, kind, summary };
}

export interface Equivalence {
  variables: string[];
  equivalent: boolean;
  /** The first assignment where the two differ, as "p = T, q = F". */
  witness: string | null;
  summary: string;
}

export function compareFormulas(a: Formula, b: Formula): Equivalence {
  const variables = [...new Set([...collect(a), ...collect(b)])].sort();
  const differ = assignments(variables).find((env) => evaluate(a, env) !== evaluate(b, env));
  const witness = differ ? variables.map((v) => `${v} = ${differ[v] ? 'T' : 'F'}`).join(', ') : null;
  return {
    variables,
    equivalent: !differ,
    witness,
    summary: differ ? `Not equivalent: they differ when ${witness} (the first is ${evaluate(a, differ) ? 'T' : 'F'}, the second is ${evaluate(b, differ) ? 'T' : 'F'}).` : `Logically equivalent: the same value in all ${2 ** variables.length} rows.`,
  };
}

/** For p → q: the converse, inverse and contrapositive. null when the formula is not an implication. */
export function relatedConditionals(f: Formula): { converse: string; inverse: string; contrapositive: string } | null {
  if (f.kind !== 'implies') return null;
  const neg = (g: Formula): Formula => (g.kind === 'not' ? g.a : { kind: 'not', a: g });
  return {
    converse: showFormula({ kind: 'implies', a: f.b, b: f.a }),
    inverse: showFormula({ kind: 'implies', a: neg(f.a), b: neg(f.b) }),
    contrapositive: showFormula({ kind: 'implies', a: neg(f.b), b: neg(f.a) }),
  };
}
