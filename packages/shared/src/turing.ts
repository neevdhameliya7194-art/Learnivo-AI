/**
 * A single-tape deterministic Turing machine, run step by step: the state, the tape with the
 * head marked, and the rule used at every move, until it halts or a step limit is reached.
 * Deterministic, no AI.
 */

export const TM_LIMITS = { maxRules: 40, maxInput: 12, maxSteps: 300, maxStates: 12 } as const;
export const TM_BLANK = '_';

export type TmMove = 'L' | 'R' | 'S';
export interface TmRule {
  state: string;
  read: string;
  next: string;
  write: string;
  move: TmMove;
  text: string;
}
export interface TuringMachine {
  start: string;
  accept: string[];
  states: string[];
  rules: TmRule[];
  /** Symbols that may be typed as input: every symbol the rules read, except the blank. */
  inputSymbols: string[];
}

const symbol = (s: string) => (s === '□' || s === 'blank' ? TM_BLANK : s);

/**
 * One rule per line: "q0 1 -> q0 0 R" means in state q0 reading 1, go to q0, write 0, move right.
 * Moves are L, R or S (stay). The blank is _. The first rule's state is the start state.
 */
export function parseTm(rulesText: string, acceptText: string): { machine?: TuringMachine; error?: string } {
  const lines = rulesText.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type the rules, one per line, like q0 1 -> q0 0 R.' };
  if (lines.length > TM_LIMITS.maxRules) return { error: `Use at most ${TM_LIMITS.maxRules} rules.` };
  const rules: TmRule[] = [];
  const states: string[] = [];
  const note = (s: string) => {
    if (!states.includes(s)) states.push(s);
  };
  for (const line of lines) {
    const parts = line.replace(/->|→|=>|,|\(|\)/g, ' ').split(/\s+/).filter(Boolean);
    if (parts.length !== 5) return { error: `"${line.slice(0, 24)}" is not a rule. Write it as state read -> state write move, like q0 1 -> q0 0 R.` };
    const [state, readRaw, next, writeRaw, moveRaw] = parts as [string, string, string, string, string];
    const [read, write] = [symbol(readRaw), symbol(writeRaw)];
    if (![state, next].every((s) => /^[A-Za-z][A-Za-z0-9_]{0,7}$/.test(s))) return { error: `State names in "${line.slice(0, 24)}" must start with a letter and be short, like q0 or halt.` };
    if (read.length !== 1 || write.length !== 1) return { error: `In "${line.slice(0, 24)}" the symbols read and written must be single characters (use _ for the blank).` };
    const move = moveRaw.toUpperCase();
    if (move !== 'L' && move !== 'R' && move !== 'S') return { error: `The move in "${line.slice(0, 24)}" must be L, R or S.` };
    if (rules.some((r) => r.state === state && r.read === read)) return { error: `There are two rules for state ${state} reading ${read}. A deterministic machine has at most one.` };
    note(state);
    note(next);
    rules.push({ state, read, next, write, move, text: `(${state}, ${read}) → (${next}, ${write}, ${move})` });
  }
  if (states.length > TM_LIMITS.maxStates) return { error: `Use at most ${TM_LIMITS.maxStates} states.` };
  const accept = acceptText.split(/[\s,;]+/).filter(Boolean);
  if (!accept.length) return { error: 'Name at least one accepting state, like qa.' };
  const unknown = accept.find((a) => !states.includes(a));
  if (unknown) return { error: `The accepting state ${unknown.slice(0, 10)} does not appear in any rule.` };
  const inputSymbols = [...new Set(rules.map((r) => r.read))].filter((s) => s !== TM_BLANK);
  return { machine: { start: rules[0]!.state, accept, states, rules, inputSymbols } };
}

export function parseTmInput(text: string, m: TuringMachine): { input?: string; error?: string } {
  const input = text.replace(/\s+/g, '');
  if (input.length > TM_LIMITS.maxInput) return { error: `Use an input of at most ${TM_LIMITS.maxInput} symbols.` };
  if (input.includes(TM_BLANK)) return { error: 'The input cannot contain the blank symbol _.' };
  const bad = [...input].find((ch) => !m.inputSymbols.includes(ch));
  if (bad) return { error: `No rule reads the symbol ${bad}, so the machine would stop on it at once. Use only ${m.inputSymbols.join(', ')}.` };
  return { input };
}

export interface TmStep {
  step: number;
  state: string;
  /** Tape with the head cell in square brackets, trimmed of outer blanks. */
  tape: string;
  /** Instantaneous description: left part, state, right part. */
  id: string;
  /** The rule applied from this configuration; null in the last one. */
  rule: string | null;
}
export interface TmRun {
  input: string;
  steps: TmStep[];
  outcome: 'accept' | 'reject' | 'limit';
  /** What is left on the tape, without outer blanks ('' when the tape is blank). */
  finalTape: string;
  finalState: string;
  moves: number;
  verdict: string;
}

export function runTm(m: TuringMachine, input: string, maxSteps: number = TM_LIMITS.maxSteps): TmRun {
  const tape = new Map<number, string>();
  [...input].forEach((ch, i) => tape.set(i, ch));
  let head = 0;
  let state = m.start;
  const cell = (i: number) => tape.get(i) ?? TM_BLANK;
  const bounds = () => {
    const used = [...tape].filter(([, v]) => v !== TM_BLANK).map(([k]) => k);
    return used.length ? [Math.min(...used), Math.max(...used)] as const : null;
  };
  const snapshot = (step: number, rule: string | null): TmStep => {
    const b = bounds();
    const lo = Math.min(head, b ? b[0] : head);
    const hi = Math.max(head, b ? b[1] : head);
    let shown = '';
    let left = '';
    let right = '';
    for (let i = lo; i <= hi; i++) {
      shown += i === head ? `[${cell(i)}]` : cell(i);
      if (i < head) left += cell(i);
      else right += cell(i);
    }
    return { step, state, tape: shown, id: `${left} ${state} ${right}`.trim(), rule };
  };
  const steps: TmStep[] = [];
  let outcome: TmRun['outcome'] = 'limit';
  let moves = 0;
  for (;;) {
    const rule = m.rules.find((r) => r.state === state && r.read === cell(head));
    // An accepting state halts the machine even if a rule could still apply.
    if (m.accept.includes(state) || !rule) {
      steps.push(snapshot(moves, null));
      outcome = m.accept.includes(state) ? 'accept' : 'reject';
      break;
    }
    if (moves >= maxSteps) {
      steps.push(snapshot(moves, null));
      break;
    }
    steps.push(snapshot(moves, rule.text));
    tape.set(head, rule.write);
    head += rule.move === 'R' ? 1 : rule.move === 'L' ? -1 : 0;
    state = rule.next;
    moves++;
  }
  const b = bounds();
  let finalTape = '';
  if (b) for (let i = b[0]; i <= b[1]; i++) finalTape += cell(i);
  const shownInput = input || 'the empty string';
  return {
    input,
    steps,
    outcome,
    finalTape,
    finalState: state,
    moves,
    verdict:
      outcome === 'accept'
        ? `Accepted: the machine halts in the accepting state ${state} after ${moves} move${moves === 1 ? '' : 's'}.`
        : outcome === 'reject'
          ? `Rejected: in state ${state} reading ${cell(head)} there is no rule, and ${state} is not an accepting state (${moves} move${moves === 1 ? '' : 's'}).`
          : `Not decided: the machine is still running after ${maxSteps} moves on ${shownInput}. It may loop for ever, or it may only need more moves; no program can tell in general.`,
  };
}
