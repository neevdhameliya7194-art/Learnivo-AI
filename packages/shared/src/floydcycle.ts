/**
 * Finding a loop in a linked list with two pointers (Floyd's tortoise and hare).
 *   1. slow moves 1 node a step, fast moves 2. If fast runs off the end there is no loop;
 *      if both stand on the same node there is one.
 *   2. One pointer goes back to the start. Both now move 1 node a step and meet at the entrance.
 *   3. One walk round from there counts the nodes in the loop.
 * With μ nodes before the loop and λ nodes in it, they first meet after the smallest multiple of λ
 * that is at least μ (and at least 1). Deterministic, no AI.
 */

export const FLOYD_CYCLE_LIMITS = { nodes: 10 } as const;

export interface FloydCycleInput {
  /** next[i] is the node after node i, or null at the end of the list. */
  next: (number | null)[];
  start: number;
}

export interface FloydCycleFrame {
  phase: 'meet' | 'entrance' | 'length';
  /** Steps made in this phase. */
  step: number;
  slow: number | null;
  fast: number | null;
  note: string;
}

export interface FloydCycleResult {
  input: FloydCycleInput;
  /** Nodes reached from the start, in order. */
  order: number[];
  /** Nodes before the loop (all of them when there is none). */
  tail: number;
  /** Nodes in the loop, 0 when the list ends. */
  loop: number;
  entrance: number | null;
  meeting: number | null;
  /** Steps until the pointers meet, or until fast reaches the end. */
  steps: number;
  frames: FloydCycleFrame[];
  answer: string;
}

export interface FloydCycleFields {
  next: string;
  start: string;
}

export const FLOYD_CYCLE_EXAMPLES: { label: string; fields: FloydCycleFields }[] = [
  { label: 'Tail 3, loop 5', fields: { next: '1 2 3 4 5 6 7 3', start: '0' } },
  { label: 'No loop', fields: { next: '1 2 3 4 5 -', start: '0' } },
  { label: 'All in the loop', fields: { next: '1 2 3 4 5 0', start: '0' } },
  { label: 'Long tail, loop 2', fields: { next: '1 2 3 4 5 6 7 6', start: '0' } },
  { label: 'Mixed order', fields: { next: '4 3 5 0 2 7 1 2', start: '6' } },
];

export function parseFloydCycle(f: FloydCycleFields): { values?: FloydCycleInput; error?: string } {
  const words = f.next.split(/[\s,;]+/).filter(Boolean);
  const max = FLOYD_CYCLE_LIMITS.nodes;
  if (words.length < 1 || words.length > max) return { error: `Type the next node of 1 to ${max} nodes, such as 1 2 3 1.` };
  const next: (number | null)[] = [];
  for (const [i, w] of words.entries()) {
    if (/^[-−]$/.test(w)) next.push(null);
    else if (/^\d+$/.test(w) && Number(w) < words.length) next.push(Number(w));
    else return { error: `Node ${i} points to "${w}". Use 0 to ${words.length - 1}, or - for the end of the list.` };
  }
  const s = f.start.trim();
  if (!/^\d+$/.test(s) || Number(s) >= words.length) return { error: `The first node is a number from 0 to ${words.length - 1}.` };
  return { values: { next, start: Number(s) } };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function solveFloydCycle(input: FloydCycleInput): FloydCycleResult {
  const { next, start } = input;
  const go = (v: number | null) => (v === null ? null : next[v]!);
  const frames: FloydCycleFrame[] = [{ phase: 'meet', step: 0, slow: start, fast: start, note: `Both pointers start at node ${start}. Slow moves 1 node a step, fast moves 2.` }];
  let slow: number | null = start;
  let fast: number | null = start;
  let steps = 0;
  do {
    steps++;
    slow = go(slow);
    fast = go(go(fast));
    const at = fast === null ? 'Fast has run off the end, so the list has no loop.' : slow === fast ? `Both are at node ${slow}, so there is a loop.` : `Slow is at ${slow}, fast is at ${fast}.`;
    frames.push({ phase: 'meet', step: steps, slow, fast, note: `Step ${steps}: ${at}` });
  } while (fast !== null && slow !== fast);

  if (fast === null) {
    const order: number[] = [];
    for (let v: number | null = start; v !== null; v = go(v)) order.push(v);
    return { input, order, tail: order.length, loop: 0, entrance: null, meeting: null, steps, frames, answer: `No loop: the list ends after ${plural(order.length, 'node')}. Fast runs off the end in ${plural(steps, 'step')}.` };
  }

  const meeting = fast;
  let tail = 0;
  slow = start;
  const enter = (a: number, b: number) => (a === b ? `Both are at node ${a}: the loop begins here.` : `They are at ${a} and ${b}.`);
  frames.push({ phase: 'entrance', step: 0, slow, fast, note: `Slow goes back to node ${start}. Now both move 1 node a step. ${enter(slow, meeting)}` });
  while (slow !== fast) {
    tail++;
    slow = go(slow);
    fast = go(fast);
    frames.push({ phase: 'entrance', step: tail, slow, fast, note: `Step ${tail}: ${enter(slow!, fast!)}` });
  }
  const entrance = slow!;
  let loop = 0;
  do {
    loop++;
    fast = go(fast);
    frames.push({ phase: 'length', step: loop, slow: entrance, fast, note: fast === entrance ? `Fast is back at node ${entrance} after ${plural(loop, 'step')}, so the loop has ${plural(loop, 'node')}.` : `Slow waits at node ${entrance}. Fast walks round: ${plural(loop, 'step')}, now at ${fast}.` });
  } while (fast !== entrance);

  const order: number[] = [];
  for (let v = start, i = 0; i < tail + loop; i++, v = next[v]!) order.push(v);
  return { input, order, tail, loop, entrance, meeting, steps, frames, answer: `There is a loop of ${plural(loop, 'node')}. It begins at node ${entrance}, after ${plural(tail, 'node')} outside it. The pointers first meet at node ${meeting} after ${plural(steps, 'step')}.` };
}
