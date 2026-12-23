import { type Automaton, epsClosure, EPSILON, parseAutomaton, showSetOf } from './automata';

/**
 * Brzozowski's way to the smallest DFA: reverse, make deterministic, reverse, make deterministic.
 *   reverse        turn every arrow round; the old accepting states are the starts, the old start accepts
 *   deterministic  subset construction, only the sets that can be reached (the empty set counts too)
 * After the first half the machine accepts exactly the reversed words. A deterministic machine in
 * which every state can be reached gives the smallest DFA when it is reversed and made deterministic
 * once more. Deterministic, no AI.
 */

export const BRZO_LIMITS = { states: 8, alphabet: 3, sets: 16, word: 20 } as const;

export interface BrzoMachine {
  states: string[];
  starts: string[];
  accept: string[];
  alphabet: string[];
  /** Arrows, one for each state, symbol (or ε) and target. */
  edges: { from: string; sym: string; to: string }[];
}

export interface BrzoSubset {
  name: string;
  members: string[];
  /** Name of the next set for each symbol of the alphabet. */
  next: string[];
  accepting: boolean;
}

export interface BrzoStage {
  title: string;
  note: string;
  machine: BrzoMachine;
  /** For the two deterministic stages: which states of the stage before each state stands for. */
  sets: BrzoSubset[] | null;
}

export interface BrzoInput {
  automaton: Automaton;
  word: string[];
}

export interface BrzoResult {
  input: BrzoInput;
  stages: BrzoStage[];
  /** States of the DFA for the reversed words, and of the smallest DFA. */
  reversed: number;
  minimal: number;
  wordLine: string;
  accepted: boolean;
  answer: string;
}

function toMachine(a: Automaton): BrzoMachine {
  const edges = a.states.flatMap((from) => [...a.alphabet, EPSILON].flatMap((sym) => (a.delta[from]?.[sym] ?? []).map((to) => ({ from, sym, to }))));
  return { states: a.states, starts: [a.start], accept: a.accept, alphabet: a.alphabet, edges };
}

export function brzoReverse(m: BrzoMachine): BrzoMachine {
  return { ...m, starts: m.accept, accept: m.starts, edges: m.edges.map((e) => ({ from: e.to, sym: e.sym, to: e.from })) };
}

const plain = (m: BrzoMachine): Automaton => {
  const delta: Automaton['delta'] = {};
  for (const e of m.edges) ((delta[e.from] ??= {})[e.sym] ??= []).push(e.to);
  return { states: m.states, alphabet: m.alphabet, start: m.states[0]!, accept: m.accept, delta };
};

/** Subset construction from all start states at once; null when more than `limit` sets turn up. */
export function brzoSubsets(m: BrzoMachine, name: (i: number) => string, limit: number): { machine: BrzoMachine; sets: BrzoSubset[] } | null {
  const a = plain(m);
  const key = (xs: string[]) => xs.join(' ');
  const found = [epsClosure(a, m.starts)];
  const index = new Map([[key(found[0]!), 0]]);
  const moves: number[][] = [];
  for (let i = 0; i < found.length; i++) {
    moves.push(
      m.alphabet.map((sym) => {
        const next = epsClosure(a, [...new Set(found[i]!.flatMap((s) => a.delta[s]?.[sym] ?? []))]);
        const k = index.get(key(next));
        if (k !== undefined) return k;
        found.push(next);
        index.set(key(next), found.length - 1);
        return found.length - 1;
      }),
    );
    if (found.length > limit) return null;
  }
  const sets = found.map((members, i): BrzoSubset => ({ name: name(i), members, next: moves[i]!.map(name), accepting: members.some((s) => m.accept.includes(s)) }));
  const machine: BrzoMachine = {
    states: sets.map((s) => s.name),
    starts: [name(0)],
    accept: sets.filter((s) => s.accepting).map((s) => s.name),
    alphabet: m.alphabet,
    edges: sets.flatMap((s) => s.next.map((to, k) => ({ from: s.name, sym: m.alphabet[k]!, to }))),
  };
  return { machine, sets };
}

const digit = (i: number) => String(i + 1);
const letter = (i: number) => String.fromCharCode(65 + i);

export function parseBrzo(text: string, wordText: string): { values?: BrzoInput; error?: string } {
  const p = parseAutomaton(text.replace(/;/g, '\n'));
  if (!p.automaton) return { error: p.error };
  const a = p.automaton;
  if (a.states.length > BRZO_LIMITS.states) return { error: `Use at most ${BRZO_LIMITS.states} states here.` };
  if (a.alphabet.length > BRZO_LIMITS.alphabet) return { error: `Use at most ${BRZO_LIMITS.alphabet} input symbols here.` };
  if (a.alphabet.some((x) => x.length > 1)) return { error: 'Use input symbols of one character, such as 0, 1 or a.' };
  const t = wordText.trim();
  const word = t === 'ε' ? [] : [...t.replace(/\s+/g, '')];
  if (word.length > BRZO_LIMITS.word) return { error: `The test word can have at most ${BRZO_LIMITS.word} symbols.` };
  const bad = word.find((x) => !a.alphabet.includes(x));
  if (bad !== undefined) return { error: `"${bad}" in the test word is not an input symbol of the machine.` };
  const first = brzoSubsets(brzoReverse(toMachine(a)), digit, BRZO_LIMITS.sets);
  if (!first || !brzoSubsets(brzoReverse(first.machine), letter, BRZO_LIMITS.sets)) return { error: `This machine needs more than ${BRZO_LIMITS.sets} sets of states on the way, which is too many to show.` };
  return { values: { automaton: a, word } };
}

function walk(m: BrzoMachine, word: string[]): string[] {
  const path = [m.starts[0]!];
  for (const x of word) path.push(m.edges.find((e) => e.from === path.at(-1) && e.sym === x)!.to);
  return path;
}

export function solveBrzo(input: BrzoInput): BrzoResult {
  const { automaton: a, word } = input;
  const s0 = toMachine(a);
  const s1 = brzoReverse(s0);
  const d1 = brzoSubsets(s1, digit, Infinity)!;
  const s3 = brzoReverse(d1.machine);
  const d2 = brzoSubsets(s3, letter, Infinity)!;
  const count = (n: number) => `${n} ${n === 1 ? 'state' : 'states'}`;
  const starts = (m: BrzoMachine) => (m.starts.length ? `It can start in ${m.starts.join(', ')}` : 'It has no start state, because nothing was accepting');
  const stages: BrzoStage[] = [
    { title: 'Your machine', note: `${count(s0.states.length)}, start ${a.start}, accepting ${showSetOf(a.accept)}.`, machine: s0, sets: null },
    { title: 'Reversed', note: `Every arrow is turned round. ${starts(s1)} and accepts in ${a.start}. It accepts your words read backwards, but it may have a choice.`, machine: s1, sets: null },
    { title: 'Made deterministic', note: `Sets of states, from the start set ${showSetOf(d1.sets[0]!.members)}: ${count(d1.sets.length)}. This DFA accepts exactly the reversed words.`, machine: d1.machine, sets: d1.sets },
    { title: 'Reversed again', note: `The arrows are turned back. ${starts(s3)} and accepts in 1. The words are the right way round again.`, machine: s3, sets: null },
    { title: 'Made deterministic again', note: `From the start set ${showSetOf(d2.sets[0]!.members)}: ${count(d2.sets.length)}. This is the smallest DFA for the language.`, machine: d2.machine, sets: d2.sets },
  ];
  const path = walk(d2.machine, word);
  const back = walk(d1.machine, [...word].reverse());
  const accepted = d2.machine.accept.includes(path.at(-1)!);
  const show = (w: string[]) => w.join('') || 'ε';
  const wordLine = `${show(word)} goes ${path.join(' → ')} in the smallest DFA: ${accepted ? 'accepted' : 'rejected'}. Backwards, ${show([...word].reverse())} goes ${back.join(' → ')} in the DFA of stage 3: ${d1.machine.accept.includes(back.at(-1)!) ? 'accepted' : 'rejected'} too.`;
  const [n, k] = [s0.states.length, d2.sets.length];
  const answer = `The smallest DFA has ${count(k)}. Your machine has ${n}, and the DFA for the reversed words has ${d1.sets.length}.`;
  return { input, stages, reversed: d1.sets.length, minimal: k, wordLine, accepted, answer };
}
