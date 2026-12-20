/**
 * Arden's theorem: finite automaton to regular expression by solving equations. Each state q gets
 * the equation q = Σ p·a over the arrows p —a→ q (plus ε for the start state), meaning "the strings
 * that lead from the start to q". An equation of the form R = Q + RP with ε not in P has the unique
 * solution R = QP*. The states are solved one at a time and each solution is substituted into every
 * other equation (Gauss–Jordan elimination), until every state is a plain expression; the answer is
 * the sum over the accepting states. The result is checked against the automaton on every short
 * string. Deterministic, no AI.
 */
import { EPSILON, parseAutomaton, runAutomaton, type Automaton } from './automata';
import { elimReMatches, showElimRe, type ElimRe } from './stateelim';

export const ARDEN_LIMITS = { states: 5, checkStrings: 4000 } as const;

const EMPTY: ElimRe = { k: 'empty' };
const EPS: ElimRe = { k: 'eps' };

function alt(a: ElimRe, b: ElimRe): ElimRe {
  if (a.k === 'empty') return b;
  if (b.k === 'empty') return a;
  const parts = [...(a.k === 'alt' ? a.xs : [a]), ...(b.k === 'alt' ? b.xs : [b])];
  const seen = new Set<string>();
  let xs = parts.filter((x) => {
    const key = showElimRe(x);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (xs.some((x) => x.k === 'star')) xs = xs.filter((x) => x.k !== 'eps');
  return xs.length === 1 ? xs[0]! : { k: 'alt', xs };
}

function cat(...rs: ElimRe[]): ElimRe {
  if (rs.some((r) => r.k === 'empty')) return EMPTY;
  const xs = rs.flatMap((r) => (r.k === 'cat' ? r.xs : r.k === 'eps' ? [] : [r]));
  if (!xs.length) return EPS;
  return xs.length === 1 ? xs[0]! : { k: 'cat', xs };
}

function star(r: ElimRe): ElimRe {
  if (r.k === 'empty' || r.k === 'eps') return EPS;
  if (r.k === 'star') return r;
  return { k: 'star', x: r };
}

/** One equation: state = constant + Σ other·coefficient. */
export interface ArdenEq {
  state: string;
  constant: ElimRe;
  terms: { from: string; coef: ElimRe }[];
}

export interface ArdenStage {
  /** The state solved in this stage, or null for the starting equations. */
  solved: string | null;
  /** Arden's rule as applied, or why it was not needed. */
  arden: string;
  substitutions: string[];
  equations: ArdenEq[];
}

export interface ArdenInput {
  automaton: Automaton;
}

export interface ArdenResult {
  input: ArdenInput;
  stages: ArdenStage[];
  /** The final expression of every state. */
  solutions: { state: string; re: ElimRe; regex: string }[];
  re: ElimRe;
  regex: string;
  /** How many strings were compared with the automaton, the longest length, and whether all agreed. */
  checked: number;
  checkedLength: number;
  agrees: boolean;
  lines: string[];
  answer: string;
}

/** The right-hand side, written the way textbooks do: q = p·a + q·b + ε. */
export function showArdenRhs(eq: ArdenEq): string {
  const parts = eq.terms.map((t) => `${t.from}·${showElimRe(t.coef, 1)}`);
  if (eq.constant.k !== 'empty') parts.push(showElimRe(eq.constant));
  return parts.length ? parts.join(' + ') : '∅';
}

export const showArdenEq = (eq: ArdenEq) => `${eq.state} = ${showArdenRhs(eq)}`;

export function parseArden(text: string): { values?: ArdenInput; error?: string } {
  const p = parseAutomaton(text);
  if (!p.automaton) return { error: p.error };
  const a = p.automaton;
  if (a.states.length > ARDEN_LIMITS.states) return { error: `Use at most ${ARDEN_LIMITS.states} states here: the expressions grow very fast with more.` };
  if (a.states.some((s) => Object.keys(a.delta[s] ?? {}).includes(EPSILON) && (a.delta[s]![EPSILON] ?? []).length))
    return { error: "Arden's method here needs an automaton without ε-moves. Remove them first (the Finite automata lab shows how), or use the State elimination lab." };
  const long = a.alphabet.find((x) => [...x].length !== 1);
  if (long) return { error: `"${long}" is longer than one character. Use one-character symbols such as a, b, 0 or 1 so the expression can be read.` };
  const bad = a.alphabet.find((x) => /[()+*·εϵ∅]/.test(x));
  if (bad) return { error: `"${bad}" is used by the expressions themselves. Choose letters or digits as input symbols.` };
  return { values: { automaton: a } };
}

export function solveArden(input: ArdenInput): ArdenResult {
  const a = input.automaton;
  const eqs = new Map<string, { constant: ElimRe; coef: Map<string, ElimRe> }>();
  for (const s of a.states) eqs.set(s, { constant: s === a.start ? EPS : EMPTY, coef: new Map() });
  for (const p of a.states)
    for (const [sym, ts] of Object.entries(a.delta[p] ?? {}))
      for (const q of ts) {
        const e = eqs.get(q)!;
        e.coef.set(p, alt(e.coef.get(p) ?? EMPTY, { k: 'sym', c: sym }));
      }
  const snapshot = (): ArdenEq[] =>
    a.states.map((s) => {
      const e = eqs.get(s)!;
      return { state: s, constant: e.constant, terms: a.states.filter((p) => e.coef.has(p)).map((p) => ({ from: p, coef: e.coef.get(p)! })) };
    });
  const stages: ArdenStage[] = [{ solved: null, arden: 'One equation per state: the sum of (state before · symbol) over the arrows into it, plus ε for the start state.', substitutions: [], equations: snapshot() }];

  for (const v of a.states) {
    const e = eqs.get(v)!;
    const P = e.coef.get(v);
    let arden: string;
    if (P) {
      const before = showArdenEq(snapshot().find((x) => x.state === v)!);
      e.coef.delete(v);
      const Ps = star(P);
      e.constant = cat(e.constant, Ps);
      for (const [k, c] of e.coef) e.coef.set(k, cat(c, Ps));
      arden = `${before} has the form R = Q + RP with P = ${showElimRe(P)}, so by Arden's theorem ${v} = Q·P* = ${showArdenRhs(snapshot().find((x) => x.state === v)!)}.`;
    } else arden = `${v} does not appear on its own right-hand side, so Arden's theorem is not needed: ${showArdenEq(snapshot().find((x) => x.state === v)!)}.`;
    const substitutions: string[] = [];
    for (const y of a.states) {
      if (y === v) continue;
      const ey = eqs.get(y)!;
      const B = ey.coef.get(v);
      if (!B) continue;
      ey.coef.delete(v);
      ey.constant = alt(ey.constant, cat(e.constant, B));
      for (const [k, c] of e.coef) ey.coef.set(k, alt(ey.coef.get(k) ?? EMPTY, cat(c, B)));
      substitutions.push(`Put ${v} into ${y}: ${showArdenEq(snapshot().find((x) => x.state === y)!)}`);
    }
    stages.push({ solved: v, arden, substitutions, equations: snapshot() });
  }

  const solutions = a.states.map((s) => {
    const re = eqs.get(s)!.constant;
    return { state: s, re, regex: showElimRe(re) };
  });
  let re: ElimRe = EMPTY;
  for (const f of a.states) if (a.accept.includes(f)) re = alt(re, eqs.get(f)!.constant);
  const regex = showElimRe(re);

  // Compare with the automaton on every string up to the longest length that keeps the count small.
  const k = a.alphabet.length;
  let L = 0;
  let count = 1;
  while (k > 0 && count + k ** (L + 1) <= ARDEN_LIMITS.checkStrings && L < 12) {
    L++;
    count += k ** L;
  }
  let agrees = true;
  let checked = 0;
  const walk = (prefix: string[]) => {
    checked++;
    if (runAutomaton(a, prefix).accepted !== elimReMatches(re, prefix)) agrees = false;
    if (prefix.length < L) for (const c of a.alphabet) walk([...prefix, c]);
  };
  walk([]);

  const accepting = a.states.filter((s) => a.accept.includes(s));
  const lines = [
    `Solved in the order ${a.states.join(', ')}; after each state is solved it is substituted into every other equation.`,
    ...solutions.map((x) => `${x.state} = ${x.regex}${a.accept.includes(x.state) ? ' (accepting)' : ''}`),
    accepting.length ? `The language is the sum over the accepting state${accepting.length === 1 ? '' : 's'} ${accepting.join(', ')}.` : 'There is no accepting state, so the language is empty.',
    `Check: the expression and the automaton agree on ${agrees ? 'all' : 'not all'} ${checked} strings of length 0 to ${L}.`,
  ];
  const answer = re.k === 'empty' ? 'The automaton accepts no string at all: the expression is ∅.' : `Regular expression: ${regex}`;
  return { input, stages, solutions, re, regex, checked, checkedLength: L, agrees, lines, answer };
}

export const ARDEN_EXAMPLES = [
  { label: 'Even number of 0s', text: 'start: A\naccept: A\nA 0 -> B\nA 1 -> A\nB 0 -> A\nB 1 -> B' },
  { label: 'Ends with ab (NFA)', text: 'start: q1\naccept: q3\nq1 a -> q1 q2\nq1 b -> q1\nq2 b -> q3' },
  { label: 'Contains 01', text: 'start: A\naccept: C\nA 0 -> B\nA 1 -> A\nB 0 -> B\nB 1 -> C\nC 0 -> C\nC 1 -> C' },
  { label: 'Two accepting states', text: 'start: q1\naccept: q1 q2\nq1 a -> q1\nq1 b -> q2\nq2 a -> q3\nq2 b -> q2\nq3 a -> q3\nq3 b -> q3' },
] as const;
