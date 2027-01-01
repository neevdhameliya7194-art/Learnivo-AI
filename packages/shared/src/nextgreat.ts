/**
 * Next greater (or next smaller) element with a monotonic stack. The stack holds the places that
 * still wait for an answer. A new number answers every waiting number on top that is smaller (or
 * greater) than it; those are popped, and then the new place is pushed. Each place is pushed once
 * and popped at most once, so there are at most 2n − 1 comparisons. Deterministic, no AI.
 */

export const NEXTGREAT_LIMITS = { min: 2, max: 14, value: 999 } as const;

export interface NextGreatInput {
  list: number[];
  find: 'greater' | 'smaller';
}

export interface NextGreatFields {
  list: string;
  find: 'greater' | 'smaller';
}

export interface NextGreatStep {
  /** The place being read, or the length of the list for the last step. */
  at: number;
  popped: number[];
  /** Places on the stack after this step, bottom first. */
  stack: number[];
  comparisons: number;
  note: string;
}

export interface NextGreatResult {
  input: NextGreatInput;
  steps: NextGreatStep[];
  /** Place of the answer for each number, or −1. */
  next: number[];
  comparisons: number;
  /** Comparisons when every number looks to its right until it finds its answer. */
  scan: number;
  deepest: number;
  answer: string;
}

export const NEXTGREAT_EXAMPLES: { label: string; fields: NextGreatFields }[] = [
  { label: 'Warmer day', fields: { list: '31 28 26 29 33 30 35 32', find: 'greater' } },
  { label: 'Falling list', fields: { list: '9 8 7 6 5 4 3 10', find: 'greater' } },
  { label: 'Next smaller', fields: { list: '4 7 5 5 8 2 6 1', find: 'smaller' } },
];

export function parseNextGreat(f: NextGreatFields): { values?: NextGreatInput; error?: string } {
  const words = f.list.split(/[\s,;]+/).filter(Boolean);
  for (const w of words) if (!/^\d{1,3}$/.test(w) || Number(w) < 1) return { error: `"${w}" is not a whole number from 1 to ${NEXTGREAT_LIMITS.value}.` };
  if (words.length < NEXTGREAT_LIMITS.min || words.length > NEXTGREAT_LIMITS.max) return { error: `Type ${NEXTGREAT_LIMITS.min} to ${NEXTGREAT_LIMITS.max} numbers with spaces between them.` };
  return { values: { list: words.map(Number), find: f.find } };
}

const andList = (v: number[]) => (v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} and ${v.at(-1)}`);

export function solveNextGreat(input: NextGreatInput): NextGreatResult {
  const { list, find } = input;
  const beats = (a: number, b: number) => (find === 'greater' ? a > b : a < b);
  const next = list.map(() => -1);
  const stack: number[] = [];
  const steps: NextGreatStep[] = [];
  let comparisons = 0;
  let deepest = 0;
  for (const [i, v] of list.entries()) {
    const popped: number[] = [];
    while (stack.length) {
      comparisons++;
      if (!beats(v, list[stack.at(-1)!]!)) break;
      const p = stack.pop()!;
      next[p] = i;
      popped.push(p);
    }
    const top = stack.length ? list[stack.at(-1)!]! : null;
    const won = popped.map((p) => list[p]!);
    const stop = top === null ? 'The stack is empty now.' : top === v ? `The top is another ${top}, which is not ${find}, so stop.` : `The top is ${top}, so stop.`;
    const note = popped.length
      ? `Read ${v}. It is ${find} than ${andList(won)}, so ${won.length > 1 ? 'they have their answers and leave' : `${won[0]} has its answer and leaves`} the stack. ${stop} Push ${v}.`
      : top === null
        ? `Read ${v}. Nothing is waiting. Push ${v}.`
        : `Read ${v}. ${top === v ? `The top is also ${top}` : `It is not ${find} than ${top} on top`}, so it answers nobody. Push ${v}.`;
    stack.push(i);
    deepest = Math.max(deepest, stack.length);
    steps.push({ at: i, popped, stack: stack.slice(), comparisons, note });
  }
  const left = stack.map((p) => list[p]!);
  steps.push({ at: list.length, popped: [], stack: stack.slice(), comparisons, note: `The list is over. ${andList(left)} still ${left.length > 1 ? 'wait' : 'waits'}: nothing to the right is ${find}.` });
  const scan = list.reduce((sum, _, i) => sum + (next[i]! < 0 ? list.length - 1 - i : next[i]! - i), 0);
  const answer = `Next ${find}: ${next.map((p) => (p < 0 ? 'none' : list[p])).join(', ')}. The stack needs ${comparisons} comparison${comparisons === 1 ? '' : 's'}; scanning to the right needs ${scan}.`;
  return { input, steps, next, comparisons, scan, deepest, answer };
}
