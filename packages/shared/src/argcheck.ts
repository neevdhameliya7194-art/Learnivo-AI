/**
 * Validity of an argument in propositional logic: premises P1 … Pn ⊢ conclusion C is valid when
 * every row of the truth table that makes all the premises true also makes C true (equivalently,
 * (P1 ∧ … ∧ Pn) → C is a tautology). A row with every premise true and C false is a
 * counterexample. If no row makes all the premises true, the premises are inconsistent and the
 * argument is valid but vacuous. Common forms are named: the rules of inference (modus ponens,
 * modus tollens, hypothetical and disjunctive syllogism, addition, simplification, conjunction,
 * resolution, constructive dilemma) and the two classic fallacies. Deterministic, no AI.
 */

import { assignments, evaluate, LOGIC_LIMITS, parseFormula, showFormula, type Formula } from './proplogic';

export const ARGUMENT_LIMITS = { maxPremises: 5 } as const;

export interface ArgumentInput {
  premises: Formula[];
  conclusion: Formula;
  variables: string[];
}

export interface ArgumentRow {
  values: boolean[];
  premises: boolean[];
  conclusion: boolean;
  /** Every premise true. */
  critical: boolean;
}

export interface ArgumentResult {
  input: ArgumentInput;
  rows: ArgumentRow[];
  valid: boolean;
  criticalCount: number;
  /** Rows with every premise true and the conclusion false. */
  counterexamples: number[];
  /** Named rule or fallacy whose shape the argument has, if any. */
  form: { name: string; fallacy: boolean; shape: string } | null;
  lines: string[];
  answer: string;
}

const v = (name: string): Formula => ({ kind: 'var', name });
const not = (a: Formula): Formula => ({ kind: 'not', a });
const bin = (kind: 'and' | 'or' | 'implies', a: Formula, b: Formula): Formula => ({ kind, a, b });
const [P, Q, R, S] = ['P', 'Q', 'R', 'S'].map(v) as [Formula, Formula, Formula, Formula];

/** Shapes use the metavariables P, Q, R and S, each standing for any formula. */
const FORMS: { name: string; fallacy: boolean; premises: Formula[]; conclusion: Formula }[] = [
  { name: 'modus ponens', fallacy: false, premises: [bin('implies', P, Q), P], conclusion: Q },
  { name: 'modus tollens', fallacy: false, premises: [bin('implies', P, Q), not(Q)], conclusion: not(P) },
  { name: 'hypothetical syllogism', fallacy: false, premises: [bin('implies', P, Q), bin('implies', Q, R)], conclusion: bin('implies', P, R) },
  { name: 'disjunctive syllogism', fallacy: false, premises: [bin('or', P, Q), not(P)], conclusion: Q },
  { name: 'disjunctive syllogism', fallacy: false, premises: [bin('or', P, Q), not(Q)], conclusion: P },
  { name: 'resolution', fallacy: false, premises: [bin('or', P, Q), bin('or', not(P), R)], conclusion: bin('or', Q, R) },
  { name: 'constructive dilemma', fallacy: false, premises: [bin('implies', P, Q), bin('implies', R, S), bin('or', P, R)], conclusion: bin('or', Q, S) },
  { name: 'simplification', fallacy: false, premises: [bin('and', P, Q)], conclusion: P },
  { name: 'simplification', fallacy: false, premises: [bin('and', P, Q)], conclusion: Q },
  { name: 'conjunction', fallacy: false, premises: [P, Q], conclusion: bin('and', P, Q) },
  { name: 'addition', fallacy: false, premises: [P], conclusion: bin('or', P, Q) },
  { name: 'affirming the consequent', fallacy: true, premises: [bin('implies', P, Q), Q], conclusion: P },
  { name: 'denying the antecedent', fallacy: true, premises: [bin('implies', P, Q), not(P)], conclusion: not(Q) },
];

function match(pat: Formula, f: Formula, bind: Map<string, string>): boolean {
  if (pat.kind === 'var' && /^[PQRS]$/.test(pat.name)) {
    const key = showFormula(f);
    const had = bind.get(pat.name);
    if (had !== undefined) return had === key;
    bind.set(pat.name, key);
    return true;
  }
  if (pat.kind !== f.kind) return false;
  if (pat.kind === 'not' && f.kind === 'not') return match(pat.a, f.a, bind);
  if (pat.kind === 'var' || pat.kind === 'const' || pat.kind === 'not') return false;
  if (f.kind === 'var' || f.kind === 'const' || f.kind === 'not') return false;
  return match(pat.a, f.a, bind) && match(pat.b, f.b, bind);
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

function findForm(premises: Formula[], conclusion: Formula): ArgumentResult['form'] {
  for (const form of FORMS) {
    if (form.premises.length !== premises.length) continue;
    for (const order of permutations(premises)) {
      const bind = new Map<string, string>();
      if (form.premises.every((p, i) => match(p, order[i]!, bind)) && match(form.conclusion, conclusion, bind)) {
        return { name: form.name, fallacy: form.fallacy, shape: `${form.premises.map(showFormula).join(', ')} ⊢ ${showFormula(form.conclusion)}` };
      }
    }
  }
  return null;
}

export function parseArgument(premisesText: string, conclusionText: string): { values?: ArgumentInput; error?: string } {
  const lines = premisesText
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the premises, one per line, such as p -> q.' };
  if (lines.length > ARGUMENT_LIMITS.maxPremises) return { error: `Use at most ${ARGUMENT_LIMITS.maxPremises} premises.` };
  const premises: Formula[] = [];
  const vars = new Set<string>();
  for (const [i, line] of lines.entries()) {
    const p = parseFormula(line);
    if (!p.formula) return { error: `Premise ${i + 1}: ${p.error}` };
    premises.push(p.formula);
    for (const x of p.variables ?? []) vars.add(x);
  }
  const c = parseFormula(conclusionText.trim().replace(/^(∴|therefore|so)\s*/i, ''));
  if (!c.formula) return { error: `Conclusion: ${c.error}` };
  for (const x of c.variables ?? []) vars.add(x);
  if (vars.size > LOGIC_LIMITS.maxVariables) return { error: `Use at most ${LOGIC_LIMITS.maxVariables} different statement letters.` };
  return { values: { premises, conclusion: c.formula, variables: [...vars].sort() } };
}

const tf = (b: boolean) => (b ? 'T' : 'F');

export function solveArgument(input: ArgumentInput): ArgumentResult {
  const { premises, conclusion, variables } = input;
  const rows: ArgumentRow[] = assignments(variables).map((env) => {
    const ps = premises.map((p) => evaluate(p, env));
    const critical = ps.every(Boolean);
    return { values: variables.map((x) => env[x]!), premises: ps, conclusion: evaluate(conclusion, env), critical };
  });
  const criticalCount = rows.filter((r) => r.critical).length;
  const counterexamples = rows.flatMap((r, i) => (r.critical && !r.conclusion ? [i] : []));
  const valid = counterexamples.length === 0;
  const form = findForm(premises, conclusion);
  const arg = `${premises.map(showFormula).join(', ')} ⊢ ${showFormula(conclusion)}`;
  const n = premises.length;
  const lines = [
    `Argument: ${arg}`,
    `Truth table over ${variables.join(', ')}: ${rows.length} rows. Rows with ${n === 1 ? 'the premise' : `all ${n} premises`} true (critical rows): ${criticalCount ? rows.flatMap((r, i) => (r.critical ? [i + 1] : [])).join(', ') : 'none'}`,
  ];
  if (!criticalCount) lines.push('No row makes every premise true: the premises are inconsistent, so the argument is valid but proves nothing useful');
  else if (valid) lines.push(`The conclusion is true in every critical row, so (premises) → conclusion is a tautology: valid`);
  else {
    const r = rows[counterexamples[0]!]!;
    lines.push(`Row ${counterexamples[0]! + 1} (${variables.map((x, i) => `${x} = ${tf(r.values[i]!)}`).join(', ')}) makes every premise true and the conclusion false: a counterexample${counterexamples.length > 1 ? ` (${counterexamples.length} such rows)` : ''}`);
  }
  if (form) lines.push(`Shape ${form.shape}: ${form.fallacy ? `the fallacy of ${form.name}` : `the rule of ${form.name}`}`);
  let answer: string;
  if (!criticalCount) answer = 'Valid, but only because the premises can never all be true.';
  else if (valid) answer = `Valid: the conclusion holds in ${criticalCount === 1 ? 'the only critical row' : `all ${criticalCount} critical rows`}${form && !form.fallacy ? ` (${form.name})` : ''}.`;
  else {
    const r = rows[counterexamples[0]!]!;
    answer = `Not valid: ${variables.map((x, i) => `${x} = ${tf(r.values[i]!)}`).join(', ')} makes every premise true and the conclusion false${form && form.fallacy ? ` (${form.name})` : ''}.`;
  }
  return { input, rows, valid, criticalCount, counterexamples, form, lines, answer };
}
