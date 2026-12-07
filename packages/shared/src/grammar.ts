/**
 * Compiler-design lab: context-free grammars. FIRST and FOLLOW sets, the LL(1) predictive parsing
 * table with its conflicts, left-recursion removal, left factoring and a predictive parse of an
 * input string with the stack at every step. All on the device; no AI.
 */

export const GRAMMAR_LIMITS = { nonterminals: 20, productions: 60, symbols: 12, input: 60, steps: 400 } as const;
export const EPS = 'ε';
export const END = '$';

export interface Production {
  lhs: string;
  /** Empty for an ε-production. */
  rhs: string[];
}

export interface Grammar {
  start: string;
  nonterminals: string[];
  terminals: string[];
  productions: Production[];
}

const EPS_WORDS = new Set(['ε', 'ϵ', 'λ', '#', 'eps', 'epsilon']);
const WORD_TERMINALS = ['num', 'id'];
const NAME = /^([A-Za-z][A-Za-z0-9_]*'*|<[^<>\s|]+>)$/;

export const showRhs = (rhs: readonly string[]) => (rhs.length ? rhs.join(' ') : EPS);
export const showProduction = (p: Production) => `${p.lhs} → ${showRhs(p.rhs)}`;

/**
 * Symbols of one alternative. A grammar typed with spaces between symbols keeps every lower-case
 * word (if, then, id) and every run of punctuation (:=) whole. A grammar typed without any spaces
 * (S->aSb) is read one character at a time, apart from nonterminal names, id and num.
 */
function symbolsOf(alt: string, names: string[], spaced: boolean): string[] {
  const t = alt.trim();
  if (EPS_WORDS.has(t)) return [];
  if (/\s/.test(t)) return t.split(/\s+/).flatMap((chunk) => symbolsOf(chunk, names, spaced));
  if (names.includes(t) || (spaced && (/^[a-z0-9_]+$/.test(t) || /^[^A-Za-z0-9_()[\]{}]+$/.test(t)))) return [t];
  const out: string[] = [];
  let i = 0;
  while (i < t.length) {
    const name = names.find((n) => t.startsWith(n, i));
    const word = name ?? WORD_TERMINALS.find((w) => t.startsWith(w, i));
    if (word) {
      out.push(word);
      i += word.length;
      continue;
    }
    let j = i + 1;
    // An upper-case letter keeps its primes (A'), so an undefined nonterminal is reported whole.
    if (/[A-Z]/.test(t[i]!)) while (t[j] === "'") j++;
    const sym = t.slice(i, j);
    if (!EPS_WORDS.has(sym)) out.push(sym);
    i = j;
  }
  return out;
}

export function parseGrammar(text: string): { grammar?: Grammar; error?: string } {
  const lines: { lhs: string; body: string; n: number }[] = [];
  const raw = text.replace(/\r/g, '').split('\n');
  for (let n = 0; n < raw.length; n++) {
    const line = raw[n]!.trim();
    if (!line) continue;
    if (line.startsWith('|')) {
      const last = lines[lines.length - 1];
      if (!last) return { error: `Line ${n + 1} starts with | but no production comes before it.` };
      last.body += ` ${line}`;
      continue;
    }
    const m = /^(.*?)(->|→|::=)(.*)$/.exec(line);
    if (!m) return { error: `Line ${n + 1} has no arrow. Write a production as A -> B c | d.` };
    const lhs = m[1]!.trim();
    if (!NAME.test(lhs)) return { error: `Line ${n + 1}: the left side must be one nonterminal such as E, E' or <expr>, but it is "${lhs}".` };
    lines.push({ lhs, body: m[3]!, n: n + 1 });
  }
  if (!lines.length) return { error: 'Type a grammar, one production per line, for example E -> T + E | T.' };
  const nonterminals = [...new Set(lines.map((l) => l.lhs))];
  if (nonterminals.length > GRAMMAR_LIMITS.nonterminals) return { error: `Use at most ${GRAMMAR_LIMITS.nonterminals} nonterminals.` };
  const names = [...nonterminals].sort((a, b) => b.length - a.length);
  const productions: Production[] = [];
  const terminals: string[] = [];
  const spaced = lines.some((l) => l.body.split('|').some((alt) => /\S\s+\S/.test(alt)));
  for (const l of lines) {
    for (const alt of l.body.split('|')) {
      if (!alt.trim()) return { error: `Line ${l.n}: an alternative is empty. Write ε (or eps) for the empty string.` };
      const rhs = symbolsOf(alt, names, spaced);
      if (rhs.length > GRAMMAR_LIMITS.symbols) return { error: `Line ${l.n}: a production may have at most ${GRAMMAR_LIMITS.symbols} symbols.` };
      for (const s of rhs) {
        if (s === END) return { error: `Line ${l.n}: $ is kept for the end of the input and cannot be a grammar symbol.` };
        if (nonterminals.includes(s)) continue;
        if (/^[A-Z]'*$/.test(s) || /^<.*>$/.test(s)) return { error: `Line ${l.n}: ${s} looks like a nonterminal but has no production. Add one, or use a lower-case letter for a terminal.` };
        if (!terminals.includes(s)) terminals.push(s);
      }
      if (!productions.some((p) => p.lhs === l.lhs && p.rhs.join(' ') === rhs.join(' '))) productions.push({ lhs: l.lhs, rhs });
    }
  }
  if (productions.length > GRAMMAR_LIMITS.productions) return { error: `Use at most ${GRAMMAR_LIMITS.productions} productions.` };
  return { grammar: { start: nonterminals[0]!, nonterminals, terminals, productions } };
}

/** The grammar as text, one line per nonterminal. */
export function formatGrammar(g: Grammar): string {
  return g.nonterminals.map((a) => `${a} -> ${g.productions.filter((p) => p.lhs === a).map((p) => showRhs(p.rhs)).join(' | ')}`).join('\n');
}

export interface TableConflict {
  nonterminal: string;
  terminal: string;
  /** Indexes into grammar.productions. */
  productions: number[];
  kind: 'FIRST/FIRST' | 'FIRST/FOLLOW';
  message: string;
}

export interface GrammarAnalysis {
  nullable: string[];
  /** Per nonterminal, terminals in grammar order, then ε when the nonterminal can vanish. */
  first: Record<string, string[]>;
  /** Per nonterminal, terminals in grammar order, then $. */
  follow: Record<string, string[]>;
  /** FIRST of each production's right side. */
  firstOfProduction: string[][];
  /** table[A][a] = production indexes (more than one is a conflict). */
  table: Record<string, Record<string, number[]>>;
  conflicts: TableConflict[];
  leftRecursive: string[];
  /** Nonterminals with two alternatives that start with the same symbol. */
  needsFactoring: string[];
  /** Nonterminals that cannot be reached from the start symbol. */
  unreachable: string[];
  ll1: boolean;
}

export function analyseGrammar(g: Grammar): GrammarAnalysis {
  const isNt = (s: string) => g.nonterminals.includes(s);
  const nullable = new Set<string>();
  for (let changed = true; changed; ) {
    changed = false;
    for (const p of g.productions) {
      if (!nullable.has(p.lhs) && p.rhs.every((s) => nullable.has(s))) {
        nullable.add(p.lhs);
        changed = true;
      }
    }
  }
  const first = new Map<string, Set<string>>(g.nonterminals.map((a) => [a, new Set<string>()]));
  /** FIRST of a string of symbols (without ε), and whether the whole string can vanish. */
  const firstOf = (seq: readonly string[]): { set: Set<string>; empty: boolean } => {
    const set = new Set<string>();
    for (const s of seq) {
      if (!isNt(s)) {
        set.add(s);
        return { set, empty: false };
      }
      for (const t of first.get(s)!) set.add(t);
      if (!nullable.has(s)) return { set, empty: false };
    }
    return { set, empty: true };
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (const p of g.productions) {
      const target = first.get(p.lhs)!;
      for (const t of firstOf(p.rhs).set) {
        if (!target.has(t)) {
          target.add(t);
          changed = true;
        }
      }
    }
  }
  const follow = new Map<string, Set<string>>(g.nonterminals.map((a) => [a, new Set<string>()]));
  follow.get(g.start)!.add(END);
  for (let changed = true; changed; ) {
    changed = false;
    for (const p of g.productions) {
      p.rhs.forEach((s, i) => {
        if (!isNt(s)) return;
        const rest = firstOf(p.rhs.slice(i + 1));
        const add = new Set(rest.set);
        if (rest.empty) for (const t of follow.get(p.lhs)!) add.add(t);
        const target = follow.get(s)!;
        for (const t of add) {
          if (!target.has(t)) {
            target.add(t);
            changed = true;
          }
        }
      });
    }
  }
  const ordered = (set: Set<string>, tail: string, hasTail: boolean) => [...g.terminals.filter((t) => set.has(t)), ...(hasTail ? [tail] : [])];
  const firstOut: Record<string, string[]> = {};
  const followOut: Record<string, string[]> = {};
  for (const a of g.nonterminals) {
    firstOut[a] = ordered(first.get(a)!, EPS, nullable.has(a));
    followOut[a] = ordered(follow.get(a)!, END, follow.get(a)!.has(END));
  }
  const firstOfProduction = g.productions.map((p) => {
    const f = firstOf(p.rhs);
    return ordered(f.set, EPS, f.empty);
  });

  const table: Record<string, Record<string, number[]>> = {};
  for (const a of g.nonterminals) table[a] = {};
  g.productions.forEach((p, i) => {
    const f = firstOf(p.rhs);
    const cols = new Set(f.set);
    if (f.empty) for (const t of follow.get(p.lhs)!) cols.add(t);
    for (const t of cols) (table[p.lhs]![t] ??= []).push(i);
  });
  const conflicts: TableConflict[] = [];
  for (const a of g.nonterminals) {
    for (const t of [...g.terminals, END]) {
      const cell = table[a]![t];
      if (!cell || cell.length < 2) continue;
      const viaFirst = cell.filter((i) => firstOfProduction[i]!.includes(t));
      const kind = viaFirst.length >= 2 ? 'FIRST/FIRST' : 'FIRST/FOLLOW';
      const rules = cell.map((i) => showProduction(g.productions[i]!)).join(' and ');
      conflicts.push({
        nonterminal: a,
        terminal: t,
        productions: cell,
        kind,
        message: kind === 'FIRST/FIRST' ? `On ${t}, both ${rules} can start, so one symbol of lookahead cannot choose between them.` : `On ${t}, ${rules} both apply: one can start with ${t}, and the other can vanish while ${t} is in FOLLOW(${a}).`,
      });
    }
  }

  // A is left-recursive when A can derive a string that starts with A.
  const leftmost = new Map<string, Set<string>>(g.nonterminals.map((a) => [a, new Set<string>()]));
  for (const p of g.productions) {
    for (const s of p.rhs) {
      if (!isNt(s)) break;
      leftmost.get(p.lhs)!.add(s);
      if (!nullable.has(s)) break;
    }
  }
  for (let changed = true; changed; ) {
    changed = false;
    for (const a of g.nonterminals) {
      const set = leftmost.get(a)!;
      for (const b of [...set]) {
        for (const c of leftmost.get(b)!) {
          if (!set.has(c)) {
            set.add(c);
            changed = true;
          }
        }
      }
    }
  }
  const leftRecursive = g.nonterminals.filter((a) => leftmost.get(a)!.has(a));
  const needsFactoring = g.nonterminals.filter((a) => {
    const heads = g.productions.filter((p) => p.lhs === a && p.rhs.length).map((p) => p.rhs[0]!);
    return new Set(heads).size < heads.length;
  });
  const reached = new Set([g.start]);
  for (let changed = true; changed; ) {
    changed = false;
    for (const p of g.productions) {
      if (!reached.has(p.lhs)) continue;
      for (const s of p.rhs) {
        if (isNt(s) && !reached.has(s)) {
          reached.add(s);
          changed = true;
        }
      }
    }
  }
  return {
    nullable: g.nonterminals.filter((a) => nullable.has(a)),
    first: firstOut,
    follow: followOut,
    firstOfProduction,
    table,
    conflicts,
    leftRecursive,
    needsFactoring,
    unreachable: g.nonterminals.filter((a) => !reached.has(a)),
    ll1: conflicts.length === 0,
  };
}

function fresh(base: string, used: Set<string>): string {
  let name = `${base}'`;
  while (used.has(name)) name += "'";
  used.add(name);
  return name;
}

function rebuild(g: Grammar, order: string[], alts: Map<string, string[][]>): Grammar {
  const productions: Production[] = [];
  for (const a of order) {
    const seen = new Set<string>();
    for (const rhs of alts.get(a) ?? []) {
      const key = rhs.join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      productions.push({ lhs: a, rhs });
    }
  }
  const terminals = [...g.terminals];
  return { start: g.start, nonterminals: order, terminals, productions };
}

/** Removes left recursion (direct and through other nonterminals) by the standard substitution method. */
export function removeLeftRecursion(g: Grammar): { grammar?: Grammar; error?: string } {
  const cyc = new Set(analyseGrammar(g).leftRecursive);
  if (!cyc.size) return { grammar: g };
  const used = new Set(g.nonterminals);
  const alts = new Map<string, string[][]>(g.nonterminals.map((a) => [a, g.productions.filter((p) => p.lhs === a).map((p) => [...p.rhs])]));
  const order: string[] = [];
  const done: string[] = [];
  for (const a of g.nonterminals) {
    order.push(a);
    if (!cyc.has(a)) continue;
    let list = alts.get(a)!;
    for (const b of done) {
      const next: string[][] = [];
      for (const alt of list) {
        if (alt[0] === b) for (const sub of alts.get(b)!) next.push([...sub, ...alt.slice(1)]);
        else next.push(alt);
      }
      list = next;
      if (list.length > GRAMMAR_LIMITS.productions) return { error: 'Removing the left recursion makes this grammar too large to show.' };
    }
    const recursive = list.filter((alt) => alt[0] === a).map((alt) => alt.slice(1)).filter((rest) => rest.length);
    const others = list.filter((alt) => alt[0] !== a);
    if (recursive.length) {
      if (!others.length) return { error: `Every production of ${a} starts with ${a}, so ${a} derives no string. Add a production that does not start with ${a}.` };
      const tail = fresh(a, used);
      alts.set(a, others.map((alt) => [...alt, tail]));
      alts.set(tail, [...recursive.map((rest) => [...rest, tail]), []]);
      order.push(tail);
    } else {
      alts.set(a, others);
    }
    done.push(a);
  }
  const out = rebuild(g, order, alts);
  if (out.productions.length > GRAMMAR_LIMITS.productions || out.nonterminals.length > GRAMMAR_LIMITS.nonterminals) return { error: 'Removing the left recursion makes this grammar too large to show.' };
  if (analyseGrammar(out).leftRecursive.length) return { error: 'The left recursion here passes through productions that can vanish (ε), which the standard method does not handle. Remove the ε-productions first.' };
  return { grammar: out };
}

/** Left factoring: alternatives of one nonterminal that share a prefix get the prefix once and a new nonterminal for the rest. */
export function leftFactor(g: Grammar): { grammar?: Grammar; error?: string } {
  const used = new Set(g.nonterminals);
  const alts = new Map<string, string[][]>(g.nonterminals.map((a) => [a, g.productions.filter((p) => p.lhs === a).map((p) => [...p.rhs])]));
  const order = [...g.nonterminals];
  for (let round = 0; round < 40; round++) {
    let changed = false;
    for (let idx = 0; idx < order.length; idx++) {
      const a = order[idx]!;
      const list = alts.get(a)!;
      const head = list.find((alt) => alt.length && list.filter((o) => o[0] === alt[0]).length > 1)?.[0];
      if (head === undefined) continue;
      const group = list.filter((alt) => alt[0] === head);
      let n = 1;
      while (group.every((alt) => alt.length > n && alt[n] === group[0]![n])) n++;
      const tail = fresh(a, used);
      const next: string[][] = [];
      let placed = false;
      for (const alt of list) {
        if (alt[0] !== head) next.push(alt);
        else if (!placed) {
          next.push([...group[0]!.slice(0, n), tail]);
          placed = true;
        }
      }
      alts.set(a, next);
      alts.set(tail, group.map((alt) => alt.slice(n)));
      order.splice(idx + 1, 0, tail);
      changed = true;
      if (order.length > GRAMMAR_LIMITS.nonterminals) return { error: 'Left factoring makes this grammar too large to show.' };
    }
    if (!changed) break;
  }
  return { grammar: rebuild(g, order, alts) };
}

export interface ParseRow {
  stack: string;
  input: string;
  action: string;
}

/** Input symbols: by spaces when there are any, otherwise the grammar's terminals matched longest first. */
export function inputSymbols(g: Grammar, text: string): { symbols?: string[]; error?: string } {
  const t = text.trim();
  if (!t) return { symbols: [] };
  let symbols: string[];
  if (/\s/.test(t)) symbols = t.split(/\s+/);
  else {
    const byLength = [...g.terminals].sort((a, b) => b.length - a.length);
    symbols = [];
    for (let i = 0; i < t.length; ) {
      const term = byLength.find((x) => t.startsWith(x, i)) ?? t[i]!;
      symbols.push(term);
      i += term.length;
    }
  }
  if (symbols.length > GRAMMAR_LIMITS.input) return { error: `Use at most ${GRAMMAR_LIMITS.input} input symbols.` };
  const bad = symbols.find((s) => !g.terminals.includes(s));
  if (bad !== undefined) return { error: `"${bad}" is not a terminal of this grammar. Its terminals are: ${g.terminals.join(' ') || '(none)'}.` };
  return { symbols };
}

/** Table-driven predictive parse. Needs a table without conflicts. */
export function predictiveParse(g: Grammar, a: GrammarAnalysis, symbols: readonly string[]): { accepted: boolean; rows: ParseRow[]; message: string } {
  const stack = [END, g.start];
  const input = [...symbols, END];
  const rows: ParseRow[] = [];
  let pos = 0;
  const row = (action: string) => rows.push({ stack: stack.join(' '), input: input.slice(pos).join(' '), action });
  for (let step = 0; step < GRAMMAR_LIMITS.steps; step++) {
    const top = stack[stack.length - 1]!;
    const look = input[pos]!;
    if (top === END && look === END) {
      row('Accept');
      return { accepted: true, rows, message: 'Accepted: the stack and the input are both empty.' };
    }
    if (!g.nonterminals.includes(top)) {
      if (top !== look) {
        const message = top === END ? `Rejected: the stack is empty but the input still has ${look}.` : `Rejected: expected ${top} but the next input symbol is ${look === END ? 'the end of the input' : look}.`;
        row('Error');
        return { accepted: false, rows, message };
      }
      row(`Match ${look}`);
      stack.pop();
      pos++;
      continue;
    }
    const cell = a.table[top]?.[look];
    if (!cell?.length) {
      row('Error');
      return { accepted: false, rows, message: `Rejected: the table has no entry for ${top} when the next symbol is ${look === END ? 'the end of the input ($)' : look}.` };
    }
    const p = g.productions[cell[0]!]!;
    row(showProduction(p));
    stack.pop();
    for (let i = p.rhs.length - 1; i >= 0; i--) stack.push(p.rhs[i]!);
  }
  return { accepted: false, rows, message: `Stopped after ${GRAMMAR_LIMITS.steps} steps.` };
}

export const GRAMMAR_EXAMPLES = [
  { label: 'Expressions, LL(1)', text: "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id", input: 'id + id * id' },
  { label: 'Left-recursive expressions', text: 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id', input: '' },
  { label: 'Dangling else', text: 'S -> i E t S | i E t S e S | a\nE -> b', input: '' },
  { label: 'aⁿbⁿ', text: 'S -> aSb | ε', input: 'aabb' },
] as const;
