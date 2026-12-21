/**
 * Canonical LR(1) and LALR(1) parsing tables. LR(1) items [A → α • β, a] carry a lookahead a;
 * closure adds [B → • γ, b] for every b in FIRST(β a). The canonical collection gives the CLR(1)
 * table, where a complete item reduces only on its own lookaheads. States with the same core
 * (the same items without lookaheads) are then merged, uniting the lookaheads, to give the
 * smaller LALR(1) table. Merging never adds a shift/reduce conflict but can add a reduce/reduce
 * one. The SLR(1) verdict comes from the SLR lab for comparison. Deterministic, no AI.
 */
import { analyseGrammar, END, EPS, parseGrammar, showRhs, type Grammar } from './grammar';
import { solveSlr } from './slr';

export const LALR_LIMITS = { states: 120 } as const;

export interface Lr1Item {
  p: number;
  dot: number;
  /** Lookaheads, in terminal order. */
  las: string[];
}

export interface Lr1State {
  id: number;
  items: Lr1Item[];
  from?: { state: number; symbol: string };
  /** The LALR state this one merges into. */
  lalr: number;
}

export interface LalrState {
  id: number;
  /** LR(1) states merged here (one when nothing merged). */
  members: number[];
  label: string;
  items: Lr1Item[];
}

export type LrAction = { kind: 'shift'; to: number } | { kind: 'reduce'; p: number } | { kind: 'accept' };

export interface LrConflict {
  state: number;
  symbol: string;
  kind: 'shift/reduce' | 'reduce/reduce';
  message: string;
}

export interface LalrResult {
  grammar: Grammar;
  productions: { lhs: string; rhs: string[] }[];
  terminals: string[];
  nonterminals: string[];
  lr1: Lr1State[];
  lalr: LalrState[];
  clrAction: Record<string, LrAction[]>[];
  clrGoto: Record<string, number>[];
  lalrAction: Record<string, LrAction[]>[];
  lalrGoto: Record<string, number>[];
  clrConflicts: LrConflict[];
  lalrConflicts: LrConflict[];
  slrConflicts: number;
  slrStates: number;
  tooMany: boolean;
  answer: string;
}

export function showLr1Item(prods: { lhs: string; rhs: string[] }[], it: Lr1Item): string {
  const p = prods[it.p]!;
  return `${p.lhs} → ${[...p.rhs.slice(0, it.dot), '•', ...p.rhs.slice(it.dot)].join(' ')}, ${it.las.join('/')}`;
}

export function parseLalr(grammarText: string): { values?: { grammar: Grammar }; error?: string } {
  const g = parseGrammar(grammarText);
  if (g.error) return { error: g.error };
  return { values: { grammar: g.grammar! } };
}

export function solveLalr(value: { grammar: Grammar }): LalrResult {
  const g = value.grammar;
  const slr = solveSlr({ grammar: g });
  const productions = slr.productions;
  const augmented = slr.augmentedStart;
  const isNT = (s: string) => s === augmented || g.nonterminals.includes(s);
  const terminals = [...g.terminals, END];
  const order = (xs: Iterable<string>) => {
    const set = new Set(xs);
    return terminals.filter((t) => set.has(t));
  };
  const an = analyseGrammar(g);
  const nullable = new Set(an.nullable);
  /** FIRST of a sequence followed by the lookahead a. */
  const firstSeq = (seq: string[], a: string): string[] => {
    const out = new Set<string>();
    for (const x of seq) {
      if (!isNT(x)) {
        out.add(x);
        return [...out];
      }
      for (const t of an.first[x] ?? []) if (t !== EPS) out.add(t);
      if (!nullable.has(x)) return [...out];
    }
    out.add(a);
    return [...out];
  };

  // Items are kept as a map "p.dot" → set of lookaheads.
  type Bag = Map<string, Set<string>>;
  const closure = (kernel: Bag): Bag => {
    const bag: Bag = new Map([...kernel].map(([k, v]) => [k, new Set(v)]));
    const work: [number, number, string][] = [];
    for (const [k, v] of bag) for (const a of v) work.push([...(k.split('.').map(Number) as [number, number]), a]);
    while (work.length) {
      const [p, dot, a] = work.pop()!;
      const rhs = productions[p]!.rhs;
      const B = rhs[dot];
      if (B === undefined || !isNT(B)) continue;
      const las = firstSeq(rhs.slice(dot + 1), a);
      productions.forEach((q, qi) => {
        if (q.lhs !== B) return;
        const k = `${qi}.0`;
        if (!bag.has(k)) bag.set(k, new Set());
        const set = bag.get(k)!;
        for (const b of las)
          if (!set.has(b)) {
            set.add(b);
            work.push([qi, 0, b]);
          }
      });
    }
    return bag;
  };
  const sortKeys = (bag: Bag) =>
    [...bag.keys()].sort((x, y) => {
      const [p1, d1] = x.split('.').map(Number);
      const [p2, d2] = y.split('.').map(Number);
      // Kernel items (dot > 0, or the augmented item) first, then by production.
      const k1 = d1! > 0 || p1 === 0 ? 0 : 1;
      const k2 = d2! > 0 || p2 === 0 ? 0 : 1;
      return k1 - k2 || p1! - p2! || d1! - d2!;
    });
  const toItems = (bag: Bag): Lr1Item[] =>
    sortKeys(bag).map((k) => {
      const [p, dot] = k.split('.').map(Number);
      return { p: p!, dot: dot!, las: order(bag.get(k)!) };
    });
  const fullKey = (bag: Bag) =>
    sortKeys(bag)
      .map((k) => `${k}:${order(bag.get(k)!).join(',')}`)
      .join(' ');
  const coreKey = (bag: Bag) => sortKeys(bag).join(' ');

  const bags: Bag[] = [closure(new Map([['0.0', new Set([END])]]))];
  const from: (Lr1State['from'] | undefined)[] = [undefined];
  const index = new Map<string, number>([[fullKey(bags[0]!), 0]]);
  const trans: Record<string, number>[] = [];
  for (let s = 0; s < bags.length && bags.length <= LALR_LIMITS.states; s++) {
    trans[s] = {};
    const symbols: string[] = [];
    for (const k of sortKeys(bags[s]!)) {
      const [p, dot] = k.split('.').map(Number);
      const x = productions[p!]!.rhs[dot!];
      if (x !== undefined && !symbols.includes(x)) symbols.push(x);
    }
    for (const x of symbols) {
      const kernel: Bag = new Map();
      for (const [k, v] of bags[s]!) {
        const [p, dot] = k.split('.').map(Number);
        if (productions[p!]!.rhs[dot!] === x) kernel.set(`${p}.${dot! + 1}`, new Set(v));
      }
      const bag = closure(kernel);
      const fk = fullKey(bag);
      let to = index.get(fk);
      if (to === undefined) {
        to = bags.length;
        bags.push(bag);
        from.push({ state: s, symbol: x });
        index.set(fk, to);
      }
      trans[s]![x] = to;
    }
  }
  const tooMany = bags.length > LALR_LIMITS.states;

  // Merge by core, in order of first appearance.
  const coreIndex = new Map<string, number>();
  const groups: number[][] = [];
  const lalrOf: number[] = [];
  bags.forEach((bag, s) => {
    const ck = coreKey(bag);
    let gi = coreIndex.get(ck);
    if (gi === undefined) {
      gi = groups.length;
      groups.push([]);
      coreIndex.set(ck, gi);
    }
    groups[gi]!.push(s);
    lalrOf[s] = gi;
  });
  const lr1: Lr1State[] = bags.map((bag, s) => ({ id: s, items: toItems(bag), from: from[s], lalr: lalrOf[s]! }));
  const lalr: LalrState[] = groups.map((members, id) => {
    const merged: Bag = new Map();
    for (const m of members)
      for (const [k, v] of bags[m]!) {
        if (!merged.has(k)) merged.set(k, new Set());
        for (const a of v) merged.get(k)!.add(a);
      }
    return { id, members, label: members.join('/'), items: toItems(merged) };
  });

  const prodText = (p: number) => `${productions[p]!.lhs} → ${showRhs(productions[p]!.rhs)}`;
  const build = (items: Lr1Item[][], shiftTo: (s: number, t: string) => number | undefined, name: (s: number) => string) => {
    const action: Record<string, LrAction[]>[] = items.map(() => ({}));
    const conflicts: LrConflict[] = [];
    items.forEach((its, s) => {
      const cell = action[s]!;
      const add = (t: string, a: LrAction) => {
        cell[t] ??= [];
        if (!cell[t]!.some((b) => JSON.stringify(b) === JSON.stringify(a))) cell[t]!.push(a);
      };
      for (const t of terminals) {
        const to = shiftTo(s, t);
        if (to !== undefined) add(t, { kind: 'shift', to });
      }
      for (const it of its) {
        if (it.dot < productions[it.p]!.rhs.length) continue;
        for (const a of it.las) add(a, it.p === 0 ? { kind: 'accept' } : { kind: 'reduce', p: it.p });
      }
      for (const t of terminals) {
        const acts = cell[t];
        if (!acts || acts.length < 2) continue;
        const reduces = acts.filter((a) => a.kind === 'reduce') as { kind: 'reduce'; p: number }[];
        const hasShift = acts.some((a) => a.kind === 'shift');
        conflicts.push({
          state: s,
          symbol: t,
          kind: hasShift ? 'shift/reduce' : 'reduce/reduce',
          message: hasShift ? `State ${name(s)} on ${t}: shift, or reduce by ${reduces.map((r) => prodText(r.p)).join(' or ')}.` : `State ${name(s)} on ${t}: reduce by ${reduces.map((r) => prodText(r.p)).join(' or by ')}.`,
        });
      }
    });
    return { action, conflicts };
  };
  const clr = build(
    lr1.map((x) => x.items),
    (s, t) => trans[s]?.[t],
    (s) => String(s),
  );
  const lalrTrans = lalr.map((st) => {
    const out: Record<string, number> = {};
    for (const m of st.members) for (const [x, to] of Object.entries(trans[m] ?? {})) out[x] = lalrOf[to]!;
    return out;
  });
  const la = build(
    lalr.map((x) => x.items),
    (s, t) => lalrTrans[s]?.[t],
    (s) => lalr[s]!.label,
  );
  const gotoOf = (tr: Record<string, number>[]) => tr.map((row) => Object.fromEntries(Object.entries(row ?? {}).filter(([x]) => isNT(x))));

  const merged = lalr.filter((x) => x.members.length > 1).length;
  const n1 = lr1.length;
  const n2 = lalr.length;
  let answer: string;
  if (tooMany) answer = `More than ${LALR_LIMITS.states} LR(1) item sets: use a smaller grammar.`;
  else {
    const head = `${n1} LR(1) item set${n1 === 1 ? '' : 's'}; ${merged ? `${merged} group${merged === 1 ? ' shares' : 's share'} a core, so LALR(1) has ${n2} states` : `no two share a core, so LALR(1) has the same ${n2} states`}.`;
    const c1 = clr.conflicts.length;
    const c2 = la.conflicts.length;
    const slrText = slr.slr ? 'SLR(1)' : 'not SLR(1)';
    let tail: string;
    if (c1) tail = `Not LR(1): ${c1} conflict${c1 === 1 ? '' : 's'} even in the canonical table, so it is neither CLR(1) nor LALR(1).`;
    else if (c2) tail = `CLR(1) but not LALR(1): merging adds ${c2} reduce/reduce conflict${c2 === 1 ? '' : 's'}.`;
    else tail = `No conflicts: the grammar is CLR(1) and LALR(1), and ${slrText}.`;
    answer = `${head} ${tail}`;
  }
  return {
    grammar: g,
    productions,
    terminals,
    nonterminals: g.nonterminals,
    lr1,
    lalr,
    clrAction: clr.action,
    clrGoto: gotoOf(trans),
    lalrAction: la.action,
    lalrGoto: gotoOf(lalrTrans),
    clrConflicts: clr.conflicts,
    lalrConflicts: la.conflicts,
    slrConflicts: slr.conflicts.length,
    slrStates: slr.states.length,
    tooMany,
    answer,
  };
}

/** One ACTION/GOTO cell as text: s3, r2, acc, or several joined by "/" for a conflict. */
export function showLrCell(acts: LrAction[] | undefined, label: (s: number) => string): string {
  if (!acts?.length) return '';
  return acts.map((a) => (a.kind === 'shift' ? `s${label(a.to)}` : a.kind === 'reduce' ? `r${a.p}` : 'acc')).join(' ');
}
