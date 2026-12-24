/**
 * Right-linear (regular) grammar to a finite automaton.
 *   A → aB   a move from A to B on a
 *   A → a    a move from A to one new accepting state qf on a
 *   A → ε    A is an accepting state
 *   A → B    an ε-move from A to B
 * The start symbol is the head of the first production. A string is then tested on the NFA
 * and, when it is accepted, the matching derivation is given.
 * Deterministic, no AI.
 */

export const REGGRAM_LIMITS = { maxNonTerminals: 6, maxProductions: 24, maxString: 12, countUpTo: 6 } as const;

export const REGGRAM_FINAL = 'qf';

export interface ReggramProduction {
  head: string;
  /** Terminal, or '' when the body has none. */
  terminal: string;
  /** Non-terminal at the end of the body, or '' when there is none. */
  next: string;
}

export interface ReggramInput {
  productions: ReggramProduction[];
  text: string;
}

export interface ReggramMove {
  from: string;
  /** A terminal, or 'ε'. */
  symbol: string;
  to: string;
}

export interface ReggramResult {
  input: ReggramInput;
  start: string;
  /** Non-terminals in order, then qf when some body is a lone terminal. */
  states: string[];
  accepting: string[];
  alphabet: string[];
  moves: ReggramMove[];
  /** No ε-moves and never two moves from one state on the same symbol. */
  deterministic: boolean;
  /** States the NFA can be in before any symbol and after each symbol read. */
  trace: string[][];
  accepted: boolean;
  /** Sentential forms from the start symbol to the string, when accepted. */
  derivation?: string[];
  /** Number of strings of length 0, 1, 2 … in the language. */
  counts: number[];
  steps: string[];
  answer: string;
}

export const reggramBody = (p: ReggramProduction): string => `${p.terminal}${p.next}` || 'ε';

const EPSILON = new Set(['ε', 'eps', 'epsilon', 'λ', 'lambda']);
const setText = (s: string[]) => (s.length ? `{${s.join(', ')}}` : '∅');

export function parseReggram(grammarText: string, stringText: string): { values?: ReggramInput; error?: string } {
  const L = REGGRAM_LIMITS;
  const lines = grammarText
    .split(/[\n;]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type at least one production, such as S -> aA | b.' };
  const productions: ReggramProduction[] = [];
  const heads: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i]!.split(/->|→/);
    if (parts.length !== 2) return { error: `Line ${i + 1}: write a non-terminal, an arrow and its bodies, such as S -> aA | b.` };
    const head = parts[0]!.trim();
    if (!/^[A-Z]$/.test(head)) return { error: `Line ${i + 1}: the left side must be one capital letter, such as S.` };
    if (!heads.includes(head)) heads.push(head);
    for (const raw of parts[1]!.split('|')) {
      const body = raw.replace(/\s+/g, '');
      if (!body) return { error: `Line ${i + 1}: one body is empty. Write ε for the empty string.` };
      const eps = EPSILON.has(body);
      if (!eps && !/^[a-z0-9]?[A-Z]?$/.test(body)) return { error: `“${body}” is not right-linear. Use at most one small letter or digit, then at most one capital letter, such as aB, a, B or ε.` };
      const terminal = eps ? '' : (body.match(/^[a-z0-9]/)?.[0] ?? '');
      const next = eps ? '' : (body.match(/[A-Z]$/)?.[0] ?? '');
      if (!productions.some((p) => p.head === head && p.terminal === terminal && p.next === next)) productions.push({ head, terminal, next });
    }
  }
  if (heads.length > L.maxNonTerminals) return { error: `Use at most ${L.maxNonTerminals} non-terminals.` };
  if (productions.length > L.maxProductions) return { error: `Use at most ${L.maxProductions} productions.` };
  const missing = productions.find((p) => p.next && !heads.includes(p.next));
  if (missing) return { error: `${missing.next} is used on the right but has no productions of its own.` };
  const text = stringText.trim();
  if (!/^[a-z0-9]*$/.test(text) || text.length > L.maxString) return { error: `Type the string to test with small letters and digits only (up to ${L.maxString}), or leave it empty for the empty string.` };
  return { values: { productions, text } };
}

export function solveReggram(input: ReggramInput): ReggramResult {
  const { productions, text } = input;
  const nonTerminals: string[] = [];
  for (const p of productions) if (!nonTerminals.includes(p.head)) nonTerminals.push(p.head);
  const start = nonTerminals[0]!;
  const needsFinal = productions.some((p) => p.terminal && !p.next);
  const states = needsFinal ? [...nonTerminals, REGGRAM_FINAL] : [...nonTerminals];
  const accepting = states.filter((s) => s === REGGRAM_FINAL || productions.some((p) => p.head === s && !p.terminal && !p.next));
  const alphabet = [...new Set(productions.map((p) => p.terminal).filter(Boolean))].sort();
  const moves: ReggramMove[] = productions.filter((p) => p.terminal || p.next).map((p) => ({ from: p.head, symbol: p.terminal || 'ε', to: p.next || REGGRAM_FINAL }));
  const deterministic = !moves.some((m, i) => m.symbol === 'ε' || moves.some((o, j) => j !== i && o.from === m.from && o.symbol === m.symbol));

  const order = (set: Set<string>) => states.filter((s) => set.has(s));
  const closure = (from: string[]) => {
    const seen = new Set(from);
    const todo = [...from];
    while (todo.length) {
      const s = todo.pop()!;
      for (const m of moves) if (m.from === s && m.symbol === 'ε' && !seen.has(m.to)) (seen.add(m.to), todo.push(m.to));
    }
    return order(seen);
  };
  const stepOn = (from: string[], symbol: string) => closure(order(new Set(moves.filter((m) => m.symbol === symbol && from.includes(m.from)).map((m) => m.to))));

  const trace: string[][] = [closure([start])];
  for (const ch of text) trace.push(stepOn(trace[trace.length - 1]!, ch));
  const last = trace[trace.length - 1]!;
  const accepted = last.some((s) => accepting.includes(s));

  // Shortest derivation: breadth-first over (symbols read, non-terminal), remembering the sentential forms.
  let derivation: string[] | undefined;
  if (accepted) {
    const seen = new Set([`0 ${start}`]);
    const queue: { read: number; at: string; forms: string[] }[] = [{ read: 0, at: start, forms: [start] }];
    for (let q = 0; q < queue.length && !derivation; q++) {
      const { read, at, forms } = queue[q]!;
      const prefix = text.slice(0, read);
      for (const p of productions) {
        if (p.head !== at) continue;
        if (p.terminal && p.terminal !== text[read]) continue;
        const now = read + (p.terminal ? 1 : 0);
        if (!p.next) {
          if (now === text.length) {
            derivation = [...forms, text || 'ε'];
            break;
          }
          continue;
        }
        const key = `${now} ${p.next}`;
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({ read: now, at: p.next, forms: [...forms, `${prefix}${p.terminal}${p.next}`] });
      }
    }
  }

  // Strings of each length, counted on the subset automaton so that no string is counted twice.
  const counts: number[] = [];
  let level = new Map<string, { set: string[]; ways: number }>([[trace[0]!.join(' '), { set: trace[0]!, ways: 1 }]]);
  for (let len = 0; len <= REGGRAM_LIMITS.countUpTo; len++) {
    let total = 0;
    const nextLevel = new Map<string, { set: string[]; ways: number }>();
    for (const { set, ways } of level.values()) {
      if (set.some((s) => accepting.includes(s))) total += ways;
      for (const a of alphabet) {
        const to = stepOn(set, a);
        if (!to.length) continue;
        const key = to.join(' ');
        const old = nextLevel.get(key);
        nextLevel.set(key, { set: to, ways: (old?.ways ?? 0) + ways });
      }
    }
    counts.push(total);
    level = nextLevel;
  }

  const steps = [`Start in ${setText(trace[0]!)}${trace[0]!.length > 1 ? ' (the start symbol and what its ε-moves reach)' : ''}`];
  for (let i = 0; i < text.length; i++) steps.push(`Read ${text[i]}: ${setText(trace[i]!)} → ${setText(trace[i + 1]!)}`);
  steps.push(accepted ? `${setText(last)} holds the accepting state ${last.find((s) => accepting.includes(s))}, so the string is accepted` : last.length ? `${setText(last)} holds no accepting state, so the string is rejected` : 'No state is left, so the string is rejected');

  const shown = text ? `The string “${text}”` : 'The empty string ε';
  const stuck = trace.findIndex((t) => !t.length);
  const verdict = accepted
    ? `is accepted: ${derivation!.join(' ⇒ ')}.`
    : stuck > 0
      ? `is rejected: no move is possible on ${text[stuck - 1]} after reading ${stuck > 1 ? `“${text.slice(0, stuck - 1)}”` : 'nothing'}.`
      : `is rejected: at the end the NFA is in ${setText(last)}, and ${last.length > 1 ? 'none of these is' : 'that is not'} accepting.`;
  const answer = `The grammar becomes an NFA with ${states.length} ${states.length === 1 ? 'state' : 'states'} and ${moves.length} ${moves.length === 1 ? 'move' : 'moves'}${deterministic ? ', and it is already deterministic' : ''}. ${shown} ${verdict}`;
  return { input, start, states, accepting, alphabet, moves, deterministic, trace, accepted, derivation, counts, steps, answer };
}
