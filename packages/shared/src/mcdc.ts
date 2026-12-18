/**
 * Modified condition/decision coverage (MC/DC) of one decision, such as a & (b | c).
 * Each condition must be shown to affect the outcome on its own: two tests that differ only in
 * that condition and give different outcomes (a unique-cause independence pair). The lab lists
 * every pair from the truth table, finds a smallest test set that covers a pair for every
 * condition (searching sets in increasing size, so it is truly minimal), and measures a test set
 * the student types: decision, condition and MC/DC coverage. Rows are numbered from 0 in binary
 * order with the first condition as the most significant bit (1 = true). Deterministic, no AI.
 */
import { evaluate, parseFormula, showFormula, type Formula } from './proplogic';

export const MCDC_LIMITS = { maxConditions: 4, maxTests: 16 } as const;

export interface McdcInput {
  text: string;
  formula: Formula;
  conditions: string[];
  /** Row numbers of the student's tests (may be empty). */
  tests: number[];
}

export interface McdcPair {
  /** Row with the condition false, row with it true. */
  rows: [number, number];
}

export interface McdcResult {
  input: McdcInput;
  shown: string;
  /** Outcome of each row, row r = binary r. */
  outcomes: boolean[];
  /** Independence pairs for each condition (same order as conditions). */
  pairs: McdcPair[][];
  /** Conditions with no unique-cause pair: they never decide the outcome alone. */
  noPair: string[];
  /** A smallest set of rows giving MC/DC for every condition that has a pair. */
  minimal: number[];
  /** For the student's tests: */
  decision: boolean;
  condition: boolean;
  /** Conditions shown independent by the student's tests, and the pair used. */
  covered: { name: string; pair: [number, number] | null }[];
  mcdc: boolean;
  answer: string;
  yours: string;
}

/** A row as a bit string in condition order, e.g. 101. */
export function mcdcBits(row: number, n: number): string {
  return row.toString(2).padStart(n, '0');
}

const envOf = (row: number, conditions: readonly string[]) => Object.fromEntries(conditions.map((c, i) => [c, ((row >> (conditions.length - 1 - i)) & 1) === 1]));

export function parseMcdc(exprText: string, testsText: string): { values?: McdcInput; error?: string } {
  if (!exprText.trim()) return { error: 'Type a decision, such as a & (b | c).' };
  const p = parseFormula(exprText);
  if (!p.formula) return { error: p.error };
  const conditions = p.variables!;
  if (!conditions.length) return { error: 'The decision needs at least one condition letter, such as a.' };
  if (conditions.length > MCDC_LIMITS.maxConditions) return { error: `Use at most ${MCDC_LIMITS.maxConditions} different conditions, so the truth table stays readable.` };
  const words = testsText
    .split(/[\s,;]+/)
    .map((w) => w.trim().toUpperCase())
    .filter(Boolean);
  if (words.length > MCDC_LIMITS.maxTests) return { error: `Use at most ${MCDC_LIMITS.maxTests} tests.` };
  const tests: number[] = [];
  for (const w of words) {
    if (!/^[01TF]+$/.test(w)) return { error: `"${w.slice(0, 10)}" is not a test. Write each test as ${conditions.length} digits, 1 for true and 0 for false, in the order ${conditions.join(', ')}.` };
    if (w.length !== conditions.length) return { error: `"${w}" has ${w.length} digit${w.length === 1 ? '' : 's'}, but there ${conditions.length === 1 ? 'is 1 condition' : `are ${conditions.length} conditions`} (${conditions.join(', ')}).` };
    const row = parseInt(w.replace(/T/g, '1').replace(/F/g, '0'), 2);
    if (!tests.includes(row)) tests.push(row);
  }
  return { values: { text: exprText.trim(), formula: p.formula, conditions, tests } };
}

/** Independence pairs of each condition inside a set of rows. */
function pairsWithin(rows: readonly number[], outcomes: readonly boolean[], n: number): ([number, number] | null)[] {
  const set = new Set(rows);
  return Array.from({ length: n }, (_, i) => {
    const bit = 1 << (n - 1 - i);
    for (const r of [...rows].sort((x, y) => x - y)) if (!(r & bit) && set.has(r | bit) && outcomes[r] !== outcomes[r | bit]) return [r, r | bit] as [number, number];
    return null;
  });
}

export function solveMcdc(input: McdcInput): McdcResult {
  const { formula, conditions, tests } = input;
  const n = conditions.length;
  const total = 2 ** n;
  const outcomes = Array.from({ length: total }, (_, r) => evaluate(formula, envOf(r, conditions)));
  const pairs: McdcPair[][] = conditions.map((_, i) => {
    const bit = 1 << (n - 1 - i);
    const out: McdcPair[] = [];
    for (let r = 0; r < total; r++) if (!(r & bit) && outcomes[r] !== outcomes[r | bit]) out.push({ rows: [r, r | bit] });
    return out;
  });
  const noPair = conditions.filter((_, i) => pairs[i]!.length === 0);
  const need = conditions.map((_, i) => pairs[i]!.length > 0);
  // Smallest set: try every subset of size k = 2, 3, … in order; the first that works is minimal.
  let minimal: number[] = [];
  if (need.some(Boolean)) {
    const rowsAll = Array.from({ length: total }, (_, r) => r);
    const found = (k: number): number[] | null => {
      const pick: number[] = [];
      const go = (start: number): number[] | null => {
        if (pick.length === k) {
          const got = pairsWithin(pick, outcomes, n);
          return need.every((nd, i) => !nd || got[i]) ? pick.slice() : null;
        }
        for (let r = start; r < total; r++) {
          pick.push(rowsAll[r]!);
          const ok = go(r + 1);
          pick.pop();
          if (ok) return ok;
        }
        return null;
      };
      return go(0);
    };
    for (let k = 2; k <= total && !minimal.length; k++) minimal = found(k) ?? [];
  }
  const decision = tests.some((r) => outcomes[r]) && tests.some((r) => !outcomes[r]);
  const condition = conditions.every((_, i) => {
    const bit = 1 << (n - 1 - i);
    return tests.some((r) => r & bit) && tests.some((r) => !(r & bit));
  });
  const got = pairsWithin(tests, outcomes, n);
  const covered = conditions.map((name, i) => ({ name, pair: got[i]! }));
  const mcdc = tests.length > 0 && need.every((nd, i) => !nd || got[i]);
  const shown = showFormula(formula);
  const bits = (r: number) => mcdcBits(r, n);
  const answer = !minimal.length
    ? `${shown} never changes its outcome, so no condition can be shown to matter: there is nothing for MC/DC to cover.`
    : `${shown} needs at least ${minimal.length} tests for MC/DC, for example ${minimal.map(bits).join(', ')} (order ${conditions.join(', ')}).${noPair.length ? ` ${noPair.join(', ')} never decide${noPair.length === 1 ? 's' : ''} the outcome alone, so the decision can be simplified.` : ''}`;
  const yes = covered.filter((c) => c.pair).map((c) => c.name);
  const yours = !tests.length
    ? 'Type some tests to measure their coverage.'
    : `Your ${tests.length} test${tests.length === 1 ? '' : 's'}: decision coverage ${decision ? 'yes' : 'no'}, condition coverage ${condition ? 'yes' : 'no'}, MC/DC ${mcdc ? (noPair.length ? 'yes, for every condition that can decide it' : 'yes') : 'no'}${yes.length ? ` (independence shown for ${yes.join(', ')})` : ' (no condition shown to matter on its own)'}.`;
  return { input, shown, outcomes, pairs, noPair, minimal, decision, condition, covered, mcdc, answer, yours };
}
