/**
 * Regular expression straight to a DFA (the followpos method of the "dragon book"): the syntax
 * tree of (r)# with a position for every leaf, nullable, firstpos and lastpos for every node,
 * followpos for every position, and the DFA whose states are sets of positions. No AI.
 */
import { minimiseDfa, type Automaton } from './automata';
import { parseRegex } from './regexlab';

export const FOLLOWPOS_LIMITS = { positions: 12, alphabet: 4, states: 16 } as const;

type Tree = { kind: 'sym'; ch: string } | { kind: 'eps' } | { kind: 'cat'; a: Tree; b: Tree } | { kind: 'alt'; a: Tree; b: Tree } | { kind: 'star'; a: Tree };

export interface FollowNode {
  id: number;
  /** A symbol, #, ε, or the operator ·, | or *. */
  label: string;
  /** Position number of a leaf, or null. */
  position: number | null;
  children: number[];
  depth: number;
  nullable: boolean;
  first: number[];
  last: number[];
  /** What this node does, in words. */
  note: string;
}

export interface FollowposResult {
  regex: string;
  /** Children before parents; the last node is the root. */
  nodes: FollowNode[];
  /** Symbol at positions 1, 2, …; the last is #. */
  symbols: string[];
  /** followpos of positions 1, 2, … */
  follow: number[][];
  alphabet: string[];
  states: { name: string; positions: number[]; accepting: boolean; moves: string[] }[];
  lines: string[];
  /** States of the smallest DFA for the same language, dead state included when there is one. */
  minimal: number;
  answer: string;
}

export const showPositions = (xs: readonly number[]): string => (xs.length ? `{${xs.join(', ')}}` : '∅');
const union = (a: readonly number[], b: readonly number[]) => [...new Set([...a, ...b])].sort((x, y) => x - y);

function leaves(t: Tree): string[] {
  if (t.kind === 'sym') return [t.ch];
  if (t.kind === 'eps') return [];
  return t.kind === 'star' ? leaves(t.a) : [...leaves(t.a), ...leaves(t.b)];
}

export function parseFollowpos(text: string): { values?: { regex: string }; error?: string } {
  const p = parseRegex(text);
  if (!p.regex) return { error: p.error };
  const L = FOLLOWPOS_LIMITS;
  const symbols = leaves(p.tree as Tree);
  if (!symbols.length) return { error: 'Use at least one letter or digit, such as a*b.' };
  if (symbols.length >= L.positions) return { error: `Use at most ${L.positions - 1} symbols, so that the tree stays readable.` };
  if (new Set(symbols).size > L.alphabet) return { error: `Use at most ${L.alphabet} different symbols.` };
  const states = build(p.tree as Tree, p.regex).states.length;
  if (states > L.states) return { error: `This DFA has more than ${L.states} states, which is too many to show. Try a shorter expression.` };
  return { values: { regex: p.regex } };
}

function build(tree: Tree, regex: string): Omit<FollowposResult, 'lines' | 'minimal' | 'answer'> {
  const nodes: FollowNode[] = [];
  const symbols: string[] = [];
  const follow: number[][] = [];
  const S = showPositions;
  const add = (n: Omit<FollowNode, 'id'>) => nodes.push({ id: nodes.length, ...n }) - 1;
  const visit = (t: Tree, depth: number): number => {
    if (t.kind === 'eps') return add({ label: 'ε', position: null, children: [], depth, nullable: true, first: [], last: [], note: 'ε matches the empty string: nullable, with empty firstpos and lastpos.' });
    if (t.kind === 'sym') {
      const p = symbols.push(t.ch);
      follow.push([]);
      return add({ label: t.ch, position: p, children: [], depth, nullable: false, first: [p], last: [p], note: `Leaf ${t.ch} is position ${p}: not nullable, firstpos = lastpos = {${p}}.` });
    }
    if (t.kind === 'star') {
      const i = visit(t.a, depth + 1);
      const a = nodes[i]!;
      a.last.forEach((p) => (follow[p - 1] = union(follow[p - 1]!, a.first)));
      return add({ label: '*', position: null, children: [i], depth, nullable: true, first: a.first, last: a.last, note: `Star: always nullable, firstpos ${S(a.first)}, lastpos ${S(a.last)}.${a.last.length ? ` It can go round again, so ${S(a.first)} joins followpos of ${a.last.join(', ')}.` : ''}` });
    }
    const [i, j] = [visit(t.a, depth + 1), visit(t.b, depth + 1)];
    const [a, b] = [nodes[i]!, nodes[j]!];
    if (t.kind === 'alt') {
      const [first, last] = [union(a.first, b.first), union(a.last, b.last)];
      const nullable = a.nullable || b.nullable;
      return add({ label: '|', position: null, children: [i, j], depth, nullable, first, last, note: `Or: ${nullable ? 'nullable, because a side is' : 'not nullable, as neither side is'}. firstpos ${S(first)} and lastpos ${S(last)} join both sides.` });
    }
    a.last.forEach((p) => (follow[p - 1] = union(follow[p - 1]!, b.first)));
    const first = a.nullable ? union(a.first, b.first) : a.first;
    const last = b.nullable ? union(a.last, b.last) : b.last;
    const nullable = a.nullable && b.nullable;
    return add({
      label: '·',
      position: null,
      children: [i, j],
      depth,
      nullable,
      first,
      last,
      note: `Concatenation: ${nullable ? 'nullable, as both sides are' : 'not nullable'}. firstpos ${S(first)}${a.nullable ? ' (left is nullable, so both sides count)' : ' (from the left)'}, lastpos ${S(last)}${b.nullable ? ' (right is nullable, so both sides count)' : ' (from the right)'}.${a.last.length && b.first.length ? ` ${S(b.first)} joins followpos of ${a.last.join(', ')}.` : ''}`,
    });
  };
  // The end marker # is one more leaf, joined on by a concatenation.
  visit({ kind: 'cat', a: tree, b: { kind: 'sym', ch: '#' } }, 0);
  const alphabet = [...new Set(symbols.slice(0, -1))].sort();
  const sets: number[][] = [nodes[nodes.length - 1]!.first];
  const moves: string[][] = [];
  const name = (i: number) => String.fromCharCode(65 + i);
  for (let i = 0; i < sets.length && sets.length <= FOLLOWPOS_LIMITS.states; i++) {
    moves.push(
      alphabet.map((x) => {
        const to = sets[i]!.filter((p) => symbols[p - 1] === x).reduce<number[]>((s, p) => union(s, follow[p - 1]!), []);
        let j = sets.findIndex((s) => s.join() === to.join());
        if (j < 0) j = sets.push(to) - 1;
        return name(j);
      }),
    );
  }
  const states = sets.map((positions, i) => ({ name: name(i), positions, accepting: positions.includes(symbols.length), moves: moves[i] ?? [] }));
  return { regex, nodes, symbols, follow, alphabet, states };
}

export function solveFollowpos(input: { regex: string }): FollowposResult {
  const b = build(parseRegex(input.regex).tree as Tree, input.regex);
  const { states, alphabet, symbols, follow } = b;
  const end = symbols.length;
  const dfa: Automaton = {
    states: states.map((s) => s.name),
    alphabet,
    start: 'A',
    accept: states.filter((s) => s.accepting).map((s) => s.name),
    delta: Object.fromEntries(states.map((s) => [s.name, Object.fromEntries(alphabet.map((x, k) => [x, [s.moves[k]!]]))])),
  };
  const minimal = minimiseDfa(dfa).dfa.states.length;
  const lines = [`Start state A = firstpos of the root = ${showPositions(states[0]!.positions)}.`];
  const seen = new Set(['A']);
  states.forEach((s) =>
    alphabet.forEach((x, k) => {
      const to = states.find((t) => t.name === s.moves[k])!;
      const from = s.positions.filter((p) => symbols[p - 1] === x);
      const fresh = !seen.has(to.name);
      seen.add(to.name);
      lines.push(from.length ? `${s.name} on ${x}: ${from.map((p) => `followpos(${p})`).join(' ∪ ')} = ${showPositions(to.positions)} = ${to.name}${fresh ? ', new' : ''}.` : `${s.name} on ${x}: no position holds ${x}, so go to the dead state ${to.name}.`);
    }),
  );
  lines.push(`Accepting: ${dfa.accept.join(', ')}, the states that hold position ${end}, the end marker #.`);
  const n = states.length;
  return {
    ...b,
    follow,
    lines,
    minimal,
    answer: `${input.regex} becomes a DFA with ${n} state${n === 1 ? '' : 's'}, without an NFA in between. ${minimal === n ? 'No smaller DFA exists.' : `It is not the smallest: ${minimal} state${minimal === 1 ? ' is' : 's are'} enough.`}`,
  };
}

/** Runs the finished DFA on a word. */
export function followposAccepts(r: FollowposResult, word: string): boolean {
  let at = r.states[0]!;
  for (const ch of word) {
    const k = r.alphabet.indexOf(ch);
    if (k < 0) return false;
    at = r.states.find((s) => s.name === at.moves[k])!;
  }
  return at.accepting;
}
