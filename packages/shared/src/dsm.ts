/**
 * Design structure matrix (DSM). A mark in row i, column j says that task i needs a result of task j. In a given
 * order a mark right of the diagonal is feedback: the task has to start with a guess. Partitioning puts tasks that
 * need each other (a cycle) into one block and sorts the blocks, so that no feedback is left between blocks.
 * Inside a block the order with the least feedback is found exactly (Held–Karp over subsets). Deterministic, no AI.
 */

export interface DsmInput {
  names: string[];
  /** needs[i] lists the tasks whose results task i uses. */
  needs: number[][];
}

export interface DsmBlock {
  tasks: number[];
  /** Blocks with the same step can be worked on at the same time. */
  step: number;
}

export interface DsmResult {
  input: DsmInput;
  order: number[];
  blocks: DsmBlock[];
  steps: number;
  /** Feedback marks in the typed order and in the new one. */
  before: number;
  after: number;
  /** The marks that stay feedback: task and the result it has to guess. */
  guesses: { task: number; from: number }[];
  answer: string;
}

export const DSM_LIMITS = { min: 2, max: 10 } as const;

/** Marks right of the diagonal for an order. */
export const dsmFeedback = (needs: number[][], order: number[]): { task: number; from: number }[] =>
  order.flatMap((task, p) => order.slice(p + 1).filter((from) => needs[task]!.includes(from)).map((from) => ({ task, from })));

/** The order of these tasks with the fewest marks right of the diagonal; of equal ones the first in typed order. */
function bestOrder(tasks: number[], needs: number[][]): number[] {
  const n = tasks.length;
  const cost = new Array<number>(1 << n).fill(Infinity);
  // cost[done] is the least feedback of the tasks that are still to come.
  cost[(1 << n) - 1] = 0;
  const add = (done: number, i: number) => tasks.filter((t, j) => j !== i && !((done >> j) & 1) && needs[tasks[i]!]!.includes(t)).length;
  for (let done = (1 << n) - 2; done >= 0; done--) for (let i = 0; i < n; i++) if (!((done >> i) & 1)) cost[done] = Math.min(cost[done]!, add(done, i) + cost[done | (1 << i)]!);
  const out: number[] = [];
  for (let done = 0; out.length < n; ) {
    const i = tasks.findIndex((_, j) => !((done >> j) & 1) && add(done, j) + cost[done | (1 << j)]! === cost[done]);
    out.push(tasks[i]!);
    done |= 1 << i;
  }
  return out;
}

export function solveDsm(input: DsmInput): DsmResult {
  const { names, needs } = input;
  const n = names.length;
  // reach[i][j]: task i needs j, directly or through others.
  const reach = needs.map((list) => names.map((_, j) => list.includes(j)));
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (reach[i]![k] && reach[k]![j]) reach[i]![j] = true;
  const blocks: DsmBlock[] = [];
  const placed = new Set<number>();
  for (let step = 1; placed.size < n; step++) {
    const ready: number[][] = [];
    for (let i = 0; i < n; i++) {
      if (placed.has(i) || ready.some((b) => b.includes(i))) continue;
      const block = names.map((_, j) => j).filter((j) => j === i || (reach[i]![j] && reach[j]![i]));
      if (block.every((t) => needs[t]!.every((j) => placed.has(j) || block.includes(j)))) ready.push(block);
    }
    for (const b of ready) {
      blocks.push({ tasks: bestOrder(b, needs), step });
      b.forEach((t) => placed.add(t));
    }
  }
  const order = blocks.flatMap((b) => b.tasks);
  const typed = names.map((_, i) => i);
  const guesses = dsmFeedback(needs, order);
  const before = dsmFeedback(needs, typed).length;
  const text = blocks.map((b) => (b.tasks.length > 1 ? `(${b.tasks.map((t) => names[t]).join(' ')})` : names[b.tasks[0]!])).join(', ');
  const coupled = blocks.filter((b) => b.tasks.length > 1).length;
  const answer = `New order: ${text}. Feedback marks: ${before} before, ${guesses.length} now. ${coupled ? `${coupled} block${coupled === 1 ? '' : 's'} of tasks that need each other.` : 'No tasks need each other in a circle.'}`;
  return { input, order, blocks, steps: blocks.at(-1)!.step, before, after: guesses.length, guesses, answer };
}

export function parseDsm(text: string): { values?: DsmInput; error?: string } {
  const lines = text.split(/[\n;]+/).map((s) => s.trim()).filter(Boolean);
  const { min, max } = DSM_LIMITS;
  if (lines.length < min || lines.length > max) return { error: `Type ${min} to ${max} tasks, one per line, such as Code: Design Tests.` };
  const names: string[] = [];
  const raw: string[][] = [];
  for (const l of lines) {
    const m = /^([a-z]\w{0,9})\s*(?::(.*))?$/i.exec(l);
    if (!m) return { error: `"${l.slice(0, 20)}" is not a task. Type a name (up to 10 letters or digits), a colon and what it needs.` };
    if (names.some((x) => x.toLowerCase() === m[1]!.toLowerCase())) return { error: `The task ${m[1]} is there twice.` };
    names.push(m[1]!);
    raw.push((m[2] ?? '').split(/[\s,]+/).filter(Boolean));
  }
  const needs: number[][] = [];
  for (const [i, list] of raw.entries()) {
    const row: number[] = [];
    for (const s of list) {
      const j = names.findIndex((x) => x.toLowerCase() === s.toLowerCase());
      if (j < 0) return { error: `${names[i]} needs "${s.slice(0, 12)}", but there is no such task.` };
      if (j === i) return { error: `${names[i]} cannot need itself.` };
      if (!row.includes(j)) row.push(j);
    }
    needs.push(row.sort((a, b) => a - b));
  }
  return { values: { names, needs } };
}
