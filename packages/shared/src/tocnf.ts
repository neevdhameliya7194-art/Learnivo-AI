/**
 * Converting a context-free grammar to Chomsky normal form, stage by stage: a new start symbol,
 * removing ε-rules (nullable variables), removing unit rules (unit pairs), removing useless symbols
 * (non-generating, then unreachable), giving each terminal in a long body its own variable, and
 * breaking bodies longer than two into chains of two. Deterministic, no AI.
 */

export const TOCNF_LIMITS = { variables: 8, alternatives: 16, body: 5 } as const;

export interface ToCnfRule {
  head: string;
  /** Empty for an ε-rule. */
  body: string[];
}

export interface ToCnfInput {
  start: string;
  /** Variables in the order they were first written. */
  variables: string[];
  rules: ToCnfRule[];
}

export interface ToCnfStage {
  key: 'given' | 'start' | 'eps' | 'unit' | 'useless' | 'term' | 'bin';
  title: string;
  /** What this stage did, in a sentence or two. */
  note: string;
  /** The grammar after this stage, one line per variable. */
  lines: string[];
  ruleCount: number;
}

export interface ToCnfResult {
  input: ToCnfInput;
  stages: ToCnfStage[];
  nullable: string[];
  /** Unit pairs (A, B) with A ≠ B, shown as "A ⇒ B". */
  unitPairs: string[];
  /** Variables dropped as non-generating or unreachable. */
  removed: string[];
  newVariables: string[];
  /** True when the grammar generates no string at all. */
  empty: boolean;
  /** True when the empty string is in the language (kept as start → ε). */
  acceptsEmpty: boolean;
  start: string;
  rules: ToCnfRule[];
  ruleCount: number;
  variableCount: number;
  answer: string;
}

const EPS_WORDS = /^(ε|ϵ|eps|epsilon|λ|#)$/i;

/** One rule per line (or separated by ;): "S -> aSb | AB | ε". Capital letters are variables; small letters and digits are terminals. */
export function parseToCnf(text: string): { values?: ToCnfInput; error?: string } {
  const lines = text.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type the grammar, one rule per line, like S -> aSb | ε.' };
  const variables: string[] = [];
  const rules: ToCnfRule[] = [];
  for (const line of lines) {
    const m = /^([A-Z])\s*(?:->|→|::=)\s*(.*)$/.exec(line);
    if (!m) return { error: `"${line.slice(0, 20)}" is not a rule. Write each rule as A -> aB | b, with one capital letter on the left.` };
    const head = m[1]!;
    if (!variables.includes(head)) variables.push(head);
    for (const raw of m[2]!.split('|')) {
      const alt = raw.replace(/\s+/g, '');
      if (!alt) return { error: `A rule for ${head} has an empty alternative. Write ε (or eps) for the empty string.` };
      let body: string[];
      if (EPS_WORDS.test(alt)) body = [];
      else {
        const bad = [...alt].find((ch) => !/[A-Za-z0-9]/.test(ch));
        if (bad) return { error: `${bad} in ${head} -> ${alt.slice(0, 12)} is not a grammar symbol. Use capital letters for variables and small letters or digits for terminals.` };
        body = [...alt];
      }
      if (body.length > TOCNF_LIMITS.body) return { error: `${head} -> ${alt.slice(0, 12)} is too long. Use bodies of at most ${TOCNF_LIMITS.body} symbols.` };
      if (!rules.some((r) => r.head === head && r.body.join(' ') === body.join(' '))) rules.push({ head, body });
    }
  }
  if (variables.length > TOCNF_LIMITS.variables) return { error: `Use at most ${TOCNF_LIMITS.variables} variables.` };
  if (rules.length > TOCNF_LIMITS.alternatives) return { error: `Use at most ${TOCNF_LIMITS.alternatives} alternatives in all.` };
  const missing = rules.flatMap((r) => r.body).find((s) => /^[A-Z]$/.test(s) && !variables.includes(s));
  if (missing) return { error: `${missing} is used on the right of a rule but has no rule of its own.` };
  return { values: { start: variables[0]!, variables, rules } };
}

/** Variables (given and new) start with a capital letter; terminals are small letters or digits. */
const isVar = (s: string) => /^[A-Z]/.test(s);
const key = (r: ToCnfRule) => `${r.head}>${r.body.join(' ')}`;

function addRule(list: ToCnfRule[], r: ToCnfRule) {
  if (!list.some((x) => key(x) === key(r))) list.push(r);
}

/** The grammar as text, one line per variable, variables in the given order. */
export function formatToCnf(rules: readonly ToCnfRule[], order: readonly string[]): string[] {
  const spaced = order.some((v) => v.length > 1);
  const show = (b: readonly string[]) => (b.length ? b.join(spaced ? ' ' : '') : 'ε');
  return order.filter((v) => rules.some((r) => r.head === v)).map((v) => `${v} → ${rules.filter((r) => r.head === v).map((r) => show(r.body)).join(' | ')}`);
}

export function solveToCnf(input: ToCnfInput): ToCnfResult {
  let order = [...input.variables];
  let start = input.start;
  let rules: ToCnfRule[] = input.rules.map((r) => ({ head: r.head, body: [...r.body] }));
  const stages: ToCnfStage[] = [];
  const push = (k: ToCnfStage['key'], title: string, note: string) => {
    order = order.filter((v) => rules.some((r) => r.head === v));
    stages.push({ key: k, title, note, lines: formatToCnf(rules, order), ruleCount: rules.length });
  };
  const newVariables: string[] = [];
  const fresh = (base: string) => {
    let name = base;
    while (order.includes(name) || newVariables.includes(name)) name += '′';
    newVariables.push(name);
    return name;
  };
  push('given', 'The grammar as given', `Start symbol ${start}. ${rules.length} rule${rules.length === 1 ? '' : 's'} over ${order.length} variable${order.length === 1 ? '' : 's'}.`);

  // 1. A new start symbol, so the start never appears on the right of a rule.
  if (rules.some((r) => r.body.includes(start))) {
    const s0 = fresh(`${start}0`);
    rules = [{ head: s0, body: [start] }, ...rules];
    order = [s0, ...order];
    start = s0;
    push('start', 'New start symbol', `${input.start} appears on the right of a rule, so a new start symbol ${s0} → ${input.start} is added. Now the start symbol never appears on a right side.`);
  } else {
    push('start', 'New start symbol', `${start} never appears on the right of a rule, so no new start symbol is needed.`);
  }

  // 2. ε-rules: find the nullable variables, then add every way of leaving them out.
  const nullable = new Set<string>();
  for (let changed = true; changed; ) {
    changed = false;
    for (const r of rules) if (!nullable.has(r.head) && r.body.every((s) => nullable.has(s))) {
      nullable.add(r.head);
      changed = true;
    }
  }
  const nullList = order.filter((v) => nullable.has(v));
  if (nullList.length) {
    const next: ToCnfRule[] = [];
    for (const r of rules) {
      const spots = r.body.map((s, i) => (nullable.has(s) ? i : -1)).filter((i) => i >= 0);
      for (let mask = 0; mask < 1 << spots.length; mask++) {
        const drop = new Set(spots.filter((_, j) => mask & (1 << j)));
        const body = r.body.filter((_, i) => !drop.has(i));
        if (body.length) addRule(next, { head: r.head, body });
      }
    }
    if (nullable.has(start)) addRule(next, { head: start, body: [] });
    rules = next;
    push(
      'eps',
      'Remove ε-rules',
      `Nullable variables (they can derive ε): ${nullList.join(', ')}. Every rule gets a copy for each way of leaving nullable symbols out, and the ε-rules are dropped${nullable.has(start) ? `, except ${start} → ε because the empty string is in the language` : ''}.`,
    );
  } else {
    push('eps', 'Remove ε-rules', 'No variable can derive ε, so there are no ε-rules to remove.');
  }

  // 3. Unit rules A → B: replace them using the unit pairs.
  const unitOf = (r: ToCnfRule) => r.body.length === 1 && isVar(r.body[0]!);
  const pairs: [string, string][] = [];
  for (const a of order) {
    const reach = [a];
    for (let i = 0; i < reach.length; i++) for (const r of rules) if (r.head === reach[i] && unitOf(r) && !reach.includes(r.body[0]!)) reach.push(r.body[0]!);
    for (const b of reach) pairs.push([a, b]);
  }
  const unitPairs = pairs.filter(([a, b]) => a !== b).map(([a, b]) => `${a} ⇒ ${b}`);
  if (rules.some(unitOf)) {
    const next: ToCnfRule[] = [];
    for (const [a, b] of pairs) for (const r of rules) if (r.head === b && !unitOf(r)) addRule(next, { head: a, body: r.body });
    rules = next;
    push(
      'unit',
      'Remove unit rules',
      unitPairs.length
        ? `Unit pairs: ${unitPairs.join(', ')}. Each unit rule X → Y is dropped and X gets every non-unit body of Y.`
        : 'The only unit rules were of the form A → A, which change nothing, so they are dropped.',
    );
  } else {
    push('unit', 'Remove unit rules', 'There are no unit rules (A → B with B a single variable).');
  }

  // 4. Useless symbols: first non-generating, then unreachable.
  const gen = new Set<string>();
  for (let changed = true; changed; ) {
    changed = false;
    for (const r of rules) if (!gen.has(r.head) && r.body.every((s) => !isVar(s) || gen.has(s))) {
      gen.add(r.head);
      changed = true;
    }
  }
  // A variable whose only rule was ε has no rules left but may still appear in bodies.
  const seen = [...order, ...input.variables.filter((v) => !order.includes(v) && rules.some((r) => r.body.includes(v)))];
  const nonGen = seen.filter((v) => !gen.has(v));
  let empty = false;
  const removed: string[] = [];
  if (!gen.has(start)) {
    empty = true;
    rules = [];
    removed.push(...seen);
    push('useless', 'Remove useless symbols', `The start symbol ${start} cannot derive any string of terminals, so the language is empty and every rule is useless.`);
  } else {
    rules = rules.filter((r) => gen.has(r.head) && r.body.every((s) => !isVar(s) || gen.has(s)));
    const reach = [start];
    for (let i = 0; i < reach.length; i++) for (const r of rules) if (r.head === reach[i]) for (const s of r.body) if (isVar(s) && !reach.includes(s)) reach.push(s);
    const unreach = order.filter((v) => gen.has(v) && !reach.includes(v));
    rules = rules.filter((r) => reach.includes(r.head));
    removed.push(...nonGen, ...unreach);
    const parts = [
      nonGen.length ? `${nonGen.join(', ')} ${nonGen.length === 1 ? 'derives' : 'derive'} no string of terminals (non-generating)` : '',
      unreach.length ? `${unreach.join(', ')} cannot be reached from ${start} (unreachable)` : '',
    ].filter(Boolean);
    push('useless', 'Remove useless symbols', parts.length ? `${parts.join('; ')}. Every rule that uses ${removed.length === 1 ? 'it' : 'them'} is dropped.` : 'Every variable is generating and reachable from the start symbol, so nothing is removed.');
  }

  // 5. Terminals inside bodies of length two or more get their own variable.
  const termVar = new Map<string, string>();
    for (const r of rules) if (r.body.length >= 2) for (const s of r.body) if (!isVar(s) && !termVar.has(s)) termVar.set(s, fresh(`T${s}`));
  if (termVar.size) {
    rules = rules.map((r) => (r.body.length >= 2 ? { head: r.head, body: r.body.map((s) => termVar.get(s) ?? s) } : r));
    for (const [t, v] of termVar) {
      rules.push({ head: v, body: [t] });
      order.push(v);
    }
    push('term', 'Terminals into variables', `Each terminal in a body of two or more symbols is replaced by a new variable: ${[...termVar].map(([t, v]) => `${v} → ${t}`).join(', ')}.`);
  } else {
    push('term', 'Terminals into variables', 'No body of two or more symbols contains a terminal, so no new variables are needed.');
  }

  // 6. Bodies longer than two become chains of two; equal tails share a variable.
  const tailVar = new Map<string, string>();
  let made = 0;
  const longOnes = rules.filter((r) => r.body.length > 2).length;
  if (longOnes) {
    const next: ToCnfRule[] = [];
    const extra: ToCnfRule[] = [];
    const tail = (body: string[]): string => {
      const k = body.join(' ');
      const have = tailVar.get(k);
      if (have) return have;
      made++;
      const v = fresh(`X${made}`);
      tailVar.set(k, v);
      // Listed before its own tail, so X1, X2, X3 read top to bottom.
      const rule: ToCnfRule = { head: v, body };
      extra.push(rule);
      if (body.length > 2) rule.body = [body[0]!, tail(body.slice(1))];
      return v;
    };
    for (const r of rules) next.push(r.body.length > 2 ? { head: r.head, body: [r.body[0]!, tail(r.body.slice(1))] } : r);
    rules = [...next, ...extra];
    order.push(...extra.map((r) => r.head));
    push('bin', 'Break long bodies', `${longOnes} rule${longOnes === 1 ? ' has' : 's have'} more than two variables on the right. Each A → B1 B2 … Bk becomes A → B1 Y with Y → B2 … Bk, repeated until every body has two variables (${tailVar.size} new variable${tailVar.size === 1 ? '' : 's'}; equal tails share one).`);
  } else {
    push('bin', 'Break long bodies', 'Every body already has at most two symbols, so the grammar is now in Chomsky normal form.');
  }

  const acceptsEmpty = rules.some((r) => r.head === start && r.body.length === 0);
  const variableCount = new Set(rules.map((r) => r.head)).size;
  const answer = empty
    ? 'The grammar generates no strings, so its Chomsky normal form has no rules.'
    : `Chomsky normal form: ${rules.length} rule${rules.length === 1 ? '' : 's'} over ${variableCount} variable${variableCount === 1 ? '' : 's'}, ${newVariables.length ? `${newVariables.length} of them new (${newVariables.join(', ')})` : 'none of them new'}${acceptsEmpty ? `; ${start} → ε keeps the empty string` : ''}.`;
  return { input, stages, nullable: nullList, unitPairs, removed, newVariables, empty, acceptsEmpty, start, rules, ruleCount: rules.length, variableCount, answer };
}

/** True when every rule is A → BC, A → a, or start → ε with the start symbol on no right side. */
export function isChomskyNormalForm(start: string, rules: readonly ToCnfRule[]): boolean {
  return rules.every((r) => {
    if (r.body.length === 0) return r.head === start && !rules.some((x) => x.body.includes(start));
    if (r.body.length === 1) return !isVar(r.body[0]!);
    return r.body.length === 2 && isVar(r.body[0]!) && isVar(r.body[1]!);
  });
}
