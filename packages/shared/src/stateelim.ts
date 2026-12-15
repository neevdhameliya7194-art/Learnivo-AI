/**
 * Finite automaton to regular expression by state elimination: add a new start and a new final
 * state, then remove the original states one at a time, replacing every path i → k → j with
 * R(i,j) + R(i,k)·R(k,k)*·R(k,j). Works for DFAs, NFAs and ε-NFAs. The expression is simplified
 * with safe identities only (∅ and ε rules, r + r = r, (r*)* = r*), and checked against the
 * automaton on test strings. Deterministic, no AI.
 */
import { EPSILON, parseAutomaton, runAutomaton, type Automaton } from './automata';

export const STATEELIM_LIMITS = { states: 6, tests: 6, testLength: 12 } as const;

export type ElimRe = { k: 'empty' } | { k: 'eps' } | { k: 'sym'; c: string } | { k: 'alt'; xs: ElimRe[] } | { k: 'cat'; xs: ElimRe[] } | { k: 'star'; x: ElimRe };

const EMPTY: ElimRe = { k: 'empty' };
const EPS: ElimRe = { k: 'eps' };

/** Union is written +, star *, concatenation by juxtaposition, ε the empty string and ∅ the empty language. */
export function showElimRe(r: ElimRe, prec = 0): string {
  switch (r.k) {
    case 'empty':
      return '∅';
    case 'eps':
      return 'ε';
    case 'sym':
      return r.c;
    case 'alt': {
      const s = r.xs.map((x) => showElimRe(x, 0)).join(' + ');
      return prec > 0 ? `(${s})` : s;
    }
    case 'cat': {
      const s = r.xs.map((x) => showElimRe(x, 1)).join('');
      return prec > 1 ? `(${s})` : s;
    }
    case 'star':
      return `${showElimRe(r.x, 2)}*`;
  }
}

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
  // ε + r* = r*: the star already holds the empty string.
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
  if (r.k === 'alt' && r.xs.some((x) => x.k === 'eps')) {
    const rest = r.xs.filter((x) => x.k !== 'eps');
    return star(rest.length === 1 ? rest[0]! : { k: 'alt', xs: rest });
  }
  return { k: 'star', x: r };
}

/** End positions reachable by matching r from position i of the symbols. */
function ends(r: ElimRe, s: readonly string[], i: number): Set<number> {
  switch (r.k) {
    case 'empty':
      return new Set();
    case 'eps':
      return new Set([i]);
    case 'sym':
      return s[i] === r.c ? new Set([i + 1]) : new Set();
    case 'alt': {
      const out = new Set<number>();
      for (const x of r.xs) for (const e of ends(x, s, i)) out.add(e);
      return out;
    }
    case 'cat': {
      let cur = new Set([i]);
      for (const x of r.xs) {
        const next = new Set<number>();
        for (const p of cur) for (const e of ends(x, s, p)) next.add(e);
        cur = next;
        if (!cur.size) break;
      }
      return cur;
    }
    case 'star': {
      const out = new Set([i]);
      const todo = [i];
      while (todo.length) {
        const p = todo.pop()!;
        for (const e of ends(r.x, s, p)) if (!out.has(e)) {
          out.add(e);
          todo.push(e);
        }
      }
      return out;
    }
  }
}

export function elimReMatches(r: ElimRe, symbols: readonly string[]): boolean {
  return ends(r, symbols, 0).has(symbols.length);
}

export interface StateElimInput {
  automaton: Automaton;
  /** Original states in the order they are removed. */
  order: string[];
  /** Whether the order was typed (true) or chosen by the fewest-paths rule (false). */
  ordered: boolean;
  tests: string[];
}

export function parseStateElim(text: string, orderText: string, testsText: string): { values?: StateElimInput; error?: string } {
  const p = parseAutomaton(text);
  if (!p.automaton) return { error: p.error };
  const a = p.automaton;
  if (a.states.length > STATEELIM_LIMITS.states) return { error: `Use at most ${STATEELIM_LIMITS.states} states here: the expression grows very fast with more.` };
  const long = a.alphabet.find((x) => [...x].length !== 1);
  if (long) return { error: `"${long}" is longer than one character. Use one-character symbols such as a, b, 0 or 1 so the expression can be read.` };
  const bad = a.alphabet.find((x) => /[()+*εϵ∅]/.test(x));
  if (bad) return { error: `"${bad}" is used by the expression itself. Choose letters or digits as input symbols.` };
  if ((a.states.includes('S') && a.states.includes('start')) || (a.states.includes('F') && a.states.includes('final'))) return { error: 'Rename the states: S and F, or start and final, are taken by the new start and final states.' };
  const order: string[] = [];
  const words = orderText.split(/[\s,]+/).filter(Boolean);
  if (words.length) {
    for (const w of words) {
      if (!a.states.includes(w)) return { error: `"${w}" in the removal order is not a state of the automaton.` };
      if (order.includes(w)) return { error: `${w} appears twice in the removal order.` };
      order.push(w);
    }
    if (order.length !== a.states.length) return { error: `The removal order must list every state once: ${a.states.join(', ')}. Leave it empty to let the lab choose.` };
  }
  const tests = testsText.split(/[\s,]+/).filter(Boolean).map((t) => (/^(ε|ϵ|eps|λ)$/i.test(t) ? '' : t));
  if (tests.length > STATEELIM_LIMITS.tests) return { error: `Type at most ${STATEELIM_LIMITS.tests} test strings.` };
  for (const t of tests) {
    if (t.length > STATEELIM_LIMITS.testLength) return { error: `Test strings can be up to ${STATEELIM_LIMITS.testLength} symbols long.` };
    const odd = [...t].find((ch) => !a.alphabet.includes(ch));
    if (odd) return { error: `The test string "${t}" uses "${odd}", which is not an input symbol (${a.alphabet.join(', ')}).` };
  }
  return { values: { automaton: a, order, ordered: words.length > 0, tests } };
}

export interface ElimEdge {
  from: string;
  to: string;
  label: string;
}

export interface ElimStage {
  /** The state removed to reach this stage (null for the starting generalised automaton). */
  removed: string | null;
  states: string[];
  edges: ElimEdge[];
  /** One line per new or changed label. */
  changes: string[];
}

export interface StateElimResult {
  input: StateElimInput;
  startName: string;
  finalName: string;
  order: string[];
  stages: ElimStage[];
  regex: string;
  re: ElimRe;
  tests: { text: string; automaton: boolean; regex: boolean }[];
  answer: string;
}

export function solveStateElim(input: StateElimInput): StateElimResult {
  const a = input.automaton;
  const taken = new Set(a.states);
  const startName = taken.has('S') ? 'start' : 'S';
  const finalName = taken.has('F') ? 'final' : 'F';
  const names = [startName, ...a.states, finalName];
  const R = new Map<string, ElimRe>();
  const key = (i: string, j: string) => `${i}\u0000${j}`;
  const get = (i: string, j: string) => R.get(key(i, j)) ?? EMPTY;
  const put = (i: string, j: string, r: ElimRe) => {
    if (r.k === 'empty') R.delete(key(i, j));
    else R.set(key(i, j), r);
  };
  put(startName, a.start, EPS);
  for (const f of a.accept) put(f, finalName, alt(get(f, finalName), EPS));
  for (const s of a.states)
    for (const [sym, ts] of Object.entries(a.delta[s] ?? {}))
      for (const t of ts) put(s, t, alt(get(s, t), sym === EPSILON ? EPS : { k: 'sym', c: sym }));

  const alive = [...names];
  const snapshot = (removed: string | null, changes: string[]): ElimStage => ({
    removed,
    states: [...alive],
    edges: alive.flatMap((i) => alive.filter((j) => R.has(key(i, j))).map((j) => ({ from: i, to: j, label: showElimRe(get(i, j)) }))),
    changes,
  });
  const stages: ElimStage[] = [snapshot(null, [`New start ${startName} —ε→ ${a.start}; every accepting state —ε→ new final ${finalName}.`])];

  const order: string[] = [];
  const left = new Set(a.states);
  while (left.size) {
    let k: string;
    if (input.ordered) k = input.order[order.length]!;
    else {
      // Fewest paths through the state (in-edges × out-edges, not counting a self-loop); ties in the order typed.
      const cost = (s: string) => alive.filter((i) => i !== s && R.has(key(i, s))).length * alive.filter((j) => j !== s && R.has(key(s, j))).length;
      k = [...left].reduce((best, s) => (cost(s) < cost(best) ? s : best));
    }
    left.delete(k);
    order.push(k);
    const loop = star(get(k, k));
    const ins = alive.filter((i) => i !== k && R.has(key(i, k)));
    const outs = alive.filter((j) => j !== k && R.has(key(k, j)));
    const changes: string[] = [];
    for (const i of ins)
      for (const j of outs) {
        const through = cat(get(i, k), loop, get(k, j));
        const before = get(i, j);
        const after = alt(before, through);
        put(i, j, after);
        const sum = before.k === 'empty' ? showElimRe(through) : `${showElimRe(before)} + ${showElimRe(through)}`;
        changes.push(`${i} → ${k} → ${j}: ${sum}${showElimRe(after) === sum ? '' : ` = ${showElimRe(after)}`}`);
      }
    if (!changes.length) changes.push(`${k} does not have edges both into it and out of it, so removing it only deletes its own edges.`);
    for (const x of alive) {
      R.delete(key(x, k));
      R.delete(key(k, x));
    }
    alive.splice(alive.indexOf(k), 1);
    stages.push(snapshot(k, changes));
  }

  const re = get(startName, finalName);
  const regex = showElimRe(re);
  const tests = input.tests.map((t) => {
    const symbols = [...t];
    return { text: t, automaton: runAutomaton(a, symbols).accepted, regex: elimReMatches(re, symbols) };
  });
  const answer = re.k === 'empty' ? 'The automaton accepts no string at all: the expression is ∅.' : `Regular expression: ${regex}`;
  return { input, startName, finalName, order, stages, regex, re, tests, answer };
}

export const STATEELIM_EXAMPLES = [
  { label: 'Even number of 0s', text: 'start: A\naccept: A\nA 0 -> B\nA 1 -> A\nB 0 -> A\nB 1 -> B', order: '', tests: '0 00 1010 100 ε' },
  { label: 'NFA: ends with ab', text: 'start: q0\naccept: q2\nq0 a -> q0 q1\nq0 b -> q0\nq1 b -> q2', order: '', tests: 'ab aab abb babab' },
  { label: 'Contains 01', text: 'start: A\naccept: C\nA 0 -> B\nA 1 -> A\nB 0 -> B\nB 1 -> C\nC 0 -> C\nC 1 -> C', order: '', tests: '01 10 1100 0010' },
  { label: 'Order matters', text: 'start: A\naccept: A\nA 0 -> B\nA 1 -> A\nB 0 -> A\nB 1 -> B', order: 'A B', tests: '00 0110 010' },
  { label: 'ε-NFA: a*b*', text: 'start: q0\naccept: q1\nq0 a -> q0\nq0 eps -> q1\nq1 b -> q1', order: '', tests: 'aabb ba ε' },
] as const;
