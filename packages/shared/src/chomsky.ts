/**
 * Chomsky hierarchy: which type (0 to 3) a grammar is, judged rule by rule, and a shortest
 * derivation of a word found by breadth-first search. Capital letters are variables, every other
 * character is a terminal. Deterministic, no AI.
 */

export const CHOMSKY_LIMITS = { maxRules: 16, maxSide: 8, maxWord: 9, maxForms: 40000 } as const;

export type ChomskyType = 0 | 1 | 2 | 3;
export const CHOMSKY_TYPES: { type: ChomskyType; name: string; machine: string; example: string }[] = [
  { type: 3, name: 'Regular', machine: 'finite automaton', example: 'a*b*' },
  { type: 2, name: 'Context-free', machine: 'pushdown automaton', example: 'aⁿbⁿ' },
  { type: 1, name: 'Context-sensitive', machine: 'linear bounded automaton', example: 'aⁿbⁿcⁿ' },
  { type: 0, name: 'Unrestricted', machine: 'Turing machine', example: 'halting programs' },
];

export interface ChomskyRule {
  left: string;
  /** '' is ε. */
  right: string;
}

export interface ChomskyInput {
  rules: ChomskyRule[];
  start: string;
  /** '' derives the empty word; null skips the derivation. */
  word: string | null;
}

export interface ChomskyJudged extends ChomskyRule {
  /** The highest type this rule allows on its own. */
  type: ChomskyType;
  /** For type 3 rules with a variable on the right; 'any' fits both kinds. */
  side: 'right' | 'left' | 'any' | null;
  why: string;
}

export interface ChomskyResult {
  input: ChomskyInput;
  rules: ChomskyJudged[];
  type: ChomskyType;
  /** Rules that keep the grammar from being one type higher. */
  blockers: string[];
  reason: string;
  /** Forms from the start variable to the word, or null when it was not found or not asked. */
  derivation: { form: string; rule: string | null; at: number }[] | null;
  /** true: derived, false: impossible, null: the search was cut short or not asked. */
  derives: boolean | null;
  wordLine: string;
  answer: string;
}

const isVar = (ch: string) => ch >= 'A' && ch <= 'Z';
const hasVar = (t: string) => [...t].some(isVar);
export const showForm = (t: string): string => t || 'ε';
export const showChomskyRule = (r: ChomskyRule): string => `${r.left} → ${showForm(r.right)}`;

export function parseChomsky(f: { rules: string; word: string }): { values?: ChomskyInput; error?: string } {
  const lines = f.rules
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type at least one rule, like S -> aSb | ε.' };
  const rules: ChomskyRule[] = [];
  for (const line of lines) {
    const parts = line.split(/->|→/);
    if (parts.length !== 2) return { error: `“${line}” should have one arrow, like S -> aSb.` };
    const left = parts[0]!.replace(/\s+/g, '');
    if (!left || !hasVar(left)) return { error: `The left side of “${line}” needs at least one capital letter (a variable).` };
    for (const alt of parts[1]!.split('|')) {
      const text = alt.replace(/\s+/g, '');
      if (!text) return { error: `“${line}” has an empty alternative. Type ε or eps for the empty word.` };
      const right = /^(ε|eps)$/.test(text) ? '' : text;
      if (/[^A-Za-z0-9()+*#$]/.test(left + right)) return { error: `“${line}” may use only letters, digits and ( ) + * # $. Write ε alone.` };
      if (left.length > CHOMSKY_LIMITS.maxSide || right.length > CHOMSKY_LIMITS.maxSide) return { error: `Each side of a rule may have at most ${CHOMSKY_LIMITS.maxSide} symbols.` };
      if (!rules.some((r) => r.left === left && r.right === right)) rules.push({ left, right });
    }
  }
  if (rules.length > CHOMSKY_LIMITS.maxRules) return { error: `Use at most ${CHOMSKY_LIMITS.maxRules} rules, counting every alternative.` };
  const start = rules[0]!.left;
  if (start.length !== 1) return { error: 'The first rule must start with the start variable alone, like S -> aSBC.' };
  const w = f.word.trim();
  if (!w) return { values: { rules, start, word: null } };
  const word = /^(ε|eps)$/.test(w) ? '' : w;
  if (/[^a-z0-9()+*#$]/.test(word)) return { error: 'The word to derive may have only terminals, so no capital letters or spaces.' };
  if (word.length > CHOMSKY_LIMITS.maxWord) return { error: `The word may have at most ${CHOMSKY_LIMITS.maxWord} symbols.` };
  return { values: { rules, start, word } };
}

function judge(rule: ChomskyRule, start: string, startOnRight: boolean): ChomskyJudged {
  const { left, right } = rule;
  if (left.length === 1) {
    const vars = [...right].filter(isVar).length;
    if (vars === 0) return { ...rule, type: 3, side: 'any', why: right ? 'one variable gives terminals only' : 'one variable gives the empty word' };
    if (vars === 1 && right.length === 1) return { ...rule, type: 3, side: 'any', why: 'one variable gives one variable' };
    if (vars === 1 && isVar(right[right.length - 1]!)) return { ...rule, type: 3, side: 'right', why: 'the only variable is at the right end' };
    if (vars === 1 && isVar(right[0]!)) return { ...rule, type: 3, side: 'left', why: 'the only variable is at the left end' };
    return { ...rule, type: 2, side: null, why: vars === 1 ? 'a single variable on the left, but the one on the right is in the middle' : `a single variable on the left, but ${vars} variables on the right` };
  }
  if (right.length >= left.length) return { ...rule, type: 1, side: null, why: `${left.length} symbols on the left, and the right side is not shorter` };
  return { ...rule, type: 0, side: null, why: right ? `the right side is shorter (${right.length} < ${left.length})` : `${left.length} symbols are erased` };
}

/** Breadth-first search for a shortest derivation. */
function derive(rules: ChomskyRule[], start: string, word: string, contextFree: boolean): { path: ChomskyResult['derivation']; sure: boolean } {
  const shrinks = rules.some((r) => r.right.length < r.left.length);
  const room = shrinks ? word.length + 6 : Math.max(1, word.length);
  const seen = new Map<string, { from: string | null; rule: ChomskyRule | null; at: number }>([[start, { from: null, rule: null, at: 0 }]]);
  const queue = [start];
  let sure = true;
  for (let q = 0; q < queue.length; q++) {
    const form = queue[q]!;
    if (form === word) {
      const path: NonNullable<ChomskyResult['derivation']> = [];
      for (let f: string | null = form; f !== null; ) {
        const step: { from: string | null; rule: ChomskyRule | null; at: number } = seen.get(f)!;
        path.unshift({ form: f, rule: step.rule ? showChomskyRule(step.rule) : null, at: step.at });
        f = step.from;
      }
      return { path, sure: true };
    }
    const first = [...form].findIndex(isVar);
    if (first < 0) continue;
    for (const rule of rules) {
      for (let at = contextFree ? first : form.indexOf(rule.left); at >= 0; at = contextFree ? -1 : form.indexOf(rule.left, at + 1)) {
        if (contextFree && form[at] !== rule.left) break;
        const next = form.slice(0, at) + rule.right + form.slice(at + rule.left.length);
        if (seen.has(next)) continue;
        if (contextFree) {
          // Terminals never go away again, so they must fit the word.
          const v = [...next].findIndex(isVar);
          const done = v < 0 ? next : next.slice(0, v);
          if (!word.startsWith(done) || [...next].filter((ch) => !isVar(ch)).length > word.length) continue;
        }
        if (next.length > room) {
          if (shrinks) sure = false;
          continue;
        }
        if (seen.size >= CHOMSKY_LIMITS.maxForms) return { path: null, sure: false };
        seen.set(next, { from: form, rule, at });
        queue.push(next);
      }
    }
  }
  return { path: null, sure };
}

export function solveChomsky(input: ChomskyInput): ChomskyResult {
  const { start, word } = input;
  const startOnRight = input.rules.some((r) => r.right.includes(start));
  const rules = input.rules.map((r) => judge(r, start, startOnRight));
  const lowest = Math.min(...rules.map((r) => r.type)) as ChomskyType;
  const erasing = rules.filter((r) => r.left.length === 1 && !r.right && (r.left !== start || startOnRight));
  const [rightish, leftish] = [rules.filter((r) => r.side === 'right'), rules.filter((r) => r.side === 'left')];
  let type = lowest;
  let blockers: string[] = [];
  let reason: string;
  if (lowest === 3 && rightish.length && leftish.length) {
    type = 2;
    blockers = [showChomskyRule(rightish[0]!), showChomskyRule(leftish[0]!)];
    reason = `Every rule is linear, but ${blockers[0]} has its variable at the right end and ${blockers[1]} at the left end. A regular grammar must keep to one side.`;
  } else if (lowest === 3) {
    reason = leftish.length ? 'Every rule has one variable on the left and at most one on the right, always at the left end: a left-linear grammar.' : rightish.length ? 'Every rule has one variable on the left and at most one on the right, always at the right end: a right-linear grammar.' : 'Every rule has one variable on the left and no variable next to a terminal on the right, so it is both left-linear and right-linear.';
  } else if (lowest === 1 && erasing.length) {
    type = 0;
    blockers = erasing.map(showChomskyRule);
    reason = `No other rule makes a form shorter, but ${blockers.join(' and ')} does. In a context-sensitive grammar only the start variable may give ε, and then it may not appear on any right side.`;
  } else {
    blockers = rules.filter((r) => r.type === lowest).map(showChomskyRule);
    const named = blockers.length > 2 ? `${blockers.slice(0, 2).join(', ')} and ${blockers.length - 2} more` : blockers.join(' and ');
    reason = lowest === 2 ? `Every left side is a single variable. ${named} ${blockers.length === 1 ? 'is' : 'are'} not linear at one end, so it is not regular.` : lowest === 1 ? `No rule makes a form shorter, but ${named} ${blockers.length === 1 ? 'has' : 'have'} more than one symbol on the left, so it is not context-free.` : `${named} ${blockers.length === 1 ? 'makes' : 'make'} a form shorter, which a context-sensitive grammar may not do.`;
  }
  let derivation: ChomskyResult['derivation'] = null;
  let derives: boolean | null = null;
  let wordLine = 'Type a word to see how the grammar makes it.';
  if (word !== null) {
    const found = derive(input.rules, start, word, input.rules.every((r) => r.left.length === 1));
    derivation = found.path;
    derives = found.path ? true : found.sure ? false : null;
    const steps = derivation ? derivation.length - 1 : 0;
    wordLine = derives ? `${showForm(word)} is made in ${steps} ${steps === 1 ? 'step' : 'steps'}; no derivation is shorter.` : derives === false ? `${showForm(word)} cannot be made: every possible form was tried.` : `${showForm(word)} was not found, but the search had to stop, so this proves nothing.`;
  }
  const info = CHOMSKY_TYPES.find((t) => t.type === type)!;
  return { input, rules, type, blockers, reason, derivation, derives, wordLine, answer: `Type ${type}: ${info.name.toLowerCase()} grammar.` };
}
