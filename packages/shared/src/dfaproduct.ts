/**
 * Product (cross-product) construction of two DFAs A and B over the union of their alphabets.
 * A missing move goes to a dead state ∅, so both machines are complete. The product state (p, q)
 * moves on x to (δA(p, x), δB(q, x)); only states reachable from (startA, startB) are built.
 * Accepting pairs depend on the operation: A ∩ B both accept, A ∪ B either accepts, A − B only A
 * accepts, A ⊕ B exactly one accepts. The result is empty when no reachable pair accepts; A ⊕ B
 * empty means L(A) = L(B). Breadth-first search gives a shortest accepted string. No AI.
 */

import { automatonKind, parseAutomaton, type Automaton } from './automata';

export type ProductOp = 'and' | 'or' | 'minus' | 'xor';
export const PRODUCT_DEAD = '∅';
export const PRODUCT_OPS: { id: ProductOp; label: string; rule: string }[] = [
  { id: 'and', label: 'A ∩ B', rule: 'both A and B accept' },
  { id: 'or', label: 'A ∪ B', rule: 'A or B accepts' },
  { id: 'minus', label: 'A − B', rule: 'A accepts and B does not' },
  { id: 'xor', label: 'A ⊕ B', rule: 'exactly one of A and B accepts' },
];

export interface ProductInput {
  a: Automaton;
  b: Automaton;
  op: ProductOp;
  /** Symbols of a string to run, or null when none is typed. */
  test: string[] | null;
}

export interface ProductState {
  p: string;
  q: string;
  name: string;
  accept: boolean;
  /** Next state names, one per symbol of the alphabet. */
  next: string[];
  /** Shortest string reaching this state (symbols). */
  path: string[];
}

export interface ProductResult {
  input: ProductInput;
  alphabet: string[];
  /** States of A and B including ∅ when a move was missing. */
  statesA: string[];
  statesB: string[];
  states: ProductState[];
  /** Shortest accepted string, or null when the language is empty. */
  shortest: string[] | null;
  /** Run of the test string: product states visited, and whether A, B and the product accept. */
  run: { states: string[]; a: boolean; b: boolean; product: boolean } | null;
  lines: string[];
  answer: string;
}

export const showProductWord = (w: readonly string[]) => (w.length ? w.join('') : 'ε');
const pairName = (p: string, q: string) => `(${p}, ${q})`;

function complete(m: Automaton, alphabet: string[]): { states: string[]; step: (s: string, x: string) => string; accept: Set<string> } {
  let dead = false;
  const step = (s: string, x: string) => {
    if (s === PRODUCT_DEAD) return PRODUCT_DEAD;
    const t = m.delta[s]?.[x]?.[0];
    return t ?? PRODUCT_DEAD;
  };
  for (const s of m.states) for (const x of alphabet) if (step(s, x) === PRODUCT_DEAD) dead = true;
  return { states: dead ? [...m.states, PRODUCT_DEAD] : [...m.states], step, accept: new Set(m.accept) };
}

const accepts = (op: ProductOp, a: boolean, b: boolean) => (op === 'and' ? a && b : op === 'or' ? a || b : op === 'minus' ? a && !b : a !== b);

export function parseProduct(aText: string, bText: string, op: ProductOp, testText: string): { values?: ProductInput; error?: string } {
  const machines: Automaton[] = [];
  for (const [label, text] of [
    ['A', aText],
    ['B', bText],
  ] as const) {
    const p = parseAutomaton(text);
    if (!p.automaton) return { error: `Automaton ${label}: ${p.error}` };
    const kind = automatonKind(p.automaton);
    if (kind !== 'DFA') return { error: `Automaton ${label} is an ${kind}: the product construction here needs DFAs. Convert it first in the Finite automata lab.` };
    if (p.automaton.states.includes(PRODUCT_DEAD)) return { error: `Automaton ${label}: ${PRODUCT_DEAD} is kept for the dead state; rename that state.` };
    machines.push(p.automaton);
  }
  const alphabet = [...new Set([...machines[0]!.alphabet, ...machines[1]!.alphabet])];
  if (alphabet.length > 6) return { error: 'Together A and B use more than 6 input symbols.' };
  let test: string[] | null = null;
  const t = testText.trim();
  if (t) {
    const syms = t === 'ε' ? [] : alphabet.every((x) => x.length === 1) ? [...t.replace(/\s+/g, '')] : t.split(/\s+/);
    for (const x of syms) if (!alphabet.includes(x)) return { error: `The test string uses "${x}", which is not in the alphabet {${alphabet.join(', ')}}.` };
    if (syms.length > 30) return { error: 'Keep the test string to 30 symbols.' };
    test = syms;
  }
  return { values: { a: machines[0]!, b: machines[1]!, op, test } };
}

export function solveProduct(input: ProductInput): ProductResult {
  const { a, b, op, test } = input;
  const alphabet = [...new Set([...a.alphabet, ...b.alphabet])];
  const A = complete(a, alphabet);
  const B = complete(b, alphabet);
  const states: ProductState[] = [];
  const index = new Map<string, number>();
  const add = (p: string, q: string, path: string[]) => {
    const name = pairName(p, q);
    if (index.has(name)) return;
    index.set(name, states.length);
    states.push({ p, q, name, accept: accepts(op, A.accept.has(p), B.accept.has(q)), next: [], path });
  };
  add(a.start, b.start, []);
  for (let i = 0; i < states.length; i++) {
    const s = states[i]!;
    for (const x of alphabet) {
      const p = A.step(s.p, x);
      const q = B.step(s.q, x);
      add(p, q, [...s.path, x]);
      s.next.push(pairName(p, q));
    }
  }
  const first = states.find((s) => s.accept);
  const shortest = first ? first.path : null;
  let run: ProductResult['run'] = null;
  if (test) {
    let p = a.start;
    let q = b.start;
    const seen = [pairName(p, q)];
    for (const x of test) {
      p = A.step(p, x);
      q = B.step(q, x);
      seen.push(pairName(p, q));
    }
    const ra = A.accept.has(p);
    const rb = B.accept.has(q);
    run = { states: seen, a: ra, b: rb, product: accepts(op, ra, rb) };
  }
  const info = PRODUCT_OPS.find((o) => o.id === op)!;
  const total = A.states.length * B.states.length;
  const acc = states.filter((s) => s.accept);
  const lines = [
    `Alphabet {${alphabet.join(', ')}}. A has ${A.states.length} states and B has ${B.states.length}${A.states.includes(PRODUCT_DEAD) || B.states.includes(PRODUCT_DEAD) ? ` (counting the dead state ${PRODUCT_DEAD} added for missing moves)` : ''}, so there are ${A.states.length} × ${B.states.length} = ${total} possible pairs`,
    `Start at ${states[0]!.name}; breadth-first search reaches ${states.length} of the ${total} pairs`,
    `${info.label}: a pair accepts when ${info.rule}. Accepting reachable pairs: ${acc.length ? acc.map((s) => s.name).join(', ') : 'none'}`,
    shortest ? `Shortest accepted string: ${showProductWord(shortest)} (length ${shortest.length}), found by the same search` : op === 'xor' ? 'No reachable pair accepts, so no string is in exactly one language: L(A) = L(B)' : 'No reachable pair accepts, so the language is empty',
  ];
  if (run) lines.push(`Test ${showProductWord(test!)}: ${run.states.join(' → ')}; A ${run.a ? 'accepts' : 'rejects'}, B ${run.b ? 'accepts' : 'rejects'}, so ${info.label} ${run.product ? 'accepts' : 'rejects'}`);
  const answer = shortest
    ? `${info.label}: ${states.length} reachable pairs of ${total}, ${acc.length} accepting; shortest accepted string ${showProductWord(shortest)}.`
    : op === 'xor'
      ? `${info.label} accepts nothing, so A and B accept the same language (${states.length} reachable pairs checked).`
      : `${info.label} accepts nothing: no reachable pair of the ${states.length} is accepting.`;
  return { input, alphabet, statesA: A.states, statesB: B.states, states, shortest, run, lines, answer };
}
