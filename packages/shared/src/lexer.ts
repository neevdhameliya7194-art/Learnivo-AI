/**
 * Lexical analysis of a small piece of C: the scanner reads left to right and always takes the
 * longest lexeme that forms a token (maximal munch). Whitespace and comments are dropped, and
 * lines starting with # are left to the preprocessor. Deterministic, no AI.
 */

export const LEXER_LIMITS = { maxChars: 600, maxTokens: 200 } as const;

export type LexKind = 'keyword' | 'identifier' | 'constant' | 'string' | 'operator' | 'punctuator';

export const LEX_KIND_NAMES: Record<LexKind, string> = {
  keyword: 'keyword',
  identifier: 'identifier',
  constant: 'constant',
  string: 'string literal',
  operator: 'operator',
  punctuator: 'punctuator',
};

export const LEX_KINDS: readonly LexKind[] = ['keyword', 'identifier', 'constant', 'string', 'operator', 'punctuator'];

/** The 32 keywords of C89. */
export const C_KEYWORDS: readonly string[] = [
  'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extern', 'float', 'for', 'goto', 'if',
  'int', 'long', 'register', 'return', 'short', 'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void', 'volatile', 'while',
];

/** Operators, longest first so the scanner tries them in that order. */
const OPERATORS = ['<<=', '>>=', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '&=', '^=', '|=', '+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|', '^', '~', '?', ':', '.'];
const PUNCTUATORS = ['...', '(', ')', '{', '}', '[', ']', ';', ','];

export interface LexToken {
  text: string;
  kind: LexKind;
  line: number;
  col: number;
  /** Set when a shorter operator would also have matched here. */
  munch?: string;
}

export interface LexSymbol {
  name: string;
  uses: number;
  lines: number[];
}

export interface LexInput {
  code: string;
}

export interface LexResult {
  input: LexInput;
  tokens: LexToken[];
  counts: Record<LexKind, number>;
  symbols: LexSymbol[];
  comments: number;
  directives: number;
  answer: string;
}

const isIdStart = (ch: string) => /[A-Za-z_]/.test(ch);
const isIdPart = (ch: string) => /[A-Za-z0-9_]/.test(ch);

interface Scan {
  tokens?: LexToken[];
  comments: number;
  directives: number;
  error?: string;
}

function scan(code: string): Scan {
  const tokens: LexToken[] = [];
  let comments = 0;
  let directives = 0;
  let i = 0;
  let line = 1;
  let lineStart = 0;
  let atLineStart = true;
  const fail = (msg: string): Scan => ({ comments, directives, error: msg });
  while (i < code.length) {
    const ch = code[i]!;
    const col = i - lineStart + 1;
    if (ch === '\n') {
      i++;
      line++;
      lineStart = i;
      atLineStart = true;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '#' && atLineStart) {
      directives++;
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }
    atLineStart = false;
    if (code.startsWith('//', i)) {
      comments++;
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }
    if (code.startsWith('/*', i)) {
      const end = code.indexOf('*/', i + 2);
      if (end < 0) return fail(`The comment that starts on line ${line} is never closed with */.`);
      for (let k = i; k < end; k++) {
        if (code[k] === '\n') {
          line++;
          lineStart = k + 1;
        }
      }
      comments++;
      i = end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let k = i + 1;
      while (k < code.length && code[k] !== ch && code[k] !== '\n') k += code[k] === '\\' ? 2 : 1;
      if (k >= code.length || code[k] !== ch) return fail(ch === '"' ? `The string on line ${line} has no closing ".` : `The character constant on line ${line} has no closing '.`);
      const text = code.slice(i, k + 1);
      if (ch === "'" && text.length === 2) return fail(`'' on line ${line} is an empty character constant.`);
      tokens.push({ text, kind: ch === '"' ? 'string' : 'constant', line, col });
      i = k + 1;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(code[i + 1] ?? ''))) {
      const m = /^(0[xX][0-9A-Fa-f]+[uUlL]*|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?[uUlLfF]*)/.exec(code.slice(i))!;
      let k = i + m[0].length;
      if (k < code.length && isIdPart(code[k]!)) {
        while (k < code.length && isIdPart(code[k]!)) k++;
        return fail(`${code.slice(i, k)} on line ${line} is not a valid number or name: a name cannot start with a digit.`);
      }
      tokens.push({ text: m[0], kind: 'constant', line, col });
      i = k;
      continue;
    }
    if (isIdStart(ch)) {
      let k = i;
      while (k < code.length && isIdPart(code[k]!)) k++;
      const text = code.slice(i, k);
      tokens.push({ text, kind: C_KEYWORDS.includes(text) ? 'keyword' : 'identifier', line, col });
      i = k;
      continue;
    }
    const punct = PUNCTUATORS.find((p) => code.startsWith(p, i));
    if (punct === '...') {
      tokens.push({ text: punct, kind: 'punctuator', line, col });
      i += 3;
      continue;
    }
    const ops = OPERATORS.filter((o) => code.startsWith(o, i));
    if (ops.length) {
      const op = ops[0]!;
      const shorter = ops.find((o) => o.length < op.length);
      tokens.push({ text: op, kind: 'operator', line, col, ...(shorter ? { munch: shorter } : {}) });
      i += op.length;
      continue;
    }
    if (punct) {
      tokens.push({ text: punct, kind: 'punctuator', line, col });
      i += 1;
      continue;
    }
    return fail(`"${ch}" on line ${line}, column ${col} is not part of any C token, so the scanner reports a lexical error.`);
  }
  return { tokens, comments, directives };
}

export function parseLexer(code: string): { values?: LexInput; error?: string } {
  if (!code.trim()) return { error: 'Type a few lines of C code, such as int x = a + 5;' };
  if (code.length > LEXER_LIMITS.maxChars) return { error: `Use at most ${LEXER_LIMITS.maxChars} characters.` };
  const s = scan(code);
  if (s.error) return { error: s.error };
  if (!s.tokens!.length) return { error: 'There are no tokens: everything is whitespace, comments or # lines.' };
  if (s.tokens!.length > LEXER_LIMITS.maxTokens) return { error: `That makes more than ${LEXER_LIMITS.maxTokens} tokens. Use a shorter piece of code.` };
  return { values: { code } };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function solveLexer(input: LexInput): LexResult {
  const s = scan(input.code);
  const tokens = s.tokens ?? [];
  const counts = Object.fromEntries(LEX_KINDS.map((k) => [k, 0])) as Record<LexKind, number>;
  const table = new Map<string, LexSymbol>();
  for (const t of tokens) {
    counts[t.kind]++;
    if (t.kind === 'identifier') {
      const sym = table.get(t.text) ?? { name: t.text, uses: 0, lines: [] };
      sym.uses++;
      if (!sym.lines.includes(t.line)) sym.lines.push(t.line);
      table.set(t.text, sym);
    }
  }
  const parts = LEX_KINDS.filter((k) => counts[k] > 0).map((k) => plural(counts[k], LEX_KIND_NAMES[k]));
  const dropped = [s.comments ? plural(s.comments, 'comment') : '', s.directives ? plural(s.directives, '# line') : ''].filter(Boolean);
  const answer = `${plural(tokens.length, 'token')}: ${parts.join(', ')}.${dropped.length ? ` ${dropped.join(' and ')} dropped.` : ''}`;
  return { input, tokens, counts, symbols: [...table.values()], comments: s.comments, directives: s.directives, answer };
}
