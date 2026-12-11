/**
 * Pushdown automaton: run a (possibly non-deterministic) PDA on a string by breadth-first
 * search over instantaneous descriptions (state, unread input, stack), accepting by final
 * state or by empty stack. Shows the accepting sequence of moves, or, when the string is
 * rejected, the run that read furthest. Searches are bounded, and a search that hits the
 * bound says so instead of claiming rejection. Deterministic, no AI.
 */

export const PDA_LIMITS = { maxRules: 30, maxInput: 16, maxStack: 40, maxConfigs: 20000, maxStates: 10 } as const;
export const PDA_EPS = 'ε';

export type PdaMode = 'final' | 'empty';
export const PDA_MODES: { id: PdaMode; name: string }[] = [
  { id: 'final', name: 'Accept by final state' },
  { id: 'empty', name: 'Accept by empty stack' },
];

export interface PdaRule {
  state: string;
  /** One input symbol, or ε for a move that reads nothing. */
  read: string;
  /** The stack symbol on top, which the move pops. */
  pop: string;
  next: string;
  /** Pushed in its place; the first character ends up on top. ε pushes nothing. */
  push: string;
  text: string;
}

export interface Pda {
  start: string;
  bottom: string;
  accept: string[];
  states: string[];
  rules: PdaRule[];
  mode: PdaMode;
}

export interface PdaStep {
  /** Number of the move; 0 is the start. */
  step: number;
  state: string;
  /** Unread input, ε when it is all read. */
  rest: string;
  /** Top of the stack first, ε when empty. */
  stack: string;
  /** The rule that led here (not for the start). */
  rule?: string;
}

export interface PdaResult {
  pda: Pda;
  input: string;
  outcome: 'accept' | 'reject' | 'limit';
  /** The accepting run, or the run that read the most input. */
  path: PdaStep[];
  explored: number;
  deterministic: boolean;
  answer: string;
}

const eps = (s: string) => s === 'e' || s === 'ε' || s === 'eps' || s === 'λ';
/** Words split on spaces and commas; brackets around a longer word are dropped, so (q0, a, Z) works and ( alone stays a symbol. */
const tokens = (text: string) =>
  text
    .replace(/,/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 1 ? w.replace(/^\(+/, '').replace(/\)+$/, '') || w : w))
    .filter(Boolean);
const stateOk = (s: string) => /^[A-Za-z][A-Za-z0-9_]{0,7}$/.test(s);

/** Rules like "q0 a Z -> q0 AZ", one per line or separated by ;. */
export function parsePda(rulesText: string, startStack: string, acceptText: string, mode: PdaMode): { pda?: Pda; error?: string } {
  const lines = rulesText.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type the moves, one per line, like q0 a Z -> q0 AZ.' };
  if (lines.length > PDA_LIMITS.maxRules) return { error: `Use at most ${PDA_LIMITS.maxRules} moves.` };
  const bottom = startStack.trim();
  if (bottom.length !== 1 || eps(bottom) || /\s/.test(bottom)) return { error: 'The start stack symbol must be one character, like Z.' };
  const rules: PdaRule[] = [];
  const states: string[] = [];
  const note = (s: string) => {
    if (!states.includes(s)) states.push(s);
  };
  for (const line of lines) {
    const short = line.slice(0, 28);
    const sides = line.split(/->|→|=>/);
    if (sides.length !== 2) return { error: `"${short}" is not a move. Write it as state input top -> state push, like q0 a Z -> q0 AZ.` };
    const left = tokens(sides[0]!);
    const right = tokens(sides[1]!);
    if (left.length !== 3 || right.length !== 2) return { error: `"${short}" is not a move. Write it as state input top -> state push, like q0 a Z -> q0 AZ.` };
    const [state, readRaw, pop] = left as [string, string, string];
    const [next, pushRaw] = right as [string, string];
    if (!stateOk(state) || !stateOk(next)) return { error: `State names in "${short}" must start with a letter and be short, like q0 or qf.` };
    const read = eps(readRaw) ? PDA_EPS : readRaw;
    if (read !== PDA_EPS && read.length !== 1) return { error: `In "${short}" the input symbol must be one character, or ε (type e) for a move that reads nothing.` };
    if (pop.length !== 1 || eps(pop)) return { error: `In "${short}" the stack top must be one character; every move pops exactly one symbol.` };
    const push = eps(pushRaw) ? '' : pushRaw;
    if (push.length > 4) return { error: `In "${short}" push at most 4 symbols.` };
    if (rules.some((r) => r.state === state && r.read === read && r.pop === pop && r.next === next && r.push === push)) return { error: `The move "${short}" is written twice.` };
    note(state);
    note(next);
    rules.push({ state, read, pop, next, push, text: `δ(${state}, ${read}, ${pop}) ∋ (${next}, ${push || PDA_EPS})` });
  }
  if (states.length > PDA_LIMITS.maxStates) return { error: `Use at most ${PDA_LIMITS.maxStates} states.` };
  const accept = acceptText.split(/[\s,;]+/).filter(Boolean);
  if (mode === 'final') {
    if (!accept.length) return { error: 'Name at least one final state, like qf, or choose accept by empty stack.' };
    const unknown = accept.find((a) => !states.includes(a));
    if (unknown) return { error: `The final state ${unknown.slice(0, 10)} does not appear in any move.` };
  }
  return { pda: { start: rules[0]!.state, bottom, accept: mode === 'final' ? accept : [], states, rules, mode } };
}

export function parsePdaInput(text: string, pda: Pda): { input?: string; error?: string } {
  const t = text.replace(/\s+/g, '');
  const input = eps(t) ? '' : t;
  if (input.length > PDA_LIMITS.maxInput) return { error: `Use an input of at most ${PDA_LIMITS.maxInput} symbols.` };
  const alphabet = new Set(pda.rules.map((r) => r.read).filter((x) => x !== PDA_EPS));
  const bad = [...input].find((ch) => !alphabet.has(ch));
  if (bad) return { error: `"${bad}" is not read by any move. The moves read: ${[...alphabet].join(', ') || 'nothing'}.` };
  return { input };
}

/** True when no configuration can choose between two moves. */
export function isDeterministic(pda: Pda): boolean {
  for (const a of pda.rules)
    for (const b of pda.rules) {
      if (a === b || a.state !== b.state || a.pop !== b.pop) continue;
      if (a.read === b.read || a.read === PDA_EPS || b.read === PDA_EPS) return false;
    }
  return true;
}

interface Node {
  state: string;
  pos: number;
  stack: string;
  parent: number;
  rule?: string;
}

export function runPda(pda: Pda, input: string, maxConfigs: number = PDA_LIMITS.maxConfigs): PdaResult {
  const nodes: Node[] = [{ state: pda.start, pos: 0, stack: pda.bottom, parent: -1 }];
  const seen = new Set([`${pda.start}|0|${pda.bottom}`]);
  const accepting = (n: Node) => n.pos === input.length && (pda.mode === 'final' ? pda.accept.includes(n.state) : n.stack === '');
  let found = accepting(nodes[0]!) ? 0 : -1;
  let best = 0;
  let truncated = false;
  for (let head = 0; head < nodes.length && found < 0; head++) {
    const n = nodes[head]!;
    if (n.pos > nodes[best]!.pos) best = head;
    if (n.stack === '') continue;
    const top = n.stack[0]!;
    for (const r of pda.rules) {
      if (r.state !== n.state || r.pop !== top) continue;
      const reads = r.read === PDA_EPS ? 0 : 1;
      if (reads && input[n.pos] !== r.read) continue;
      const stack = r.push + n.stack.slice(1);
      if (stack.length > PDA_LIMITS.maxStack) {
        truncated = true;
        continue;
      }
      const pos = n.pos + reads;
      const key = `${r.next}|${pos}|${stack}`;
      if (seen.has(key)) continue;
      if (nodes.length >= maxConfigs) {
        truncated = true;
        break;
      }
      seen.add(key);
      nodes.push({ state: r.next, pos, stack, parent: head, rule: r.text });
      if (accepting(nodes[nodes.length - 1]!)) {
        found = nodes.length - 1;
        break;
      }
    }
  }
  const end = found >= 0 ? found : best;
  const chain: Node[] = [];
  for (let i = end; i >= 0; i = nodes[i]!.parent) chain.unshift(nodes[i]!);
  const path: PdaStep[] = chain.map((n, i) => ({ step: i, state: n.state, rest: input.slice(n.pos) || PDA_EPS, stack: n.stack || PDA_EPS, ...(n.rule ? { rule: n.rule } : {}) }));
  const outcome: PdaResult['outcome'] = found >= 0 ? 'accept' : truncated ? 'limit' : 'reject';
  const shown = input ? `"${input}"` : 'The empty string';
  const moves = path.length - 1;
  const how = pda.mode === 'final' ? 'in a final state' : 'with an empty stack';
  const answer =
    outcome === 'accept'
      ? `${shown} is accepted: ${moves} move${moves === 1 ? ' ends' : 's end'} ${how} with all the input read.`
      : outcome === 'reject'
        ? `${shown} is rejected: none of the ${nodes.length} reachable configurations ends ${how} with all the input read.`
        : `No accepting run found within the limits (${nodes.length} configurations, stack up to ${PDA_LIMITS.maxStack}), so the answer is not certain.`;
  return { pda, input, outcome, path, explored: nodes.length, deterministic: isDeterministic(pda), answer };
}
