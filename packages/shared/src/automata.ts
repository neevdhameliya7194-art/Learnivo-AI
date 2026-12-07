/**
 * Theory-of-computation lab: finite automata. Reads a DFA, NFA or ε-NFA from text, traces a
 * string through it, converts to a DFA by subset construction and minimises a DFA by partition
 * refinement, recording every step. All on the device; no AI.
 */

export const AUTOMATA_LIMITS = { states: 12, alphabet: 6, input: 40, dfaStates: 32 } as const;
export const EPSILON = 'ε';

export interface Automaton {
  states: string[];
  alphabet: string[];
  start: string;
  accept: string[];
  /** delta[state][symbol] = target states; the symbol ε holds the empty moves. */
  delta: Record<string, Record<string, string[]>>;
}

const EPS_WORDS = new Set(['ε', 'ϵ', 'λ', 'eps', 'epsilon', 'lambda']);
const NONE_WORDS = new Set(['∅', '-', '–', 'none', 'phi', 'Φ', 'φ']);
const STATE = /^[A-Za-z0-9_']+$/;
const words = (s: string) => s.split(/[\s,]+/).filter(Boolean);

export function parseAutomaton(text: string): { automaton?: Automaton; error?: string; note?: string } {
  const states: string[] = [];
  const alphabet: string[] = [];
  const delta: Record<string, Record<string, string[]>> = {};
  let start: string | null = null;
  let accept: string[] | null = null;
  let firstFrom: string | null = null;
  const need = (name: string, n: number): string | null => {
    if (!STATE.test(name)) return `Line ${n}: "${name}" is not a state name. Use letters and digits, such as q0 or A.`;
    if (!states.includes(name)) states.push(name);
    return null;
  };
  const raw = text.replace(/\r/g, '').split('\n');
  for (let i = 0; i < raw.length; i++) {
    const line = raw[i]!.trim();
    const n = i + 1;
    if (!line) continue;
    const head = /^(start|initial|accept|accepting|final|finals)\s*[:=]?\s*(.*)$/i.exec(line);
    if (head && !/(->|→)/.test(line)) {
      const names = words(head[2]!.replace(/[{}]/g, ' '));
      if (/^(start|initial)$/i.test(head[1]!)) {
        if (names.length !== 1) return { error: `Line ${n}: give exactly one start state, for example "start: q0".` };
        const e = need(names[0]!, n);
        if (e) return { error: e };
        start = names[0]!;
      } else {
        accept = [];
        for (const name of names) {
          if (NONE_WORDS.has(name)) continue;
          const e = need(name, n);
          if (e) return { error: e };
          if (!accept.includes(name)) accept.push(name);
        }
      }
      continue;
    }
    const m = /^(.*?)(->|→|=)(.*)$/.exec(line);
    if (!m) return { error: `Line ${n} is not a transition. Write one as "q0 a -> q1", or use "start: q0" and "accept: q2".` };
    const left = words(m[1]!.replace(/[()δ]/g, ' '));
    if (left.length < 2) return { error: `Line ${n}: a transition needs a state and a symbol before the arrow, as in "q0 a -> q1".` };
    const from = left[0]!;
    const e = need(from, n);
    if (e) return { error: e };
    firstFrom ??= from;
    const targets: string[] = [];
    for (const name of words(m[3]!.replace(/[{}]/g, ' '))) {
      if (NONE_WORDS.has(name)) continue;
      const err = need(name, n);
      if (err) return { error: err };
      if (!targets.includes(name)) targets.push(name);
    }
    for (const rawSym of left.slice(1)) {
      const sym = EPS_WORDS.has(rawSym) ? EPSILON : rawSym;
      if (sym !== EPSILON && !alphabet.includes(sym)) alphabet.push(sym);
      const row = (delta[from] ??= {});
      row[sym] = [...new Set([...(row[sym] ?? []), ...targets])];
    }
  }
  if (!states.length) return { error: 'Type the transitions, one per line, for example "q0 a -> q1".' };
  if (accept === null) return { error: 'Add a line with the accepting states, for example "accept: q2".' };
  if (states.length > AUTOMATA_LIMITS.states) return { error: `Use at most ${AUTOMATA_LIMITS.states} states.` };
  if (!alphabet.length) return { error: 'There is no input symbol yet. Add a transition such as "q0 a -> q1".' };
  if (alphabet.length > AUTOMATA_LIMITS.alphabet) return { error: `Use at most ${AUTOMATA_LIMITS.alphabet} input symbols.` };
  const s = start ?? firstFrom ?? states[0]!;
  const note = start === null ? `No start line, so the state of the first transition, ${s}, is taken as the start state.` : undefined;
  // Self loops on ε add nothing.
  for (const st of states) if (delta[st]?.[EPSILON]) delta[st]![EPSILON] = delta[st]![EPSILON]!.filter((t) => t !== st);
  return { automaton: { states: [s, ...states.filter((x) => x !== s)], alphabet, start: s, accept, delta }, note };
}

const targets = (a: Automaton, state: string, sym: string) => a.delta[state]?.[sym] ?? [];
const hasEps = (a: Automaton) => a.states.some((s) => targets(a, s, EPSILON).length);

export function automatonKind(a: Automaton): 'DFA' | 'NFA' | 'ε-NFA' {
  if (hasEps(a)) return 'ε-NFA';
  return a.states.every((s) => a.alphabet.every((x) => targets(a, s, x).length <= 1)) ? 'DFA' : 'NFA';
}

/** (state, symbol) pairs with no transition, for a DFA. */
export function missingMoves(a: Automaton): [string, string][] {
  const out: [string, string][] = [];
  for (const s of a.states) for (const x of a.alphabet) if (!targets(a, s, x).length) out.push([s, x]);
  return out;
}

const inOrder = (a: Automaton, set: Set<string>) => a.states.filter((s) => set.has(s));
export const showSetOf = (names: readonly string[]) => (names.length ? `{${names.join(', ')}}` : '∅');

export function epsClosure(a: Automaton, from: readonly string[]): string[] {
  const seen = new Set(from);
  const todo = [...from];
  while (todo.length) {
    const s = todo.pop()!;
    for (const t of targets(a, s, EPSILON)) {
      if (!seen.has(t)) {
        seen.add(t);
        todo.push(t);
      }
    }
  }
  return inOrder(a, seen);
}

function step(a: Automaton, from: readonly string[], sym: string): string[] {
  const moved = new Set<string>();
  for (const s of from) for (const t of targets(a, s, sym)) moved.add(t);
  return epsClosure(a, [...moved]);
}

/** One row per state: marker and name, then the targets under each symbol (and ε when used). */
export function transitionTable(a: Automaton): { header: string[]; rows: string[][] } {
  const cols = hasEps(a) ? [...a.alphabet, EPSILON] : a.alphabet;
  const nfa = automatonKind(a) !== 'DFA';
  return {
    header: ['State', ...cols],
    rows: a.states.map((s) => [
      `${s === a.start ? '→' : ''}${a.accept.includes(s) ? '*' : ''}${s}`,
      ...cols.map((x) => {
        const t = targets(a, s, x);
        return t.length ? (nfa ? showSetOf(t) : t[0]!) : '–';
      }),
    ]),
  };
}

export function inputString(a: Automaton, text: string): { symbols?: string[]; error?: string } {
  const t = text.trim();
  if (!t || EPS_WORDS.has(t)) return { symbols: [] };
  let symbols: string[];
  if (/\s/.test(t)) symbols = t.split(/\s+/);
  else {
    const byLength = [...a.alphabet].sort((x, y) => y.length - x.length);
    symbols = [];
    for (let i = 0; i < t.length; ) {
      const sym = byLength.find((x) => t.startsWith(x, i)) ?? t[i]!;
      symbols.push(sym);
      i += sym.length;
    }
  }
  if (symbols.length > AUTOMATA_LIMITS.input) return { error: `Use at most ${AUTOMATA_LIMITS.input} input symbols.` };
  const bad = symbols.find((s) => !a.alphabet.includes(s));
  if (bad !== undefined) return { error: `"${bad}" is not in the alphabet {${a.alphabet.join(', ')}}.` };
  return { symbols };
}

export interface RunResult {
  accepted: boolean;
  /** The set of possible states before any input, then after each symbol. */
  rows: { read: string; states: string[] }[];
  message: string;
}

export function runAutomaton(a: Automaton, symbols: readonly string[]): RunResult {
  let current = epsClosure(a, [a.start]);
  const rows = [{ read: 'start', states: current }];
  for (let i = 0; i < symbols.length; i++) {
    current = step(a, current, symbols[i]!);
    rows.push({ read: symbols[i]!, states: current });
    if (!current.length) {
      const left = symbols.length - i - 1;
      return { accepted: false, rows, message: `Rejected: there is no move on ${symbols[i]} from here, so the machine is stuck${left ? ` with ${left} symbol${left === 1 ? '' : 's'} unread` : ''}.` };
    }
  }
  const hit = current.filter((s) => a.accept.includes(s));
  const single = current.length === 1;
  return hit.length
    ? { accepted: true, rows, message: single ? `Accepted: the machine ends in ${hit[0]}, an accepting state.` : `Accepted: the machine can end in ${hit.join(', ')}, which ${hit.length === 1 ? 'is' : 'are'} accepting.` }
    : { accepted: false, rows, message: single ? `Rejected: the machine ends in ${current[0]}, which is not an accepting state.` : `Rejected: none of the states it can end in (${current.join(', ')}) is accepting.` };
}

export interface SubsetResult {
  dfa: Automaton;
  /** DFA state name → the NFA states it stands for. */
  legend: { name: string; members: string[] }[];
  steps: string[];
}

const letter = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : `S${i}`);

/** Subset construction (with ε-closures). The DFA's states are named A, B, C, … in the order they are found. */
export function toDfa(a: Automaton): { result?: SubsetResult; error?: string } {
  const key = (set: readonly string[]) => set.join('\u0000');
  const first = epsClosure(a, [a.start]);
  const sets: string[][] = [first];
  const index = new Map<string, number>([[key(first), 0]]);
  const eps = hasEps(a);
  const steps = [`Start state: A = ${eps ? `ε-closure(${a.start}) = ` : ''}${showSetOf(first)}.`];
  const moves: number[][] = [];
  for (let i = 0; i < sets.length; i++) {
    moves.push([]);
    for (const x of a.alphabet) {
      const next = step(a, sets[i]!, x);
      let j = index.get(key(next));
      const isNew = j === undefined;
      if (j === undefined) {
        if (sets.length >= AUTOMATA_LIMITS.dfaStates) return { error: `The equivalent DFA has more than ${AUTOMATA_LIMITS.dfaStates} states, which is too many to show.` };
        j = sets.length;
        sets.push(next);
        index.set(key(next), j);
      }
      moves[i]!.push(j);
      steps.push(`δ(${letter(i)}, ${x}) = ${showSetOf(next)} = ${letter(j)}${isNew ? (next.length ? ' (new state)' : ' (new: the dead state, from which nothing is accepted)') : ''}.`);
    }
  }
  const names = sets.map((_, i) => letter(i));
  const delta: Automaton['delta'] = {};
  sets.forEach((_, i) => {
    delta[names[i]!] = Object.fromEntries(a.alphabet.map((x, c) => [x, [names[moves[i]![c]!]!]]));
  });
  const accept = names.filter((_, i) => sets[i]!.some((s) => a.accept.includes(s)));
  steps.push(accept.length ? `Accepting: ${accept.join(', ')}, the states that contain ${a.accept.length === 1 ? `the accepting state ${a.accept[0]}` : `one of ${a.accept.join(', ')}`}.` : 'No DFA state contains an accepting state, so the language is empty.');
  return { result: { dfa: { states: names, alphabet: a.alphabet, start: 'A', accept, delta }, legend: sets.map((members, i) => ({ name: names[i]!, members })), steps } };
}

export interface MinimiseResult {
  dfa: Automaton;
  /** The partition after each round, as text. */
  rounds: string[];
  /** Minimal-DFA state → the states merged into it. */
  blocks: { name: string; members: string[] }[];
  unreachable: string[];
  /** Name of the trap state added to make the DFA complete, if any. */
  trap: string | null;
  alreadyMinimal: boolean;
}

/** Minimises a DFA: drop unreachable states, complete it, then refine {accepting, non-accepting} until nothing splits. */
export function minimiseDfa(d: Automaton): MinimiseResult {
  const to = (s: string, x: string) => targets(d, s, x)[0];
  const reach = new Set([d.start]);
  const todo = [d.start];
  while (todo.length) {
    const s = todo.pop()!;
    for (const x of d.alphabet) {
      const t = to(s, x);
      if (t !== undefined && !reach.has(t)) {
        reach.add(t);
        todo.push(t);
      }
    }
  }
  const states = d.states.filter((s) => reach.has(s));
  const unreachable = d.states.filter((s) => !reach.has(s));
  let trap: string | null = null;
  if (states.some((s) => d.alphabet.some((x) => to(s, x) === undefined))) {
    trap = 'dead';
    while (d.states.includes(trap)) trap += "'";
    states.push(trap);
  }
  const move = (s: string, x: string) => (s === trap ? trap : (to(s, x) ?? trap!));
  const pos = new Map(states.map((s, i) => [s, i]));
  const show = (blocks: string[][]) => blocks.map((b) => `{${b.join(', ')}}`).join('  ');
  const sortBlocks = (blocks: string[][]) => blocks.sort((p, q) => pos.get(p[0]!)! - pos.get(q[0]!)!);

  let blocks = sortBlocks([states.filter((s) => d.accept.includes(s)), states.filter((s) => !d.accept.includes(s))].filter((b) => b.length));
  const rounds = [`Round 0 (accepting and non-accepting apart): ${show(blocks)}`];
  for (let round = 1; round <= states.length; round++) {
    const of = new Map<string, number>();
    blocks.forEach((b, i) => b.forEach((s) => of.set(s, i)));
    const next: string[][] = [];
    for (const b of blocks) {
      const groups = new Map<string, string[]>();
      for (const s of b) {
        const sig = d.alphabet.map((x) => of.get(move(s, x))).join(',');
        groups.set(sig, [...(groups.get(sig) ?? []), s]);
      }
      next.push(...groups.values());
    }
    sortBlocks(next);
    if (next.length === blocks.length) {
      rounds.push(`Round ${round}: no group splits, so these are the states of the minimal DFA.`);
      break;
    }
    blocks = next;
    rounds.push(`Round ${round} (split states whose moves lead to different groups): ${show(blocks)}`);
  }
  const nameOf = (b: string[]) => (b.length === 1 ? b[0]! : `{${b.join(',')}}`);
  const names = blocks.map(nameOf);
  const blockOf = new Map<string, string>();
  blocks.forEach((b, i) => b.forEach((s) => blockOf.set(s, names[i]!)));
  const delta: Automaton['delta'] = {};
  blocks.forEach((b, i) => {
    delta[names[i]!] = Object.fromEntries(d.alphabet.map((x) => [x, [blockOf.get(move(b[0]!, x))!]]));
  });
  const startName = blockOf.get(d.start)!;
  return {
    dfa: { states: [startName, ...names.filter((n) => n !== startName)], alphabet: d.alphabet, start: startName, accept: names.filter((_, i) => d.accept.includes(blocks[i]![0]!)), delta },
    rounds,
    blocks: blocks.map((members, i) => ({ name: names[i]!, members })),
    unreachable,
    trap,
    alreadyMinimal: blocks.length === states.length && !unreachable.length,
  };
}

export const AUTOMATA_EXAMPLES = [
  { label: 'NFA: ends with ab', text: 'start: q0\naccept: q2\nq0 a -> q0 q1\nq0 b -> q0\nq1 b -> q2', input: 'abab' },
  { label: 'DFA to minimise', text: 'start: A\naccept: C D E\nA 0 -> B\nA 1 -> C\nB 0 -> A\nB 1 -> D\nC 0 -> E\nC 1 -> F\nD 0 -> E\nD 1 -> F\nE 0 -> E\nE 1 -> F\nF 0 -> F\nF 1 -> F', input: '001' },
  { label: 'ε-NFA: a*b*', text: 'start: q0\naccept: q1\nq0 a -> q0\nq0 eps -> q1\nq1 b -> q1', input: 'aabb' },
] as const;
