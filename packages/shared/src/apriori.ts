/**
 * The Apriori algorithm for frequent itemsets and association rules (market-basket analysis).
 * Level k: join the frequent (k−1)-itemsets that share their first k−2 items, prune any candidate
 * with an infrequent (k−1)-subset (the Apriori property), count the rest in one pass over the
 * transactions and keep those with support count ≥ the minimum. Rules X → Y come from every
 * frequent itemset of 2 or more items: confidence = sup(X ∪ Y)/sup(X), lift = confidence/(sup(Y)/N).
 * Items are kept in alphabetical order. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const APRIORI_LIMITS = { maxTransactions: 15, maxItems: 8, maxNameLength: 12 } as const;

export interface AprioriInput {
  /** Each transaction's items, sorted and without repeats. */
  transactions: string[][];
  /** Minimum support count (whole number of transactions). */
  minSupport: number;
  /** Minimum confidence, percent. */
  minConfidence: number;
}

export type CandidateState = 'frequent' | 'infrequent' | 'pruned';

export interface AprioriCandidate {
  items: string[];
  /** Support count; null when the candidate was pruned before counting. */
  count: number | null;
  state: CandidateState;
  /** For a pruned candidate: one of its (k−1)-subsets that is not frequent. */
  badSubset?: string[];
}

export interface AprioriLevel {
  k: number;
  candidates: AprioriCandidate[];
  frequent: string[][];
}

export interface AprioriRule {
  from: string[];
  to: string[];
  supportCount: number;
  /** Support of X ∪ Y as a fraction of the transactions. */
  support: number;
  confidence: number;
  lift: number;
  strong: boolean;
}

export interface AprioriResult {
  input: AprioriInput;
  n: number;
  items: string[];
  levels: AprioriLevel[];
  frequent: { items: string[]; count: number }[];
  rules: AprioriRule[];
  strong: AprioriRule[];
  answer: string;
}

export const aprioriSetText = (s: string[]) => `{${s.join(', ')}}`;
const key = (s: string[]) => s.join('\u0001');
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const pct = (x: number) => sig4(x * 100);

export function parseApriori(transactionsText: string, minSupportText: string, minConfidenceText: string): { values?: AprioriInput; error?: string } {
  const lines = transactionsText
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one transaction per line, such as: bread, milk, eggs.' };
  if (lines.length > APRIORI_LIMITS.maxTransactions) return { error: `Use at most ${APRIORI_LIMITS.maxTransactions} transactions.` };
  const transactions: string[][] = [];
  const all = new Set<string>();
  for (const [i, line] of lines.entries()) {
    const items = [...new Set(line.split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
    for (const it of items) {
      if (!/^[a-z0-9][a-z0-9_-]*$/.test(it) || it.length > APRIORI_LIMITS.maxNameLength)
        return { error: `"${it}" in transaction ${i + 1} is not an item name. Use letters, digits, - or _ (up to ${APRIORI_LIMITS.maxNameLength} characters).` };
      all.add(it);
    }
    transactions.push(items.sort());
  }
  if (all.size > APRIORI_LIMITS.maxItems) return { error: `Use at most ${APRIORI_LIMITS.maxItems} different items (there are ${all.size}).` };
  const minSupport = Number(minSupportText.trim());
  if (!minSupportText.trim() || !Number.isInteger(minSupport) || minSupport < 1 || minSupport > transactions.length)
    return { error: `The minimum support count must be a whole number from 1 to ${transactions.length} (the number of transactions).` };
  const minConfidence = Number(minConfidenceText.trim().replace(/%$/, ''));
  if (!minConfidenceText.trim() || !Number.isFinite(minConfidence) || minConfidence < 0 || minConfidence > 100) return { error: 'The minimum confidence must be a percentage from 0 to 100.' };
  return { values: { transactions, minSupport, minConfidence } };
}

/** Support count of an itemset: the transactions that contain every item. */
export function supportCount(transactions: string[][], items: string[]): number {
  return transactions.filter((t) => items.every((x) => t.includes(x))).length;
}

/** All non-empty proper subsets of a sorted itemset, smallest first, each sorted. */
function properSubsets(items: string[]): string[][] {
  const out: string[][] = [];
  const m = items.length;
  for (let mask = 1; mask < (1 << m) - 1; mask++) out.push(items.filter((_, i) => mask & (1 << i)));
  return out.sort((a, b) => a.length - b.length || cmp(key(a), key(b)));
}

export function solveApriori(input: AprioriInput): AprioriResult {
  const { transactions, minSupport, minConfidence } = input;
  const n = transactions.length;
  const items = [...new Set(transactions.flat())].sort();
  const levels: AprioriLevel[] = [];
  const counts = new Map<string, number>();

  // Level 1: every item is a candidate.
  let cands: AprioriCandidate[] = items.map((it) => {
    const count = supportCount(transactions, [it]);
    return { items: [it], count, state: count >= minSupport ? 'frequent' : 'infrequent' };
  });
  for (let k = 1; cands.length; k++) {
    const frequent = cands.filter((c) => c.state === 'frequent').map((c) => c.items);
    for (const c of cands) if (c.state === 'frequent') counts.set(key(c.items), c.count!);
    levels.push({ k, candidates: cands, frequent });
    // Join step: two frequent k-itemsets that agree on their first k−1 items.
    const fset = new Set(frequent.map(key));
    const next: AprioriCandidate[] = [];
    for (let i = 0; i < frequent.length; i++)
      for (let j = i + 1; j < frequent.length; j++) {
        const a = frequent[i]!;
        const b = frequent[j]!;
        if (a.slice(0, k - 1).join('\u0001') !== b.slice(0, k - 1).join('\u0001')) continue;
        const joined = [...a, b[k - 1]!].sort();
        // Prune step: every k-subset must be frequent.
        let bad: string[] | undefined;
        for (let d = 0; d < joined.length && !bad; d++) {
          const sub = joined.filter((_, x) => x !== d);
          if (!fset.has(key(sub))) bad = sub;
        }
        if (bad) next.push({ items: joined, count: null, state: 'pruned', badSubset: bad });
        else {
          const count = supportCount(transactions, joined);
          next.push({ items: joined, count, state: count >= minSupport ? 'frequent' : 'infrequent' });
        }
      }
    next.sort((x, y) => cmp(key(x.items), key(y.items)));
    cands = next;
  }

  const frequent = levels.flatMap((l) => l.frequent.map((s) => ({ items: s, count: counts.get(key(s))! })));
  const rules: AprioriRule[] = [];
  for (const f of frequent) {
    if (f.items.length < 2) continue;
    for (const from of properSubsets(f.items)) {
      const to = f.items.filter((x) => !from.includes(x));
      const confidence = f.count / counts.get(key(from))!;
      const lift = confidence / (counts.get(key(to))! / n);
      rules.push({ from, to, supportCount: f.count, support: f.count / n, confidence, lift, strong: confidence * 100 >= minConfidence - 1e-9 });
    }
  }
  rules.sort((a, b) => b.confidence - a.confidence || b.lift - a.lift || b.supportCount - a.supportCount || cmp(key([...a.from, '→', ...a.to]), key([...b.from, '→', ...b.to])));
  const strong = rules.filter((r) => r.strong);

  const head = `${n} transaction${n === 1 ? '' : 's'}, minimum support ${minSupport} (${pct(minSupport / n)} %)`;
  let answer: string;
  if (!frequent.length) answer = `${head}: no item is in ${minSupport} or more transactions, so there are no frequent itemsets.`;
  else {
    const maxK = Math.max(...frequent.map((f) => f.items.length));
    const largest = frequent.find((f) => f.items.length === maxK)!;
    const fText = `${frequent.length} frequent itemset${frequent.length === 1 ? '' : 's'}${maxK === 1 ? (frequent.length === 1 ? ', a single item' : ', all single items') : `, the largest with ${maxK} items, ${aprioriSetText(largest.items)}`}`;
    if (!rules.length) answer = `${head}: ${fText}. No rules: a rule needs a frequent itemset of 2 or more items.`;
    else if (!strong.length) answer = `${head}: ${fText}. None of the ${rules.length} rules reaches ${sig4(minConfidence)} % confidence; the best is ${aprioriSetText(rules[0]!.from)} → ${aprioriSetText(rules[0]!.to)} at ${pct(rules[0]!.confidence)} %.`;
    else {
      const s = strong[0]!;
      answer = `${head}: ${fText}. ${strong.length} of ${rules.length} rules ${strong.length === 1 ? 'reaches' : 'reach'} ${sig4(minConfidence)} % confidence; the strongest is ${aprioriSetText(s.from)} → ${aprioriSetText(s.to)}: confidence ${pct(s.confidence)} %, lift ${sig4(s.lift)}.`;
    }
  }
  return { input, n, items, levels, frequent, rules, strong, answer };
}
