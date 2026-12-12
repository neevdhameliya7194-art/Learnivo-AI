/**
 * Nested quantifiers over a small finite domain: the truth of ∀x∃y P(x, y) and the other orders,
 * read from the full table of P, with a witness or counterexample for every outer value and the
 * negation pushed inside. Deterministic, no AI.
 */

export const QUANT_LIMITS = { maxDomain: 8, maxAbs: 99 } as const;

export type QuantPredicate = 'lt' | 'le' | 'eq' | 'divides' | 'sumEven' | 'sumZero' | 'squareLe';
export type QuantOrder = 'AxAy' | 'AxEy' | 'ExAy' | 'ExEy' | 'AyEx' | 'EyAx';

export const QUANT_PREDICATES: Record<QuantPredicate, { text: string; negated: string; test: (x: number, y: number) => boolean }> = {
  lt: { text: 'x < y', negated: 'x ≥ y', test: (x, y) => x < y },
  le: { text: 'x ≤ y', negated: 'x > y', test: (x, y) => x <= y },
  eq: { text: 'x = y', negated: 'x ≠ y', test: (x, y) => x === y },
  divides: { text: 'x divides y', negated: 'x does not divide y', test: (x, y) => (x === 0 ? y === 0 : y % x === 0) },
  sumEven: { text: 'x + y is even', negated: 'x + y is odd', test: (x, y) => (x + y) % 2 === 0 },
  sumZero: { text: 'x + y = 0', negated: 'x + y ≠ 0', test: (x, y) => x + y === 0 },
  squareLe: { text: 'x² ≤ y', negated: 'x² > y', test: (x, y) => x * x <= y },
};

export const QUANT_ORDERS: Record<QuantOrder, { text: string; outer: 'x' | 'y'; outerAll: boolean; innerAll: boolean }> = {
  AxAy: { text: '∀x ∀y', outer: 'x', outerAll: true, innerAll: true },
  AxEy: { text: '∀x ∃y', outer: 'x', outerAll: true, innerAll: false },
  ExAy: { text: '∃x ∀y', outer: 'x', outerAll: false, innerAll: true },
  ExEy: { text: '∃x ∃y', outer: 'x', outerAll: false, innerAll: false },
  AyEx: { text: '∀y ∃x', outer: 'y', outerAll: true, innerAll: false },
  EyAx: { text: '∃y ∀x', outer: 'y', outerAll: false, innerAll: true },
};

export interface QuantInput {
  domain: number[];
  predicate: QuantPredicate;
  order: QuantOrder;
}

export interface QuantRow {
  /** The outer variable's value. */
  outer: number;
  /** Whether the inner quantified statement holds for this outer value. */
  holds: boolean;
  /** A witness (∃ true) or counterexample (∀ false) for the inner variable, if there is one. */
  inner?: number;
  note: string;
}

export interface QuantResult {
  input: QuantInput;
  /** table[i][j] = P(domain[i], domain[j]): row is x, column is y. */
  table: boolean[][];
  formula: string;
  negation: string;
  rows: QuantRow[];
  value: boolean;
  /** Index into rows of the row that decides the answer, if any. */
  decider?: number;
  answer: string;
}

export function parseQuantifier(domainText: string, predicate: QuantPredicate, order: QuantOrder): { values?: QuantInput; error?: string } {
  const parts = domainText
    .split(/[\s,{}]+/)
    .map((s) => s.trim().replace('−', '-'))
    .filter(Boolean);
  if (!parts.length) return { error: 'Type the domain: a few whole numbers such as 1 2 3 4.' };
  const domain: number[] = [];
  for (const p of parts) {
    const n = Number(p);
    if (!/^-?\d+$/.test(p) || Math.abs(n) > QUANT_LIMITS.maxAbs) return { error: `"${p}" is not a whole number from −${QUANT_LIMITS.maxAbs} to ${QUANT_LIMITS.maxAbs}.` };
    if (domain.includes(n)) return { error: `${n} appears twice. A domain is a set, so list each number once.` };
    domain.push(n);
  }
  if (domain.length > QUANT_LIMITS.maxDomain) return { error: `Use at most ${QUANT_LIMITS.maxDomain} numbers so the table fits.` };
  if (!(predicate in QUANT_PREDICATES)) return { error: 'Choose a predicate.' };
  if (!(order in QUANT_ORDERS)) return { error: 'Choose an order of quantifiers.' };
  return { values: { domain, predicate, order } };
}

const fmt = (n: number) => (n < 0 ? `−${-n}` : String(n));

export function solveQuantifier(input: QuantInput): QuantResult {
  const { domain, predicate, order } = input;
  const P = QUANT_PREDICATES[predicate];
  const O = QUANT_ORDERS[order];
  const table = domain.map((x) => domain.map((y) => P.test(x, y)));
  const innerVar = O.outer === 'x' ? 'y' : 'x';
  const at = (o: number, i: number) => (O.outer === 'x' ? table[o]![i]! : table[i]![o]!);
  const q = (all: boolean) => (all ? '∀' : '∃');
  const formula = `${O.text} (${P.text})`;
  const negation = `${q(!O.outerAll)}${O.outer} ${q(!O.innerAll)}${innerVar} (${P.negated})`;
  const sub = (o: number) => P.text.replace(new RegExp(`\\b${O.outer}\\b`), domain[o]! < 0 ? `(${fmt(domain[o]!)})` : fmt(domain[o]!));

  const rows: QuantRow[] = domain.map((ov, o) => {
    const hits = domain.map((_, i) => at(o, i));
    const holds = O.innerAll ? hits.every(Boolean) : hits.some(Boolean);
    const k = O.innerAll ? hits.indexOf(false) : hits.indexOf(true);
    const inner = k >= 0 ? domain[k] : undefined;
    const lead = `${O.outer} = ${fmt(ov)}: ${q(O.innerAll)}${innerVar} (${sub(o)})`;
    const note = O.innerAll
      ? holds
        ? `${lead} is true: it holds for every ${innerVar}.`
        : `${lead} is false: ${innerVar} = ${fmt(inner!)} is a counterexample.`
      : holds
        ? `${lead} is true: ${innerVar} = ${fmt(inner!)} is a witness.`
        : `${lead} is false: no ${innerVar} works.`;
    return { outer: ov, holds, ...(inner !== undefined ? { inner } : {}), note };
  });

  const value = O.outerAll ? rows.every((r) => r.holds) : rows.some((r) => r.holds);
  const d = O.outerAll ? rows.findIndex((r) => !r.holds) : rows.findIndex((r) => r.holds);
  const decider = d >= 0 ? d : undefined;
  const on = `{${domain.map(fmt).join(', ')}}`;
  let why: string;
  if (O.outerAll) why = value ? `every ${O.outer} passes its inner test` : `${O.outer} = ${fmt(rows[d]!.outer)} fails its inner test`;
  else why = value ? `${O.outer} = ${fmt(rows[d]!.outer)} passes its inner test` : `no ${O.outer} passes its inner test`;
  const answer = `${formula} is ${value ? 'true' : 'false'} on ${on}: ${why}.`;
  return { input, table, formula, negation, rows, value, ...(decider !== undefined ? { decider } : {}), answer };
}
