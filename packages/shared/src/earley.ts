/**
 * Earley parsing: a chart of dotted productions, one set for every place in the input, filled by
 * predict, scan and complete. Works for every context-free grammar. Deterministic, no AI.
 */
import { inputSymbols, parseGrammar, type Grammar } from './grammar';

export interface EarleyInput {
  grammar: Grammar;
  symbols: string[];
}

export interface EarleyItem {
  production: number;
  /** Symbols of the right side already found. */
  dot: number;
  /** The set in which this item began. */
  from: number;
  how: 'start' | 'predict' | 'scan' | 'complete' | 'empty';
}

export interface EarleyFrame {
  set: number;
  note: string;
}

export interface EarleyResult {
  input: EarleyInput;
  sets: EarleyItem[][];
  accepted: boolean;
  /** Where the parse got stuck: the number of symbols read. */
  stuck?: number;
  /** Terminals that could come next at the last set that was filled. */
  expected: string[];
  frames: EarleyFrame[];
  lines: string[];
  answer: string;
}

export const EARLEY_LIMITS = { productions: 12, symbols: 10 } as const;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const either = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs.at(-1)}`);

/** An item with its dot, such as E → E + · T. */
export function earleyItemText(g: Grammar, item: EarleyItem): string {
  const p = g.productions[item.production]!;
  return `${p.lhs} → ${[...p.rhs.slice(0, item.dot), '·', ...p.rhs.slice(item.dot)].join(' ')}`;
}

export function parseEarley(f: { grammar: string; text: string }): { values?: EarleyInput; error?: string } {
  const g = parseGrammar(f.grammar);
  if (!g.grammar) return { error: g.error };
  if (g.grammar.productions.length > EARLEY_LIMITS.productions) return { error: `Use at most ${EARLEY_LIMITS.productions} productions here.` };
  const s = inputSymbols(g.grammar, f.text);
  if (!s.symbols) return { error: s.error };
  if (s.symbols.length > EARLEY_LIMITS.symbols) return { error: `Use at most ${EARLEY_LIMITS.symbols} input symbols here.` };
  return { values: { grammar: g.grammar, symbols: s.symbols } };
}

export function solveEarley(input: EarleyInput): EarleyResult {
  const { grammar: g, symbols } = input;
  const nullable = new Set<string>();
  for (let size = -1; size !== nullable.size; ) {
    size = nullable.size;
    for (const p of g.productions) if (p.rhs.every((s) => nullable.has(s))) nullable.add(p.lhs);
  }
  const sets: EarleyItem[][] = [];
  const add = (set: EarleyItem[], item: EarleyItem) => {
    if (!set.some((x) => x.production === item.production && x.dot === item.dot && x.from === item.from)) set.push(item);
  };
  const next = (x: EarleyItem) => g.productions[x.production]!.rhs[x.dot];
  let current: EarleyItem[] = [];
  g.productions.forEach((p, production) => p.lhs === g.start && add(current, { production, dot: 0, from: 0, how: 'start' }));
  for (let i = 0; i <= symbols.length && current.length; i++) {
    sets.push(current);
    const scanned: EarleyItem[] = [];
    // The set grows while it is worked through.
    for (const x of current) {
      const want = next(x);
      if (want === undefined) {
        const lhs = g.productions[x.production]!.lhs;
        for (const y of [...sets[x.from]!]) if (next(y) === lhs) add(current, { ...y, dot: y.dot + 1, how: 'complete' });
      } else if (g.nonterminals.includes(want)) {
        g.productions.forEach((p, production) => p.lhs === want && add(current, { production, dot: 0, from: i, how: 'predict' }));
        // A nonterminal that can be empty may be passed over at once.
        if (nullable.has(want)) add(current, { ...x, dot: x.dot + 1, how: 'empty' });
      } else if (want === symbols[i]) add(scanned, { ...x, dot: x.dot + 1, how: 'scan' });
    }
    current = scanned;
  }
  const last = sets.at(-1)!;
  const read = sets.length - 1;
  const whole = (x: EarleyItem) => x.from === 0 && next(x) === undefined && g.productions[x.production]!.lhs === g.start;
  const accepted = read === symbols.length && last.some(whole);
  const expected = [...new Set(last.map(next).filter((s): s is string => s !== undefined && !g.nonterminals.includes(s)))];
  const text = symbols.join(' ');
  const before = read ? `After “${symbols.slice(0, read).join(' ')}”` : 'At the start';
  const wanted = expected.length ? `the parser can go on only with ${either(expected)}` : 'nothing can follow';

  const frames: EarleyFrame[] = sets.map((set, i) => {
    const n = (how: EarleyItem['how'][]) => set.filter((x) => how.includes(x.how)).length;
    const parts = [
      i ? `${n(['scan'])} by reading ${symbols[i - 1]}` : `${n(['start'])} from the start symbol ${g.start}`,
      ...(n(['predict']) ? [`${n(['predict'])} by predicting`] : []),
      ...(n(['complete']) ? [`${n(['complete'])} by completing`] : []),
      ...(n(['empty']) ? [`${n(['empty'])} by passing over an empty part`] : []),
    ];
    const end = i < read ? '' : accepted ? ` ${earleyItemText(g, set.find(whole)!)} (0) is complete: the input is accepted.` : read < symbols.length ? ` No item can read ${symbols[read]}, so the parse stops.` : ` The input ends here, but no production of ${g.start} from place 0 is complete.`;
    return { set: i, note: `Set ${i}: ${plural(set.length, 'item')}, ${parts.join(', ')}.${end}` };
  });
  const total = sets.reduce((a, s) => a + s.length, 0);
  const done = last.filter((x) => next(x) === undefined);
  const lines = [
    `Predict: a dot before a nonterminal brings in all its productions. In set 0 that makes ${sets[0]!.length} item${sets[0]!.length === 1 ? '' : 's'}.`,
    `Scan: a dot before the next input symbol moves over it, into the next set.`,
    `Complete: a dot at the end moves the dot of every item that was waiting for this nonterminal in the set where it began.`,
    `Items in the sets: ${sets.map((s, i) => `${i}: ${s.length}`).join(', ')}. ${total} in all.`,
    `Complete in set ${read}: ${done.length ? done.map((x) => `${earleyItemText(g, x)} (${x.from})`).join('; ') : 'nothing'}.`,
  ];
  return {
    input,
    sets,
    accepted,
    stuck: accepted ? undefined : read,
    expected,
    frames,
    lines,
    answer: accepted
      ? `Accepted: ${text ? `“${text}”` : 'the empty string'} belongs to the language.`
      : read < symbols.length
        ? `Not accepted. ${before} ${wanted}, but ${symbols[read]} comes next.`
        : `Not accepted. The input ends too early. ${before} ${wanted}.`,
  };
}
