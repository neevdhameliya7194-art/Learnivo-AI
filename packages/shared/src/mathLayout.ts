/**
 * Typeset maths without a WebView: LaTeX → a small layout tree that the app draws with
 * ordinary native views (stacked fractions, raised powers, root signs, stretched brackets,
 * matrices), plus a spoken form for screen readers.
 *
 * This is a presentation parser for the LaTeX that tutors and textbooks actually write,
 * not a TeX engine. Unknown commands stay visible as typed (never dropped), and anything
 * too long or too deeply nested is refused so the caller falls back to readable text
 * (latexToText).
 */
import { LATEX_SYMBOLS } from './mathText';

export type SymKind = 'ident' | 'num' | 'op' | 'rel' | 'punct' | 'open' | 'close' | 'fn' | 'text' | 'other';

export type MathNode =
  | { t: 'row'; items: MathNode[] }
  | { t: 'sym'; text: string; kind: SymKind; bold?: boolean }
  | { t: 'space'; em: number }
  | { t: 'frac'; num: MathNode; den: MathNode }
  | { t: 'binom'; top: MathNode; bottom: MathNode }
  | { t: 'sqrt'; body: MathNode; index?: MathNode }
  | { t: 'scripts'; base: MathNode; sup?: MathNode; sub?: MathNode }
  | { t: 'bigop'; op: string; limits: boolean; sup?: MathNode; sub?: MathNode }
  | { t: 'fenced'; open: string; close: string; body: MathNode }
  | {
      t: 'grid';
      kind: 'matrix' | 'cases' | 'lines';
      open: string;
      close: string;
      rows: MathNode[][];
      align: ('left' | 'center' | 'right')[];
    }
  | { t: 'accent'; mark: AccentMark; body: MathNode };

export type AccentMark = 'vec' | 'hat' | 'bar' | 'tilde' | 'dot' | 'ddot' | 'underline';

export class MathParseError extends Error {}

/** Longer formulas are shown as text: they would not fit a phone screen anyway. */
export const MAX_MATH_LENGTH = 2000;
const MAX_DEPTH = 30;
const MAX_NODES = 1500;

const RELATIONS = new Set(['=', '<', '>', '≤', '≥', '≠', '≈', '≡', '∼', '∝', '→', '←', '⇒', '⇐', '↔', '⇔', '↦', '∈', '∉', '⊂', '⊆', '⊃', '∥', '⊥', '≪', '≫', '⟶', '⇌', '⇋', ':=', '∣']);
const OPERATORS = new Set(['+', '−', '×', '·', '÷', '±', '∓', '∪', '∩', '∧', '∨', '⊕', '⊗', '∘', '∖', '*', '/', '⋆']);
const OPENS: Record<string, string> = {
  '(': '(',
  '[': '[',
  '\\{': '{',
  '\\lbrace': '{',
  '|': '|',
  '\\|': '‖',
  '\\Vert': '‖',
  '\\vert': '|',
  '\\lvert': '|',
  '\\lVert': '‖',
  '\\langle': '⟨',
  '\\lfloor': '⌊',
  '\\lceil': '⌈',
  '.': '',
};
const CLOSES: Record<string, string> = {
  ')': ')',
  ']': ']',
  '\\}': '}',
  '\\rbrace': '}',
  '|': '|',
  '\\|': '‖',
  '\\Vert': '‖',
  '\\vert': '|',
  '\\rvert': '|',
  '\\rVert': '‖',
  '\\rangle': '⟩',
  '\\rfloor': '⌋',
  '\\rceil': '⌉',
  '.': '',
};

/** Big operators: limits go above and below in display maths (∫ keeps them at the side). */
const BIG_OPS: Record<string, { op: string; limits: boolean }> = {
  sum: { op: 'Σ', limits: true },
  prod: { op: 'Π', limits: true },
  coprod: { op: '∐', limits: true },
  bigcup: { op: '⋃', limits: true },
  bigcap: { op: '⋂', limits: true },
  bigoplus: { op: '⨁', limits: true },
  int: { op: '∫', limits: false },
  iint: { op: '∬', limits: false },
  iiint: { op: '∭', limits: false },
  oint: { op: '∮', limits: false },
  lim: { op: 'lim', limits: true },
  limsup: { op: 'lim sup', limits: true },
  liminf: { op: 'lim inf', limits: true },
  max: { op: 'max', limits: true },
  min: { op: 'min', limits: true },
  sup: { op: 'sup', limits: true },
  inf: { op: 'inf', limits: true },
  argmax: { op: 'arg max', limits: true },
  argmin: { op: 'arg min', limits: true },
};
const FUNCTIONS = new Set([
  'log',
  'ln',
  'lg',
  'exp',
  'sin',
  'cos',
  'tan',
  'sec',
  'csc',
  'cot',
  'sinh',
  'cosh',
  'tanh',
  'coth',
  'arcsin',
  'arccos',
  'arctan',
  'det',
  'gcd',
  'lcm',
  'arg',
  'deg',
  'dim',
  'ker',
  'Pr',
  'mod',
  'bmod',
  'tr',
  'rank',
  'sgn',
  'Re',
  'Im',
]);
const ACCENTS: Record<string, AccentMark> = {
  vec: 'vec',
  overrightarrow: 'vec',
  hat: 'hat',
  widehat: 'hat',
  bar: 'bar',
  overline: 'bar',
  tilde: 'tilde',
  widetilde: 'tilde',
  dot: 'dot',
  ddot: 'ddot',
  underline: 'underline',
};
const TEXT_CMDS = new Set(['text', 'textrm', 'textit', 'textbf', 'textsf', 'texttt', 'mbox', 'hbox', 'textnormal']);
const UPRIGHT_CMDS = new Set(['mathrm', 'operatorname', 'mathsf', 'mathtt']);
const STYLE_CMDS = new Set([
  'mathit',
  'mathcal',
  'mathscr',
  'mathfrak',
  'boldsymbol',
  'bm',
  'mathbf',
  'boxed',
  'displaystyle',
  'textstyle',
  'scriptstyle',
  'overbrace',
  'underbrace',
  'phantom',
  'mathbb',
]);
const IGNORED = new Set([
  'displaystyle',
  'textstyle',
  'scriptstyle',
  'limits',
  'nolimits',
  'big',
  'Big',
  'bigg',
  'Bigg',
  'bigl',
  'bigr',
  'Bigl',
  'Bigr',
  'biggl',
  'biggr',
  'Biggl',
  'Biggr',
  'nonumber',
  'notag',
  'label',
]);
const SPACES: Record<string, number> = {
  ',': 0.17,
  ':': 0.22,
  ';': 0.28,
  ' ': 0.25,
  quad: 1,
  qquad: 2,
  '!': 0,
  enspace: 0.5,
  thinspace: 0.17,
};
const MATRIX_ENVS: Record<string, [string, string]> = {
  matrix: ['', ''],
  smallmatrix: ['', ''],
  pmatrix: ['(', ')'],
  bmatrix: ['[', ']'],
  Bmatrix: ['{', '}'],
  vmatrix: ['|', '|'],
  Vmatrix: ['‖', '‖'],
  array: ['', ''],
};
const LINE_ENVS = new Set(['aligned', 'align', 'align*', 'alignat', 'alignat*', 'gather', 'gather*', 'gathered', 'equation', 'equation*', 'split', 'multline', 'eqnarray']);
const BLACKBOARD: Record<string, string> = {
  R: 'ℝ',
  N: 'ℕ',
  Z: 'ℤ',
  Q: 'ℚ',
  C: 'ℂ',
  P: 'ℙ',
  E: '𝔼',
};

const row = (items: MathNode[]): MathNode => (items.length === 1 ? items[0]! : { t: 'row', items });
const sym = (text: string, kind: SymKind): MathNode => ({
  t: 'sym',
  text,
  kind,
});

function kindOf(text: string): SymKind {
  if (RELATIONS.has(text)) return 'rel';
  if (OPERATORS.has(text)) return 'op';
  return 'other';
}

/** A sign with nothing to its left ("−b", "= −2") is unary: no spacing as for subtraction. */
function markUnary(items: MathNode[]): void {
  items.forEach((n, k) => {
    if (n.t !== 'sym' || n.kind !== 'op' || !['−', '+', '±', '∓'].includes(n.text)) return;
    const prev = items[k - 1];
    if (!prev || (prev.t === 'sym' && ['rel', 'op', 'open', 'punct'].includes(prev.kind)) || prev.t === 'space') items[k] = { ...n, kind: 'other' };
  });
}

type Stop = '}' | 'right' | 'cell' | 'end' | ']';

class Parser {
  i = 0;
  depth = 0;
  nodes = 0;
  constructor(readonly s: string) {}

  count(): void {
    if (++this.nodes > MAX_NODES) throw new MathParseError('too many parts');
  }

  enter(): void {
    if (++this.depth > MAX_DEPTH) throw new MathParseError('nested too deeply');
  }

  skipSpace(): void {
    while (this.i < this.s.length && /\s/.test(this.s[this.i]!)) this.i++;
  }

  peekCommand(): string | null {
    const m = this.s.slice(this.i).match(/^\\([a-zA-Z]+|.)/);
    return m ? m[1]! : null;
  }

  /** A sequence of atoms until one of the stops (which is not consumed). */
  parseList(stops: Stop[]): MathNode[] {
    this.enter();
    const items: MathNode[] = [];
    while (this.i < this.s.length) {
      this.skipSpace();
      if (this.i >= this.s.length) break;
      const ch = this.s[this.i]!;
      if (ch === '}' && stops.includes('}')) break;
      if (ch === ']' && stops.includes(']')) break;
      if (ch === '}') {
        this.i++; // stray close brace
        continue;
      }
      if (ch === '&' && stops.includes('cell')) break;
      if (ch === '\\') {
        const cmd = this.peekCommand();
        if (cmd === '\\' && stops.includes('cell')) break;
        if (cmd === 'right' && stops.includes('right')) break;
        if (cmd === 'end' && stops.includes('end')) break;
      }
      if (ch === '^' || ch === '_') {
        this.i++;
        const arg = this.parseArg();
        this.attachScript(items, ch === '^' ? 'sup' : 'sub', arg);
        continue;
      }
      if (ch === "'") {
        // f'(x): primes are superscripts in TeX; show them as the prime sign.
        let primes = '';
        while (this.s[this.i] === "'") {
          primes += '′';
          this.i++;
        }
        items.push(sym(primes, 'other'));
        continue;
      }
      const atom = this.parseAtom();
      if (atom) items.push(atom);
    }
    this.depth--;
    markUnary(items);
    return items;
  }

  attachScript(items: MathNode[], which: 'sup' | 'sub', arg: MathNode): void {
    this.count();
    const last = items[items.length - 1];
    if (last && last.t === 'bigop' && !last[which]) {
      last[which] = arg;
      return;
    }
    if (last && last.t === 'scripts' && !last[which]) {
      last[which] = arg;
      return;
    }
    const base = last ? items.pop()! : sym('', 'other');
    items.push({ t: 'scripts', base, [which]: arg });
  }

  /** One argument: {group}, a single command, or a single character. */
  parseArg(): MathNode {
    this.skipSpace();
    if (this.i >= this.s.length) return row([]);
    if (this.s[this.i] === '{') return this.parseGroup();
    const atom = this.parseAtom();
    return atom ?? sym('', 'other');
  }

  parseGroup(): MathNode {
    this.i++; // {
    const items = this.parseList(['}']);
    if (this.s[this.i] === '}') this.i++;
    return row(items);
  }

  /** Raw text of a {group}, braces balanced. */
  rawGroup(): string {
    this.skipSpace();
    if (this.s[this.i] !== '{') {
      const ch = this.s[this.i] ?? '';
      this.i++;
      return ch;
    }
    let depth = 1;
    const start = ++this.i;
    while (this.i < this.s.length && depth > 0) {
      if (this.s[this.i] === '\\') this.i++;
      else if (this.s[this.i] === '{') depth++;
      else if (this.s[this.i] === '}') depth--;
      this.i++;
    }
    return depth > 0 ? this.s.slice(start) : this.s.slice(start, this.i - 1);
  }

  readDelimiter(table: Record<string, string>): string {
    this.skipSpace();
    const ch = this.s[this.i] ?? '';
    if (ch === '\\') {
      const cmd = this.peekCommand() ?? '';
      const key = `\\${cmd}`;
      this.i += key.length;
      return table[key] ?? LATEX_SYMBOLS[cmd] ?? cmd;
    }
    this.i++;
    return table[ch] ?? ch;
  }

  parseAtom(): MathNode | null {
    this.count();
    const s = this.s;
    const ch = s[this.i]!;
    if (ch === '{') return this.parseGroup();
    if (ch === '\\') return this.parseCommand();
    if (/[0-9.]/.test(ch)) {
      const m = s.slice(this.i).match(/^[0-9]*\.?[0-9]+|^[0-9]+\.?/)!;
      this.i += m[0].length;
      return sym(m[0], 'num');
    }
    this.i++;
    if (/\p{L}/u.test(ch)) return sym(ch, 'ident');
    if (ch === '-') return sym('−', 'op');
    if (ch === '*') return sym('∗', 'op');
    if (ch === ':' && s[this.i] === '=') {
      this.i++;
      return sym(':=', 'rel');
    }
    if (ch === '(' || ch === '[') return sym(ch, 'open');
    if (ch === ')' || ch === ']') return sym(ch, 'close');
    if (ch === ',' || ch === ';') return sym(ch, 'punct');
    if (ch === '~') return { t: 'space', em: 0.25 };
    if (ch === '&') return null; // alignment mark outside a table
    return sym(ch, kindOf(ch));
  }

  parseCommand(): MathNode | null {
    const cmd = this.peekCommand();
    if (!cmd) {
      this.i++;
      return sym('\\', 'other');
    }
    this.i += cmd.length + 1;
    if (cmd in SPACES) return { t: 'space', em: SPACES[cmd]! };
    if (IGNORED.has(cmd)) {
      if (cmd === 'label') this.rawGroup();
      return null;
    }
    if (cmd === '\\') return { t: 'space', em: 1 }; // line break outside a table: a gap
    if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'cfrac') return { t: 'frac', num: this.parseArg(), den: this.parseArg() };
    if (cmd === 'binom' || cmd === 'dbinom' || cmd === 'tbinom') return { t: 'binom', top: this.parseArg(), bottom: this.parseArg() };
    if (cmd === 'xrightarrow' || cmd === 'xleftarrow') {
      // An arrow with a label over it (a rate constant, a catalyst): the label as a superscript on the arrow.
      this.skipSpace();
      if (this.s[this.i] === '[') {
        this.parseList([']']);
        if (this.s[this.i] === ']') this.i++;
      }
      return { t: 'scripts', base: sym(cmd === 'xrightarrow' ? '→' : '←', 'rel'), sup: this.parseArg() };
    }
    if (cmd === 'sqrt') {
      this.skipSpace();
      let index: MathNode | undefined;
      if (this.s[this.i] === '[') {
        this.i++;
        index = row(this.parseList([']']));
        if (this.s[this.i] === ']') this.i++;
      }
      return { t: 'sqrt', body: this.parseArg(), ...(index ? { index } : {}) };
    }
    if (cmd === 'left') {
      const open = this.readDelimiter(OPENS);
      const body = row(this.parseList(['right']));
      let close = '';
      if (this.peekCommand() === 'right') {
        this.i += '\\right'.length;
        close = this.readDelimiter(CLOSES);
      }
      return { t: 'fenced', open, close, body };
    }
    if (cmd === 'right') {
      this.readDelimiter(CLOSES); // unmatched: drop it quietly
      return null;
    }
    if (cmd === 'begin') return this.parseEnvironment(this.rawGroup().trim());
    if (cmd === 'end') {
      this.rawGroup();
      return null;
    }
    if (TEXT_CMDS.has(cmd))
      return sym(
        this.rawGroup()
          .replace(/\\([%$#&_{} ])/g, '$1')
          .replace(/\s+/g, ' '),
        'text',
      );
    if (UPRIGHT_CMDS.has(cmd)) {
      const text = this.rawGroup().replace(/\\,/g, ' ');
      return sym(text, cmd === 'operatorname' ? 'fn' : 'text');
    }
    if (cmd === 'mathbb') {
      const raw = this.rawGroup().trim();
      return sym([...raw].map((c) => BLACKBOARD[c] ?? c).join(''), 'ident');
    }
    if (cmd === 'mathbf' || cmd === 'boldsymbol' || cmd === 'bm') return this.bold(this.parseArg());
    if (STYLE_CMDS.has(cmd)) return this.parseArg();
    if (cmd === 'color') {
      this.rawGroup();
      return null;
    }
    if (cmd === 'textcolor') {
      this.rawGroup();
      return this.parseArg();
    }
    if (cmd in ACCENTS) return { t: 'accent', mark: ACCENTS[cmd]!, body: this.parseArg() };
    if (cmd === 'pmod') return row([{ t: 'space', em: 0.5 }, sym('(', 'open'), sym('mod', 'fn'), { t: 'space', em: 0.25 }, this.parseArg(), sym(')', 'close')]);
    if (cmd in BIG_OPS) return { t: 'bigop', ...BIG_OPS[cmd]! };
    if (FUNCTIONS.has(cmd)) return sym(cmd === 'bmod' ? 'mod' : cmd, 'fn');
    if (cmd === '{' || cmd === 'lbrace') return sym('{', 'open');
    if (cmd === '}' || cmd === 'rbrace') return sym('}', 'close');
    if (cmd === 'langle' || cmd === 'lfloor' || cmd === 'lceil') return sym(LATEX_SYMBOLS[cmd]!, 'open');
    if (cmd === 'rangle' || cmd === 'rfloor' || cmd === 'rceil') return sym(LATEX_SYMBOLS[cmd]!, 'close');
    const symbol = LATEX_SYMBOLS[cmd];
    if (symbol !== undefined) {
      if (/^[α-ωΑ-Ω]$/u.test(symbol) || symbol === 'ℓ' || symbol === 'ℏ' || symbol === '∂' || symbol === '∇' || symbol === '∞') return sym(symbol, 'ident');
      if (/^[%$#&_]$/.test(symbol)) return sym(symbol, 'other');
      return sym(symbol, kindOf(symbol));
    }
    return sym(`\\${cmd}`, 'fn'); // unknown: keep it visible, with a gap after it
  }

  bold(n: MathNode): MathNode {
    if (n.t === 'sym') return { ...n, bold: true };
    if (n.t === 'row') return { t: 'row', items: n.items.map((x) => this.bold(x)) };
    return n;
  }

  parseEnvironment(env: string): MathNode {
    if (env === 'array') this.rawGroup(); // column spec
    const rows: MathNode[][] = [];
    let cells: MathNode[] = [];
    for (;;) {
      cells.push(row(this.parseList(['cell', 'end'])));
      if (this.i >= this.s.length) break;
      if (this.s[this.i] === '&') {
        this.i++;
        continue;
      }
      const cmd = this.peekCommand();
      if (cmd === '\\') {
        this.i += 2;
        rows.push(cells);
        cells = [];
        continue;
      }
      if (cmd === 'end') {
        this.i += '\\end'.length;
        this.rawGroup();
        break;
      }
      break;
    }
    rows.push(cells);
    // Drop a trailing empty row left by a final "\\".
    const isEmpty = (r: MathNode[]) => r.every((c) => c.t === 'row' && c.items.length === 0);
    while (rows.length > 1 && isEmpty(rows[rows.length - 1]!)) rows.pop();
    const cols = Math.max(1, ...rows.map((r) => r.length));
    if (env === 'cases' || env === 'dcases')
      return {
        t: 'grid',
        kind: 'cases',
        open: '{',
        close: '',
        rows,
        align: Array.from({ length: cols }, () => 'left'),
      };
    if (env === 'rcases')
      return {
        t: 'grid',
        kind: 'cases',
        open: '',
        close: '}',
        rows,
        align: Array.from({ length: cols }, () => 'left'),
      };
    if (LINE_ENVS.has(env)) {
      const aligned = !env.startsWith('gather') && !env.startsWith('equation') && env !== 'multline';
      return {
        t: 'grid',
        kind: 'lines',
        open: '',
        close: '',
        rows,
        align: Array.from({ length: cols }, (_, k) => (aligned ? (k % 2 === 0 ? 'right' : 'left') : 'center')),
      };
    }
    const [open, close] = MATRIX_ENVS[env] ?? ['[', ']'];
    return {
      t: 'grid',
      kind: 'matrix',
      open,
      close,
      rows,
      align: Array.from({ length: cols }, () => 'center'),
    };
  }
}

/**
 * Parse LaTeX into a layout tree. Throws MathParseError when the input is too long or too
 * deeply nested; callers then show latexToText instead.
 */
export function parseMath(tex: string): MathNode {
  if (tex.length > MAX_MATH_LENGTH) throw new MathParseError('formula too long');
  const p = new Parser(tex);
  const items = p.parseList([]);
  return row(items);
}

/** True when the formula needs more than one line of height (fraction, root over a sum, matrix…). */
export function isTallMath(n: MathNode): boolean {
  switch (n.t) {
    case 'row':
      return n.items.some(isTallMath);
    case 'frac':
    case 'binom':
    case 'grid':
      return true;
    case 'bigop':
      return n.limits && !!(n.sub || n.sup) && n.op.length === 1;
    case 'sqrt':
      return !!n.index || isTallMath(n.body);
    case 'scripts':
      return isTallMath(n.base) || (!!n.sup && isTallMath(n.sup)) || (!!n.sub && isTallMath(n.sub));
    case 'fenced':
    case 'accent':
      return isTallMath(n.body);
    default:
      return false;
  }
}

/** Approximate height in lines, used to give matrix rows a shared height. */
export function mathHeight(n: MathNode): number {
  switch (n.t) {
    case 'row':
      return Math.max(1, ...n.items.map(mathHeight));
    case 'sym':
    case 'space':
      return 1;
    case 'frac':
      return 0.85 * (mathHeight(n.num) + mathHeight(n.den)) + 0.2;
    case 'binom':
      return 0.85 * (mathHeight(n.top) + mathHeight(n.bottom));
    case 'sqrt':
      return mathHeight(n.body) + 0.15;
    case 'scripts':
      return mathHeight(n.base) + (n.sup ? 0.35 : 0) + (n.sub ? 0.35 : 0);
    case 'bigop':
      return n.limits ? 1.3 + (n.sup ? 0.75 : 0) + (n.sub ? 0.75 : 0) : 1.4;
    case 'fenced':
    case 'accent':
      return mathHeight(n.body) + (n.t === 'accent' ? 0.3 : 0.1);
    case 'grid':
      return n.rows.reduce((h, r) => h + Math.max(1, ...r.map(mathHeight)), 0) + 0.2;
  }
}

// ── Spoken form for screen readers ────────────────────────────────────────────

const SPOKEN: Record<string, string> = {
  '=': 'equals',
  '≠': 'is not equal to',
  '<': 'is less than',
  '>': 'is greater than',
  '≤': 'is less than or equal to',
  '≥': 'is greater than or equal to',
  '≈': 'is approximately',
  '≡': 'is equivalent to',
  '∼': 'is similar to',
  '∝': 'is proportional to',
  '→': 'tends to',
  '⟶': 'tends to',
  '←': 'from',
  '⇒': 'implies',
  '⇐': 'is implied by',
  '⇔': 'if and only if',
  '↔': 'if and only if',
  '↦': 'maps to',
  '∈': 'in',
  '∉': 'not in',
  '⊂': 'subset of',
  '⊆': 'subset of or equal to',
  '⊃': 'superset of',
  '∥': 'parallel to',
  '⊥': 'perpendicular to',
  '+': 'plus',
  '−': 'minus',
  '×': 'times',
  '·': 'times',
  '∗': 'times',
  '÷': 'divided by',
  '/': 'over',
  '±': 'plus or minus',
  '∓': 'minus or plus',
  '∪': 'union',
  '∩': 'intersection',
  '∧': 'and',
  '∨': 'or',
  '¬': 'not',
  '⊕': 'x-or',
  '⊗': 'tensor',
  '∘': 'composed with',
  '∖': 'minus',
  ':=': 'is defined as',
  '∞': 'infinity',
  '∂': 'partial',
  '∇': 'nabla',
  '∀': 'for all',
  '∃': 'there exists',
  '∅': 'the empty set',
  '′': 'prime',
  '′′': 'double prime',
  '…': 'dot dot dot',
  '⋯': 'dot dot dot',
  '!': 'factorial',
  '%': 'percent',
  '°': 'degrees',
  '∴': 'therefore',
  '∵': 'because',
  ℝ: 'the real numbers',
  ℕ: 'the natural numbers',
  ℤ: 'the integers',
  ℚ: 'the rationals',
  ℂ: 'the complex numbers',
  α: 'alpha',
  β: 'beta',
  γ: 'gamma',
  δ: 'delta',
  ε: 'epsilon',
  ζ: 'zeta',
  η: 'eta',
  θ: 'theta',
  ι: 'iota',
  κ: 'kappa',
  λ: 'lambda',
  μ: 'mu',
  ν: 'nu',
  ξ: 'xi',
  π: 'pi',
  ρ: 'rho',
  σ: 'sigma',
  τ: 'tau',
  φ: 'phi',
  χ: 'chi',
  ψ: 'psi',
  ω: 'omega',
  Γ: 'capital gamma',
  Δ: 'capital delta',
  Θ: 'capital theta',
  Λ: 'capital lambda',
  Π: 'capital pi',
  Σ: 'capital sigma',
  Φ: 'capital phi',
  Ψ: 'capital psi',
  Ω: 'capital omega',
  '(': 'open bracket',
  ')': 'close bracket',
  '[': 'open square bracket',
  ']': 'close square bracket',
  '{': 'open brace',
  '}': 'close brace',
  '|': 'bar',
  '‖': 'norm',
  '⌊': 'floor of',
  '⌋': 'end floor',
  '⌈': 'ceiling of',
  '⌉': 'end ceiling',
  '⟨': 'open angle',
  '⟩': 'close angle',
  ',': ',',
};
const OP_NAMES: Record<string, string> = {
  Σ: 'the sum',
  Π: 'the product',
  '∫': 'the integral',
  '∬': 'the double integral',
  '∭': 'the triple integral',
  '∮': 'the contour integral',
  '⋃': 'the union',
  '⋂': 'the intersection',
  '∐': 'the coproduct',
  '⨁': 'the direct sum',
};
const POWER_WORDS: Record<string, string> = { '2': 'squared', '3': 'cubed' };
const ACCENT_WORDS: Record<AccentMark, string> = {
  vec: 'vector',
  hat: 'hat',
  bar: 'bar',
  tilde: 'tilde',
  dot: 'dot',
  ddot: 'double dot',
  underline: 'underlined',
};

const isSimple = (n: MathNode): boolean => n.t === 'sym' || (n.t === 'row' && n.items.length <= 1) || (n.t === 'scripts' && n.base.t === 'sym' && !n.sub);

function speakSym(text: string, kind: SymKind): string {
  if (kind === 'text' || kind === 'fn' || kind === 'num') return text;
  if (SPOKEN[text] !== undefined) return SPOKEN[text]!;
  return [...text].map((c) => SPOKEN[c] ?? c).join(' ');
}

function speak(n: MathNode): string {
  switch (n.t) {
    case 'row':
      return n.items.map(speak).filter(Boolean).join(' ');
    case 'sym':
      return speakSym(n.text, n.kind);
    case 'space':
      return '';
    case 'frac': {
      const num = speak(n.num);
      const den = speak(n.den);
      return isSimple(n.num) && isSimple(n.den) ? `${num} over ${den}` : `the fraction ${num}, over ${den}, end fraction`;
    }
    case 'binom':
      return `${speak(n.top)} choose ${speak(n.bottom)}`;
    case 'sqrt': {
      const body = speak(n.body);
      const root = n.index ? (speak(n.index) === '3' ? 'the cube root of' : `the root of order ${speak(n.index)} of`) : 'the square root of';
      return isSimple(n.body) ? `${root} ${body}` : `${root} ${body}, end root`;
    }
    case 'scripts': {
      let out = speak(n.base);
      if (n.sub) out += ` sub ${speak(n.sub)}`;
      if (n.sup) {
        const sup = speak(n.sup);
        if (n.sup.t === 'sym' && n.sup.kind === 'other' && /^′+$/.test(n.sup.text)) out += ` ${sup}`;
        else if (n.sup.t === 'sym' && POWER_WORDS[n.sup.text]) out += ` ${POWER_WORDS[n.sup.text]}`;
        else if (n.sup.t === 'sym' && n.sup.text === 'T') out += ' transpose';
        else out += isSimple(n.sup) ? ` to the power ${sup}` : ` to the power ${sup}, end power`;
      }
      return out;
    }
    case 'bigop': {
      const name = OP_NAMES[n.op] ?? n.op;
      if (n.op === 'lim' && n.sub) return `the limit as ${speak(n.sub)}, of`;
      const from = n.sub ? ` from ${speak(n.sub)}` : '';
      const to = n.sup ? ` to ${speak(n.sup)}` : '';
      return `${name}${from}${to}${from || to ? ', of' : ''}`;
    }
    case 'fenced': {
      if (n.open === '|' && n.close === '|') return `the absolute value of ${speak(n.body)}, end absolute value`;
      const open = n.open ? speakSym(n.open, 'open') : '';
      const close = n.close ? speakSym(n.close, 'close') : '';
      return [open, speak(n.body), close].filter(Boolean).join(' ');
    }
    case 'accent':
      return `${speak(n.body)} ${ACCENT_WORDS[n.mark]}`;
    case 'grid': {
      if (n.kind === 'cases') return `cases: ${n.rows.map((r) => r.map(speak).filter(Boolean).join(', ')).join('; ')}; end cases`;
      if (n.kind === 'lines') return n.rows.map((r) => r.map(speak).filter(Boolean).join(' ')).join('. ');
      const cols = Math.max(...n.rows.map((r) => r.length));
      const what = n.open === '|' ? 'determinant' : 'matrix';
      return `${n.rows.length} by ${cols} ${what}: ${n.rows.map((r, k) => `row ${k + 1}: ${r.map(speak).join(', ')}`).join('; ')}; end ${what}`;
    }
  }
}

/** Plain-language reading of a formula for screen readers, e.g. "x equals the fraction …". */
export function mathToSpeech(n: MathNode): string {
  return speak(n)
    .replace(/\s+,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Speech for raw LaTeX, falling back to readable text when it cannot be laid out. */
export function latexToSpeech(tex: string): string {
  try {
    return mathToSpeech(parseMath(tex));
  } catch {
    return tex;
  }
}
