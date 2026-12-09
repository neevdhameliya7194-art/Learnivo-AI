/**
 * Regular expressions as in a theory of computation course: Thompson's construction of an
 * ε-NFA, its moves, which test strings are accepted and the shortest strings of the language.
 * Union is written + or |, star is *, and ε is the empty string. Deterministic, no AI.
 */

export const REGEX_LIMITS = { length: 40, states: 80, tests: 8, testLength: 30 } as const;

type Node = { kind: 'sym'; ch: string } | { kind: 'eps' } | { kind: 'cat'; a: Node; b: Node } | { kind: 'alt'; a: Node; b: Node } | { kind: 'star'; a: Node };

export interface RegexNfa {
  states: number;
  start: number;
  accept: number;
  /** [from, symbol or ε, to] */
  moves: [number, string, number][];
}

export interface RegexResult {
  regex: string;
  alphabet: string[];
  nfa: RegexNfa;
  /** One line per construction step, innermost first. */
  steps: string[];
  /** "q0 a → q1" lines, grouped by state. */
  table: string[];
  tests: { text: string; accepted: boolean }[];
  /** Up to 8 accepted strings, shortest first; ε is the empty string. */
  shortest: string[];
  answer: string;
}

const SYMBOL = /^[A-Za-z0-9]$/;

class Parser {
  i = 0;
  constructor(readonly s: string) {}
  peek() {
    return this.s[this.i];
  }
  union(): Node {
    let left = this.concat();
    while (this.peek() === '+' || this.peek() === '|') {
      const op = this.s[this.i++]!;
      const c = this.peek();
      if (c === undefined || c === ')' || c === '+' || c === '|') throw new Error(`Nothing after "${op}": write the second alternative, or ε for the empty string.`);
      left = { kind: 'alt', a: left, b: this.concat() };
    }
    return left;
  }
  concat(): Node {
    let left = this.star();
    for (;;) {
      const c = this.peek();
      if (c === undefined || c === ')' || c === '+' || c === '|') return left;
      left = { kind: 'cat', a: left, b: this.star() };
    }
  }
  star(): Node {
    let node = this.atom();
    while (this.peek() === '*') {
      this.i++;
      node = { kind: 'star', a: node };
    }
    return node;
  }
  atom(): Node {
    const c = this.peek();
    if (c === undefined) throw new Error('The expression ends too early.');
    if (c === '(') {
      this.i++;
      if (this.peek() === ')') throw new Error('Empty brackets (): write ε for the empty string.');
      const inner = this.union();
      if (this.peek() !== ')') throw new Error('A bracket "(" is never closed.');
      this.i++;
      return inner;
    }
    if (c === ')') throw new Error('A bracket ")" has no matching "(".');
    if (c === '*') throw new Error('A star * has nothing before it to repeat.');
    if (c === '+' || c === '|') throw new Error(`Nothing before "${c}": write the first alternative, or ε for the empty string.`);
    this.i++;
    if (c === 'ε') return { kind: 'eps' };
    if (SYMBOL.test(c)) return { kind: 'sym', ch: c };
    throw new Error(`"${c}" is not allowed. Use letters and digits as symbols, + or | for or, * for repetition, brackets and ε.`);
  }
}

function show(node: Node): string {
  if (node.kind === 'sym') return node.ch;
  if (node.kind === 'eps') return 'ε';
  if (node.kind === 'star') return node.a.kind === 'sym' || node.a.kind === 'eps' ? `${show(node.a)}*` : `(${show(node.a)})*`;
  if (node.kind === 'alt') return `${show(node.a)} + ${show(node.b)}`;
  const wrap = (n: Node) => (n.kind === 'alt' ? `(${show(n)})` : show(n));
  return `${wrap(node.a)}${wrap(node.b)}`;
}

export function parseRegex(text: string): { tree?: unknown; regex?: string; error?: string } {
  const s = text.replace(/\s+/g, '').replace(/[ϵ]/g, 'ε');
  if (!s) return { error: 'Type a regular expression, such as (a+b)*abb.' };
  if (s.length > REGEX_LIMITS.length) return { error: `Use ${REGEX_LIMITS.length} characters or fewer.` };
  try {
    const p = new Parser(s);
    const tree = p.union();
    if (p.i < s.length) throw new Error(p.peek() === ')' ? 'A bracket ")" has no matching "(".' : `Unexpected "${p.peek()}".`);
    return { tree, regex: s };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export function parseTests(text: string): { tests?: string[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length > REGEX_LIMITS.tests) return { error: `Test ${REGEX_LIMITS.tests} strings or fewer at a time.` };
  const tests: string[] = [];
  for (const p of parts) {
    const t = p === 'ε' || p === 'ϵ' ? '' : p;
    if (t.length > REGEX_LIMITS.testLength) return { error: `Test strings can be up to ${REGEX_LIMITS.testLength} symbols long.` };
    if (!/^[A-Za-z0-9]*$/.test(t)) return { error: `Test string "${p}" has a character that is not a letter or digit. Write ε for the empty string.` };
    tests.push(t);
  }
  return { tests };
}

function closure(nfa: RegexNfa, from: Set<number>): Set<number> {
  const out = new Set(from);
  const stack = [...from];
  while (stack.length) {
    const s = stack.pop()!;
    for (const [a, sym, b] of nfa.moves) if (a === s && sym === 'ε' && !out.has(b)) (out.add(b), stack.push(b));
  }
  return out;
}

function stepSet(nfa: RegexNfa, set: Set<number>, ch: string): Set<number> {
  const next = new Set<number>();
  for (const [a, sym, b] of nfa.moves) if (sym === ch && set.has(a)) next.add(b);
  return closure(nfa, next);
}

export function nfaAccepts(nfa: RegexNfa, text: string): boolean {
  let set = closure(nfa, new Set([nfa.start]));
  for (const ch of text) {
    set = stepSet(nfa, set, ch);
    if (!set.size) return false;
  }
  return set.has(nfa.accept);
}

export function solveRegex(tree: unknown, regex: string, tests: readonly string[]): { result?: RegexResult; error?: string } {
  const moves: [number, string, number][] = [];
  const steps: string[] = [];
  let count = 0;
  const fresh = () => count++;
  const build = (node: Node): [number, number] => {
    if (node.kind === 'sym' || node.kind === 'eps') {
      const [s, f] = [fresh(), fresh()];
      const label = node.kind === 'sym' ? node.ch : 'ε';
      moves.push([s, label, f]);
      steps.push(`${label}: two states joined by one move on ${label}.`);
      return [s, f];
    }
    if (node.kind === 'cat') {
      const [as, af] = build(node.a);
      const [bs, bf] = build(node.b);
      moves.push([af, 'ε', bs]);
      steps.push(`${show(node)}: join the two machines with an ε-move from the end of the first to the start of the second.`);
      return [as, bf];
    }
    if (node.kind === 'alt') {
      const [as, af] = build(node.a);
      const [bs, bf] = build(node.b);
      const [s, f] = [fresh(), fresh()];
      moves.push([s, 'ε', as], [s, 'ε', bs], [af, 'ε', f], [bf, 'ε', f]);
      steps.push(`${show(node)}: a new start state with ε-moves into both machines, and ε-moves from both ends to a new final state.`);
      return [s, f];
    }
    const [as, af] = build(node.a);
    const [s, f] = [fresh(), fresh()];
    moves.push([s, 'ε', as], [af, 'ε', f], [af, 'ε', as], [s, 'ε', f]);
    steps.push(`${show(node)}: a new start and final state, an ε-move back to repeat and an ε-move that skips the machine.`);
    return [s, f];
  };
  const [rawStart, rawAccept] = build(tree as Node);
  if (count > REGEX_LIMITS.states) return { error: `This expression needs ${count} states. Use a shorter one (up to ${REGEX_LIMITS.states} states).` };

  // Renumber from the start state, breadth first, so q0 is the start and the moves read in order.
  const order = new Map<number, number>([[rawStart, 0]]);
  const queue = [rawStart];
  while (queue.length) {
    const s = queue.shift()!;
    for (const [a, , b] of moves) if (a === s && !order.has(b)) (order.set(b, order.size), queue.push(b));
  }
  const renamed = moves.map(([a, sym, b]) => [order.get(a)!, sym, order.get(b)!] as [number, string, number]);
  const nfa: RegexNfa = { states: count, start: 0, accept: order.get(rawAccept)!, moves: renamed };
  const alphabet = [...new Set(renamed.map((m) => m[1]).filter((s) => s !== 'ε'))].sort();

  const table: string[] = [];
  for (let s = 0; s < count; s++) {
    for (const sym of [...alphabet, 'ε']) {
      const to = renamed.filter((m) => m[0] === s && m[1] === sym).map((m) => m[2]).sort((x, y) => x - y);
      if (to.length) table.push(`q${s} ${sym} → ${to.map((t) => `q${t}`).join(', ')}`);
    }
  }

  // Shortest strings of the language, in order of length and then alphabet.
  const shortest: string[] = [];
  let level: { text: string; set: Set<number> }[] = [{ text: '', set: closure(nfa, new Set([0])) }];
  for (let len = 0; len <= 8 && shortest.length < 8 && level.length; len++) {
    for (const item of level) if (item.set.has(nfa.accept) && shortest.length < 8) shortest.push(item.text || 'ε');
    const next: typeof level = [];
    for (const item of level) {
      for (const ch of alphabet) {
        const set = stepSet(nfa, item.set, ch);
        if (set.size && next.length < 4000) next.push({ text: item.text + ch, set });
      }
    }
    level = next;
  }

  const checked = tests.map((text) => ({ text: text || 'ε', accepted: nfaAccepts(nfa, text) }));
  const good = checked.filter((t) => t.accepted).length;
  const answer = `ε-NFA with ${count} states and ${renamed.length} moves${checked.length ? `; ${good} of ${checked.length} test string${checked.length === 1 ? '' : 's'} accepted` : ''}`;
  return { result: { regex: show(tree as Node), alphabet, nfa, steps, table, tests: checked, shortest, answer } };
}
