/**
 * SLR(1) bottom-up parsing: the augmented grammar, the canonical collection of LR(0) item sets
 * with closure and goto, the ACTION and GOTO table (reductions placed under FOLLOW of the left
 * side), shift/reduce and reduce/reduce conflicts, and a shift-reduce parse of an input with the
 * stack at every step. Uses the grammar reader and FOLLOW sets of the LL(1) lab. Deterministic, no AI.
 */
import { analyseGrammar, END, inputSymbols, parseGrammar, showRhs, type Grammar } from './grammar';

export const SLR_LIMITS = { states: 80, steps: 400 } as const;

export interface SlrItem {
  /** Index into productions (0 is the augmented S' → S). */
  p: number;
  dot: number;
}

export interface SlrState {
  id: number;
  items: SlrItem[];
  /** The symbol that leads here and the state it comes from (none for state 0). */
  from?: { state: number; symbol: string };
}

export type SlrAction = { kind: 'shift'; to: number } | { kind: 'reduce'; p: number } | { kind: 'accept' };

export interface SlrConflict {
  state: number;
  symbol: string;
  kind: 'shift/reduce' | 'reduce/reduce';
  message: string;
}

export interface SlrRow {
  stack: string;
  input: string;
  action: string;
  /** The states on the stack, bottom first, and the grammar symbols between them. */
  states: number[];
  symbols: string[];
}

export interface SlrResult {
  grammar: Grammar;
  augmentedStart: string;
  /** Productions with the augmented one first. */
  productions: { lhs: string; rhs: string[] }[];
  follow: Record<string, string[]>;
  states: SlrState[];
  /** action[state][terminal or $] = every action placed there (more than one is a conflict). */
  action: Record<string, SlrAction[]>[];
  goto: Record<string, number>[];
  conflicts: SlrConflict[];
  slr: boolean;
  /** Terminals in grammar order, then $. */
  terminals: string[];
  input?: string[];
  parse?: { accepted: boolean; rows: SlrRow[]; message: string };
  answer: string;
}

export const showItem = (prods: { lhs: string; rhs: string[] }[], it: SlrItem): string => {
  const p = prods[it.p]!;
  const rhs = [...p.rhs.slice(0, it.dot), '•', ...p.rhs.slice(it.dot)];
  return `${p.lhs} → ${rhs.join(' ')}`;
};

export const showSlrAction = (a: SlrAction): string => (a.kind === 'shift' ? `s${a.to}` : a.kind === 'reduce' ? `r${a.p}` : 'acc');

const key = (items: SlrItem[]) =>
  items
    .map((i) => `${i.p}.${i.dot}`)
    .sort()
    .join(' ');

export function parseSlr(grammarText: string, inputText: string): { values?: { grammar: Grammar; input?: string[] }; error?: string } {
  const g = parseGrammar(grammarText);
  if (g.error) return { error: g.error };
  const grammar = g.grammar!;
  if (!inputText.trim()) return { values: { grammar } };
  const sym = inputSymbols(grammar, inputText);
  if (sym.error) return { error: sym.error };
  return { values: { grammar, input: sym.symbols! } };
}

export function solveSlr(value: { grammar: Grammar; input?: string[] }): SlrResult {
  const g = value.grammar;
  let augmentedStart = `${g.start}'`;
  while (g.nonterminals.includes(augmentedStart)) augmentedStart += "'";
  const productions = [{ lhs: augmentedStart, rhs: [g.start] }, ...g.productions.map((p) => ({ lhs: p.lhs, rhs: [...p.rhs] }))];
  const isNT = (s: string) => s === augmentedStart || g.nonterminals.includes(s);
  const follow = analyseGrammar(g).follow;

  const closure = (kernel: SlrItem[]): SlrItem[] => {
    const items = [...kernel];
    for (let i = 0; i < items.length; i++) {
      const it = items[i]!;
      const next = productions[it.p]!.rhs[it.dot];
      if (next === undefined || !isNT(next)) continue;
      productions.forEach((p, pi) => {
        if (p.lhs === next && !items.some((x) => x.p === pi && x.dot === 0)) items.push({ p: pi, dot: 0 });
      });
    }
    return items;
  };

  const states: SlrState[] = [{ id: 0, items: closure([{ p: 0, dot: 0 }]) }];
  const index = new Map<string, number>([[key(states[0]!.items), 0]]);
  const gotoTable: Record<string, number>[] = [];
  const shifts: Record<string, number>[] = [];
  for (let s = 0; s < states.length && states.length <= SLR_LIMITS.states; s++) {
    gotoTable[s] = {};
    shifts[s] = {};
    // Symbols after the dot, in the order they first appear in the state.
    const symbols: string[] = [];
    for (const it of states[s]!.items) {
      const x = productions[it.p]!.rhs[it.dot];
      if (x !== undefined && !symbols.includes(x)) symbols.push(x);
    }
    for (const x of symbols) {
      const kernel = states[s]!.items.filter((it) => productions[it.p]!.rhs[it.dot] === x).map((it) => ({ p: it.p, dot: it.dot + 1 }));
      const items = closure(kernel);
      const k = key(items);
      let to = index.get(k);
      if (to === undefined) {
        to = states.length;
        states.push({ id: to, items, from: { state: s, symbol: x } });
        index.set(k, to);
      }
      if (isNT(x)) gotoTable[s]![x] = to;
      else shifts[s]![x] = to;
    }
  }

  const terminals = [...g.terminals, END];
  const action: Record<string, SlrAction[]>[] = states.map(() => ({}));
  const conflicts: SlrConflict[] = [];
  states.forEach((st, s) => {
    const cell = action[s]!;
    const add = (t: string, a: SlrAction) => {
      cell[t] ??= [];
      if (!cell[t]!.some((b) => showSlrAction(b) === showSlrAction(a))) cell[t]!.push(a);
    };
    for (const [t, to] of Object.entries(shifts[s] ?? {})) add(t, { kind: 'shift', to });
    for (const it of st.items) {
      const p = productions[it.p]!;
      if (it.dot < p.rhs.length) continue;
      if (it.p === 0) add(END, { kind: 'accept' });
      else for (const t of follow[p.lhs] ?? []) add(t, { kind: 'reduce', p: it.p });
    }
    for (const t of terminals) {
      const acts = cell[t];
      if (!acts || acts.length < 2) continue;
      const hasShift = acts.some((a) => a.kind === 'shift');
      const reduces = acts.filter((a) => a.kind === 'reduce') as { kind: 'reduce'; p: number }[];
      const prod = (p: number) => `${productions[p]!.lhs} → ${showRhs(productions[p]!.rhs)}`;
      conflicts.push(
        hasShift
          ? { state: s, symbol: t, kind: 'shift/reduce', message: `State ${s} on ${t}: shift, or reduce by ${reduces.map((r) => prod(r.p)).join(' or ')} because ${t} is in FOLLOW(${productions[reduces[0]!.p]!.lhs}).` }
          : { state: s, symbol: t, kind: 'reduce/reduce', message: `State ${s} on ${t}: reduce by ${reduces.map((r) => prod(r.p)).join(' or by ')}.` },
      );
    }
  });
  const slr = conflicts.length === 0;

  const tooMany = states.length > SLR_LIMITS.states;
  let parse: SlrResult['parse'];
  if (value.input && !tooMany) {
    const input = [...value.input, END];
    const stStack = [0];
    const symStack: string[] = [];
    const rows: SlrRow[] = [];
    let pos = 0;
    const show = () => {
      const parts: string[] = [String(stStack[0])];
      symStack.forEach((x, i) => parts.push(x, String(stStack[i + 1])));
      return parts.join(' ');
    };
    const row = (act: string) => rows.push({ stack: show(), input: input.slice(pos).join(' '), action: act, states: [...stStack], symbols: [...symStack] });
    let result: SlrResult['parse'] | undefined;
    for (let step = 0; step < SLR_LIMITS.steps && !result; step++) {
      const s = stStack[stStack.length - 1]!;
      const look = input[pos]!;
      const acts = action[s]?.[look] ?? [];
      // With a conflict, prefer shifting (as parser generators such as yacc do).
      const a = acts.find((x) => x.kind === 'shift') ?? acts[0];
      if (!a) {
        row('Error');
        const expected = terminals.filter((t) => action[s]?.[t]?.length);
        result = { accepted: false, rows, message: `Rejected: state ${s} has no action on ${look === END ? '$ (the end of the input)' : look}. It expects ${expected.join(' or ')}.` };
      } else if (a.kind === 'accept') {
        row('Accept');
        result = { accepted: true, rows, message: `Accepted in ${rows.length - 1} moves.` };
      } else if (a.kind === 'shift') {
        row(`Shift ${look}, go to ${a.to}${acts.length > 1 ? ' (conflict: shift chosen)' : ''}`);
        symStack.push(look);
        stStack.push(a.to);
        pos++;
      } else {
        const p = productions[a.p]!;
        const top = stStack.length - p.rhs.length;
        const under = stStack[top - 1]!;
        const to = gotoTable[under]?.[p.lhs];
        row(`Reduce by ${a.p}: ${p.lhs} → ${showRhs(p.rhs)}, goto(${under}, ${p.lhs}) = ${to}${acts.length > 1 ? ' (conflict: first reduction chosen)' : ''}`);
        stStack.splice(top);
        symStack.splice(symStack.length - p.rhs.length);
        symStack.push(p.lhs);
        stStack.push(to!);
      }
    }
    parse = result ?? { accepted: false, rows, message: `Stopped after ${SLR_LIMITS.steps} moves.` };
  }

  const summary = tooMany
    ? `More than ${SLR_LIMITS.states} item sets: use a smaller grammar`
    : `${states.length} LR(0) item sets; ${slr ? 'the grammar is SLR(1)' : `not SLR(1): ${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'}`}`;
  const answer = parse ? `${summary}. ${parse.accepted ? 'Input accepted' : 'Input rejected'}.` : `${summary}.`;
  return { grammar: g, augmentedStart, productions, follow, states, action, goto: gotoTable, conflicts, slr, terminals, input: value.input, parse, answer };
}
