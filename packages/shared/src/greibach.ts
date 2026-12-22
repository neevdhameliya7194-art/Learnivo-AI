/**
 * Greibach normal form: every body is one terminal followed by variables only. The variables are
 * taken in the order written. Going down the list, a body may not start with an earlier variable and direct
 * left recursion is removed without ε-rules; going back up the list, leading variables are replaced by
 * bodies that already start with a terminal. A leftmost derivation of a word then takes exactly
 * one step for each letter. Deterministic, no AI.
 */
import { formatToCnf, parseToCnf, type ToCnfRule } from './tocnf';

export const GREIBACH_LIMITS = { variables: 5, alternatives: 12, rules: 80, word: 8 } as const;

export interface GreibachInput {
  start: string;
  variables: string[];
  rules: ToCnfRule[];
  word: string;
}

export interface GreibachStage {
  title: string;
  note: string;
  lines: string[];
  ruleCount: number;
}

export interface GreibachStep {
  /** The rule used, for example "S → a B". */
  rule: string;
  /** Letters already produced, then the variables still to replace. */
  done: string;
  rest: string[];
}

export interface GreibachResult {
  input: GreibachInput;
  stages: GreibachStage[];
  rules: ToCnfRule[];
  lines: string[];
  newVariables: string[];
  /** The leftmost derivation of the word, or null when the grammar does not generate it. */
  derivation: GreibachStep[] | null;
  answer: string;
}

const isVar = (s: string) => /^[A-Z]/.test(s);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

function dedupe(rules: ToCnfRule[]): ToCnfRule[] {
  const seen = new Set<string>();
  return rules.filter((r) => {
    const k = `${r.head}>${r.body.join(' ')}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** True when every body is a terminal followed by nothing but variables. */
export function isGreibach(rules: readonly ToCnfRule[]): boolean {
  return rules.every((r) => r.body.length > 0 && !isVar(r.body[0]!) && r.body.slice(1).every(isVar));
}

function convert(input: Pick<GreibachInput, 'variables' | 'rules'>): { rules: ToCnfRule[]; stages: GreibachStage[]; newVariables: string[]; tooBig: boolean } {
  let rules = input.rules.map((r) => ({ head: r.head, body: [...r.body] }));
  const vars = input.variables;
  const order = [...vars];
  const newVariables: string[] = [];
  const stages: GreibachStage[] = [];
  let tooBig = false;
  const of = (v: string) => rules.filter((r) => r.head === v);
  const show = (b: readonly string[]) => b.join(' ');
  const push = (title: string, note: string) => stages.push({ title, note, lines: formatToCnf(rules, order), ruleCount: rules.length });
  /** Replaces every rule head → B γ by head → β γ for each body β of B. */
  const substitute = (head: string, b: string) => {
    const bodies = of(b).map((r) => r.body);
    rules = dedupe(rules.flatMap((r) => (r.head === head && r.body[0] === b ? bodies.map((x) => ({ head, body: [...x, ...r.body.slice(1)] })) : [r])));
    if (rules.length > GREIBACH_LIMITS.rules) tooBig = true;
  };
  push('The grammar as given', `Take the variables in the order ${vars.join(', ')}. The aim: every body starts with a terminal, with only variables after it.`);

  vars.forEach((v, i) => {
    if (tooBig) return;
    const used: string[] = [];
    for (let j = 0; j < i && !tooBig; j++) {
      const b = vars[j]!;
      if (of(v).some((r) => r.body[0] === b)) {
        substitute(v, b);
        used.push(b);
      }
    }
    const rec = of(v).filter((r) => r.body[0] === v);
    if (used.length) push(`${v}: earlier variables out of first place`, `A body of ${v} may not start with an earlier variable, so a leading ${used.join(' and then ')} is replaced by each of its bodies.`);
    if (rec.length) {
      const nv = `${v}′`;
      const betas = of(v).filter((r) => r.body[0] !== v).map((r) => r.body);
      const alphas = rec.map((r) => r.body.slice(1));
      const at = rules.findIndex((r) => r.head === v);
      const others = rules.filter((r) => r.head !== v);
      const own = [...betas.map((x) => ({ head: v, body: x })), ...betas.map((x) => ({ head: v, body: [...x, nv] }))];
      rules = dedupe([...others.slice(0, at), ...own, ...others.slice(at), ...alphas.map((x) => ({ head: nv, body: x })), ...alphas.map((x) => ({ head: nv, body: [...x, nv] }))]);
      order.push(nv);
      newVariables.push(nv);
      if (rules.length > GREIBACH_LIMITS.rules) tooBig = true;
      push(`${v}: remove left recursion`, `${v} → ${v} α with α = ${alphas.map(show).join(' or ')}, and ${v} → β with β = ${betas.map(show).join(' or ')}. This becomes ${v} → β | β ${nv} and ${nv} → α | α ${nv}, which needs no ε-rule.`);
    }
  });

  const changed: string[] = [];
  for (let i = vars.length - 2; i >= 0 && !tooBig; i--) {
    const v = vars[i]!;
    for (let j = i + 1; j < vars.length && !tooBig; j++) {
      if (of(v).some((r) => r.body[0] === vars[j])) {
        substitute(v, vars[j]!);
        if (!changed.includes(v)) changed.push(v);
      }
    }
  }
  if (changed.length) push('Back up the list', `Every body of ${vars.at(-1)} now starts with a terminal. Going back up the list from there, leading variables are replaced in ${changed.join(', ')}.`);
  const primes: string[] = [];
  for (const nv of newVariables) {
    for (const b of vars) {
      if (!tooBig && of(nv).some((r) => r.body[0] === b)) {
        substitute(nv, b);
        if (!primes.includes(nv)) primes.push(nv);
      }
    }
  }
  if (primes.length) push('The new variables', `Leading variables in the bodies of ${primes.join(', ')} are replaced in the same way.`);
  const term = new Map<string, string>();
  for (const r of rules) for (const s of r.body.slice(1)) if (!isVar(s) && !term.has(s)) term.set(s, `T${s}`);
  if (term.size && !tooBig) {
    rules = rules.map((r) => ({ head: r.head, body: r.body.map((s, i) => (i ? (term.get(s) ?? s) : s)) }));
    for (const [t, v] of term) {
      rules.push({ head: v, body: [t] });
      order.push(v);
      newVariables.push(v);
    }
    push('Terminals after the first place', `A terminal is allowed only in first place, so later ones get a variable: ${[...term].map(([t, v]) => `${v} → ${t}`).join(', ')}.`);
  }
  if (stages.length === 1) push('Nothing to change', 'Every body already is a terminal followed by variables.');
  return { rules, stages, newVariables, tooBig };
}

export function parseGreibach(grammar: string, word: string): { values?: GreibachInput; error?: string } {
  const L = GREIBACH_LIMITS;
  const p = parseToCnf(grammar);
  if (!p.values) return { error: p.error };
  const { start, variables, rules } = p.values;
  if (variables.length > L.variables) return { error: `Use at most ${L.variables} variables.` };
  if (rules.length > L.alternatives) return { error: `Use at most ${L.alternatives} alternatives in all.` };
  const eps = rules.find((r) => !r.body.length);
  if (eps) return { error: `${eps.head} → ε is an ε-rule. Remove ε-rules first; the Chomsky normal form lab shows how.` };
  const unit = rules.find((r) => r.body.length === 1 && isVar(r.body[0]!));
  if (unit) return { error: `${unit.head} → ${unit.body[0]} is a unit rule. Remove unit rules first; the Chomsky normal form lab shows how.` };
  const gen = new Set<string>();
  for (let more = true; more; ) {
    more = false;
    for (const r of rules)
      if (!gen.has(r.head) && r.body.every((s) => !isVar(s) || gen.has(s))) {
        gen.add(r.head);
        more = true;
      }
  }
  const dead = variables.find((v) => !gen.has(v));
  if (dead) return { error: `${dead} can never become a string of terminals. Give it a rule that ends, or leave it out.` };
  const w = word.replace(/\s+/g, '');
  if (!/^[a-z0-9]+$/.test(w) || w.length > L.word) return { error: `Type a word of 1 to ${L.word} small letters or digits to derive.` };
  if (convert({ variables, rules }).tooBig) return { error: `This grammar grows past ${L.rules} rules. Try a smaller one, or write the variables in another order.` };
  return { values: { start, variables, rules, word: w } };
}

/** Depth-first leftmost derivation: each step must produce the next letter of the word. */
function derive(rules: readonly ToCnfRule[], start: string, word: string): GreibachStep[] | null {
  const dead = new Set<string>();
  const go = (i: number, stack: string[]): GreibachStep[] | null => {
    if (i === word.length) return stack.length ? null : [];
    // Every variable still needs at least one letter.
    if (!stack.length || stack.length > word.length - i) return null;
    const k = `${i}|${stack.join(' ')}`;
    if (dead.has(k)) return null;
    for (const r of rules) {
      if (r.head !== stack[0] || r.body[0] !== word[i]) continue;
      const rest = [...r.body.slice(1), ...stack.slice(1)];
      const tail = go(i + 1, rest);
      if (tail) return [{ rule: `${r.head} → ${r.body.join(' ')}`, done: word.slice(0, i + 1), rest }, ...tail];
    }
    dead.add(k);
    return null;
  };
  return go(0, [start]);
}

export function solveGreibach(input: GreibachInput): GreibachResult {
  const { rules, stages, newVariables } = convert(input);
  const derivation = derive(rules, input.start, input.word);
  const count = new Set(rules.map((r) => r.head)).size;
  const n = input.word.length;
  return {
    input,
    stages,
    rules,
    lines: stages.at(-1)!.lines,
    newVariables,
    derivation,
    answer: `Greibach normal form: ${plural(rules.length, 'rule')} over ${plural(count, 'variable')}, ${newVariables.length ? `${newVariables.length} of them new (${newVariables.join(', ')})` : 'none of them new'}. ${derivation ? `The word ${input.word} is derived in ${plural(n, 'step')}, one for each letter.` : `The grammar does not generate ${input.word}.`}`,
  };
}
