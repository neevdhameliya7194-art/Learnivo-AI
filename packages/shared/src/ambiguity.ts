/**
 * Derivations, parse trees and ambiguity for a context-free grammar and one input string.
 * The number of parse trees is counted exactly by dynamic programming over (nonterminal, span):
 * without ε-productions every symbol derives at least one terminal, and without cycles of unit
 * productions (A ⇒⁺ A) the recursion always ends. Up to two trees are built, each with its
 * leftmost and rightmost derivation. Two trees for one string prove the grammar ambiguous.
 * Deterministic, no AI.
 */
import { inputSymbols, parseGrammar, type Grammar } from './grammar';

export const AMBIGUITY_LIMITS = { maxInput: 12, maxProductions: 20, countCap: 1_000_000 } as const;

export interface PTree {
  sym: string;
  /** Empty for a terminal leaf. */
  kids: PTree[];
}

export interface AmbiguityInput {
  grammar: Grammar;
  symbols: string[];
}

export interface AmbiguityResult {
  input: AmbiguityInput;
  /** Number of parse trees, capped at countCap. */
  count: number;
  capped: boolean;
  trees: PTree[];
  /** For each tree, the sentential forms of its leftmost (and rightmost) derivation. */
  leftmost: string[][][];
  rightmost: string[][][];
  answer: string;
}

export function parseAmbiguity(grammarText: string, inputText: string): { values?: AmbiguityInput; error?: string } {
  const p = parseGrammar(grammarText);
  if (!p.grammar) return { error: p.error };
  const g = p.grammar;
  if (g.productions.length > AMBIGUITY_LIMITS.maxProductions) return { error: `Use at most ${AMBIGUITY_LIMITS.maxProductions} productions.` };
  const eps = g.productions.find((x) => !x.rhs.length);
  if (eps) return { error: `${eps.lhs} → ε is an ε-production. This lab needs a grammar without them; remove them first.` };
  // A cycle of unit productions (A → B, B → A) would give infinitely many trees.
  const unit = new Map<string, string[]>();
  for (const x of g.productions) if (x.rhs.length === 1 && g.nonterminals.includes(x.rhs[0]!)) unit.set(x.lhs, [...(unit.get(x.lhs) ?? []), x.rhs[0]!]);
  for (const a of g.nonterminals) {
    const seen = new Set<string>();
    const stack = [...(unit.get(a) ?? [])];
    while (stack.length) {
      const b = stack.pop()!;
      if (b === a) return { error: `${a} can derive itself through unit productions (such as ${a} → … → ${a}), so a string would have infinitely many parse trees. Remove the cycle.` };
      if (seen.has(b)) continue;
      seen.add(b);
      stack.push(...(unit.get(b) ?? []));
    }
  }
  if (!inputText.trim()) return { error: 'Type a string to derive, such as id + id * id.' };
  const s = inputSymbols(g, inputText);
  if (!s.symbols) return { error: s.error };
  if (s.symbols.length > AMBIGUITY_LIMITS.maxInput) return { error: `Use at most ${AMBIGUITY_LIMITS.maxInput} input symbols.` };
  return { values: { grammar: g, symbols: s.symbols } };
}

/** Sentential forms of a derivation that always expands the leftmost (or rightmost) nonterminal. */
export function derivation(tree: PTree, side: 'left' | 'right'): string[][] {
  let form: PTree[] = [tree];
  const out: string[][] = [[tree.sym]];
  for (;;) {
    const idx = form.map((n, i) => (n.kids.length ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) break;
    const at = side === 'left' ? idx[0]! : idx[idx.length - 1]!;
    form = [...form.slice(0, at), ...form[at]!.kids, ...form.slice(at + 1)];
    out.push(form.map((n) => n.sym));
  }
  return out;
}

export function solveAmbiguity(input: AmbiguityInput): AmbiguityResult {
  const { grammar: g, symbols: w } = input;
  const isNt = (x: string) => g.nonterminals.includes(x);
  const cap = AMBIGUITY_LIMITS.countCap;
  const memo = new Map<string, number>();
  const count = (a: string, i: number, j: number): number => {
    const key = `${a}|${i}|${j}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    let total = 0;
    for (const p of g.productions) if (p.lhs === a) total = Math.min(cap, total + countSeq(p.rhs, 0, i, j));
    memo.set(key, total);
    return total;
  };
  const countSeq = (rhs: string[], k: number, i: number, j: number): number => {
    if (k === rhs.length) return i === j ? 1 : 0;
    const left = rhs.length - k - 1; // symbols after this one, each needing at least one terminal
    if (j - i < left + 1) return 0;
    const x = rhs[k]!;
    if (!isNt(x)) return w[i] === x ? countSeq(rhs, k + 1, i + 1, j) : 0;
    let total = 0;
    for (let m = i + 1; m <= j - left; m++) {
      const here = count(x, i, m);
      if (here) total = Math.min(cap, total + here * countSeq(rhs, k + 1, m, j));
    }
    return total;
  };
  const n = w.length;
  const total = n ? count(g.start, 0, n) : 0;

  // Up to `limit` trees, in production order.
  const trees = (a: string, i: number, j: number, limit: number): PTree[] => {
    const out: PTree[] = [];
    for (const p of g.productions) {
      if (p.lhs !== a || out.length >= limit) continue;
      for (const kids of seqTrees(p.rhs, 0, i, j, limit - out.length)) out.push({ sym: a, kids });
    }
    return out;
  };
  const seqTrees = (rhs: string[], k: number, i: number, j: number, limit: number): PTree[][] => {
    if (k === rhs.length) return i === j ? [[]] : [];
    const left = rhs.length - k - 1;
    const x = rhs[k]!;
    if (!isNt(x)) return w[i] === x && j - i >= left + 1 ? seqTrees(rhs, k + 1, i + 1, j, limit).map((rest) => [{ sym: x, kids: [] }, ...rest]) : [];
    const out: PTree[][] = [];
    for (let m = i + 1; m <= j - left && out.length < limit; m++) {
      if (!count(x, i, m) || !countSeq(rhs, k + 1, m, j)) continue;
      for (const t of trees(x, i, m, limit - out.length)) {
        for (const rest of seqTrees(rhs, k + 1, m, j, limit - out.length)) {
          if (out.length < limit) out.push([t, ...rest]);
        }
      }
    }
    return out;
  };
  const found = total ? trees(g.start, 0, n, 2) : [];
  const text = w.join(' ');
  const shown = total >= cap ? `at least ${cap.toLocaleString('en-IN')}` : String(total);
  const answer =
    total === 0
      ? `${text} cannot be derived from ${g.start}: it is not in the language of this grammar.`
      : total === 1
        ? `${text} has exactly one parse tree, so one leftmost and one rightmost derivation. (Other strings may still have more.)`
        : `Ambiguous: ${text} has ${shown} parse trees, so the grammar is ambiguous.`;
  return {
    input,
    count: total,
    capped: total >= cap,
    trees: found,
    leftmost: found.map((t) => derivation(t, 'left')),
    rightmost: found.map((t) => derivation(t, 'right')),
    answer,
  };
}

/** Leaves of a tree, left to right. */
export function treeYield(t: PTree): string[] {
  return t.kids.length ? t.kids.flatMap(treeYield) : [t.sym];
}
