/**
 * Decision-table testing (black-box). Conditions are yes/no questions named by single letters;
 * each action happens when its logical formula over those letters is true. The full table has
 * one rule per combination (2ⁿ). Rules with the same actions are merged with "don't care" (−)
 * entries into the fewest rules that still cover every combination exactly once; one test case per
 * collapsed rule. Deterministic, no AI.
 */
import { evaluate, parseFormula, type Formula } from './proplogic';

export const DECTABLE_LIMITS = { maxConditions: 4, maxActions: 5 } as const;

export interface DecTableInput {
  conditions: { letter: string; name: string }[];
  actions: { name: string; formula: string }[];
}

/** One rule: a value per condition (true, false or null for "don't care") and the actions done. */
export interface DecTableRule {
  values: (boolean | null)[];
  actions: boolean[];
  /** The full-table rule numbers (1-based) this rule stands for. */
  covers: number[];
}

export interface DecTableResult {
  input: DecTableInput;
  full: DecTableRule[];
  collapsed: DecTableRule[];
  /** Full-table rule numbers where no action happens (a gap in the specification). */
  noAction: number[];
  /** One sentence per collapsed rule that stands for more than one full-table rule. */
  merges: string[];
  answer: string;
}

export function parseDecisionTable(conditionsText: string, actionsText: string): { values?: DecTableInput; error?: string } {
  const cLines = conditionsText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!cLines.length) return { error: 'Type one condition per line: a letter, a colon and the question, such as "m: member?".' };
  if (cLines.length > DECTABLE_LIMITS.maxConditions) return { error: `Use at most ${DECTABLE_LIMITS.maxConditions} conditions (${2 ** DECTABLE_LIMITS.maxConditions} rules).` };
  const conditions: DecTableInput['conditions'] = [];
  for (const line of cLines) {
    const m = /^([A-Za-z])\s*[:=]\s*(.+)$/.exec(line);
    if (!m) return { error: `"${line.slice(0, 30)}" should be a letter, a colon and the condition, such as "m: member?".` };
    const letter = m[1]!.toLowerCase();
    if (letter === 't' || letter === 'f') return { error: 'The letters t and f mean true and false; pick another letter.' };
    if (conditions.some((c) => c.letter === letter)) return { error: `The letter ${letter} is used for two conditions.` };
    conditions.push({ letter, name: m[2]!.trim().slice(0, 40) });
  }
  const aLines = actionsText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!aLines.length) return { error: 'Type one action per line: its name, a colon and when it happens, such as "Discount: m & b".' };
  if (aLines.length > DECTABLE_LIMITS.maxActions) return { error: `Use at most ${DECTABLE_LIMITS.maxActions} actions.` };
  const actions: DecTableInput['actions'] = [];
  for (const line of aLines) {
    const k = line.lastIndexOf(':');
    if (k <= 0 || !line.slice(k + 1).trim()) return { error: `"${line.slice(0, 30)}" should be an action name, a colon and a formula, such as "Discount: m & b".` };
    const name = line.slice(0, k).trim().slice(0, 30);
    const formula = line.slice(k + 1).trim();
    const p = parseFormula(formula);
    if (!p.formula) return { error: `${name}: ${p.error}` };
    const unknown = p.variables!.find((v) => !conditions.some((c) => c.letter === v));
    if (unknown) return { error: `${name} uses ${unknown}, which is not one of the conditions.` };
    actions.push({ name, formula });
  }
  return { values: { conditions, actions } };
}

const showVal = (v: boolean | null) => (v === null ? '−' : v ? 'T' : 'F');

export function showDecTableRule(r: DecTableRule, inp: DecTableInput): string {
  const cond = inp.conditions.map((c, i) => `${c.letter}=${showVal(r.values[i]!)}`).join(' ');
  const acts = inp.actions.filter((_, i) => r.actions[i]).map((a) => a.name);
  return `${cond} → ${acts.length ? acts.join(', ') : 'no action'}`;
}

export function solveDecisionTable(inp: DecTableInput): DecTableResult {
  const n = inp.conditions.length;
  const formulas: Formula[] = inp.actions.map((a) => parseFormula(a.formula).formula!);
  // Full table in the usual order: the first condition changes slowest, T before F.
  const full: DecTableRule[] = [];
  for (let k = 0; k < 2 ** n; k++) {
    const values = inp.conditions.map((_, i) => ((k >> (n - 1 - i)) & 1) === 0);
    const env: Record<string, boolean> = {};
    inp.conditions.forEach((c, i) => (env[c.letter] = values[i]!));
    full.push({ values, actions: formulas.map((f) => evaluate(f, env)), covers: [k + 1] });
  }
  const noAction = full.filter((r) => !r.actions.some(Boolean)).map((r) => r.covers[0]!);

  // Collapse: the fewest rules with "don't care" entries (−) that cover every combination exactly
  // once, each with one set of actions. Every candidate is a pattern of T, F and −; an exact-cover
  // search (at most 81 patterns for 4 conditions) keeps the smallest set, preferring big patterns.
  const patterns: DecTableRule[] = [];
  const build = (i: number, cur: (boolean | null)[]) => {
    if (i === n) {
      const covers = full.filter((r) => r.values.every((v, t) => cur[t] === null || cur[t] === v)).map((r) => r.covers[0]!);
      const acts = full[covers[0]! - 1]!.actions;
      if (covers.every((k) => full[k - 1]!.actions.every((x, t) => x === acts[t]))) patterns.push({ values: cur, actions: acts, covers });
      return;
    }
    for (const v of [null, true, false]) build(i + 1, [...cur, v]);
  };
  build(0, []);
  patterns.sort((a, b) => b.covers.length - a.covers.length);
  let best: DecTableRule[] = full;
  const search = (covered: boolean[], chosen: DecTableRule[]) => {
    if (chosen.length >= best.length) return;
    const first = covered.indexOf(false);
    if (first < 0) {
      best = chosen;
      return;
    }
    for (const p of patterns) {
      if (p.covers.includes(first + 1) && p.covers.every((k) => !covered[k - 1])) {
        const next = [...covered];
        p.covers.forEach((k) => (next[k - 1] = true));
        search(next, [...chosen, p]);
      }
    }
  };
  search(full.map(() => false), []);
  const collapsed = [...best].sort((x, y) => x.covers[0]! - y.covers[0]!);
  const merges = collapsed
    .filter((r) => r.covers.length > 1)
    .map((r) => {
      const free = inp.conditions.filter((_, i) => r.values[i] === null).map((c) => c.letter);
      return `${r.covers.map((c) => `R${c}`).join(' + ')}: the same actions whatever ${free.join(' and ')} ${free.length === 1 ? 'is' : 'are'}, so ${free.join(', ')} = −`;
    });

  const rs = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const answer = `${rs(full.length, 'rule', 'rules')} in the full table collapse to ${collapsed.length}, so ${rs(collapsed.length, 'test case covers', 'test cases cover')} every combination${
    noAction.length ? `; ${rs(noAction.length, 'rule has', 'rules have')} no action (${noAction.map((r) => `R${r}`).join(', ')})` : ''
  }.`;
  return { input: inp, full, collapsed, noAction, merges, answer };
}

/** A concrete test case for a collapsed rule: don't-cares are set to T. */
export function decTableTestCase(r: DecTableRule, inp: DecTableInput): string {
  return inp.conditions.map((c, i) => `${c.letter}=${r.values[i] === false ? 'F' : 'T'}`).join(', ');
}
