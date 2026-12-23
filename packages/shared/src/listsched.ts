/**
 * List scheduling: a compiler reorders the instructions of one basic block so that the processor
 * waits less. Ready instructions are issued in order of the longest path that still hangs on them.
 * Deterministic, no AI.
 */
export interface ListSchedInstr {
  text: string;
  op: 'load' | 'store' | 'add' | 'mul';
  /** Register or memory name written, and the names read. Memory names start with @. */
  writes: string;
  reads: string[];
}

export interface ListSchedInput {
  code: ListSchedInstr[];
  /** Cycles until the result can be used. */
  load: number;
  mul: number;
  add: number;
  /** Instructions that can start in one cycle. */
  width: number;
}

export interface ListSchedEdge {
  from: number;
  to: number;
  /** Cycles between the two starts, at least. */
  wait: number;
  kind: 'true' | 'anti' | 'output';
  name: string;
}

export interface ListSchedFrame {
  cycle: number;
  issued: number[];
  note: string;
}

export interface ListSchedResult {
  input: ListSchedInput;
  latency: number[];
  edges: ListSchedEdge[];
  priority: number[];
  /** Start cycle of every instruction, from 1, in the written order and after scheduling. */
  before: number[];
  after: number[];
  beforeLength: number;
  afterLength: number;
  /** No schedule can be shorter than this. */
  bound: number;
  frames: ListSchedFrame[];
  lines: string[];
  answer: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function parseListSched(f: { code: string; load: string; mul: string; add: string; width: string }): { values?: ListSchedInput; error?: string } {
  const rows = f.code.split(/[\n;]+/).map((r) => r.trim()).filter(Boolean);
  if (!rows.length) return { error: 'Write one instruction on each line.' };
  if (rows.length > 12) return { error: 'Use at most 12 instructions.' };
  const code: ListSchedInstr[] = [];
  for (const [i, row] of rows.entries()) {
    const text = row.replace(/−/g, '-').replace(/×/g, '*').replace(/\s+/g, ' ');
    const load = /^([a-z]\w*) ?= ?load ([a-z]\w*)$/i.exec(text);
    const store = /^store ([a-z]\w*) ?= ?([a-z]\w*)$/i.exec(text);
    const math = /^([a-z]\w*) ?= ?([a-z]\w*|\d+) ?([-+*]) ?([a-z]\w*|\d+)$/i.exec(text);
    if (load) code.push({ text, op: 'load', writes: load[1]!, reads: [`@${load[2]}`] });
    else if (store) code.push({ text, op: 'store', writes: `@${store[1]}`, reads: [store[2]!] });
    else if (math) code.push({ text, op: math[3] === '*' ? 'mul' : 'add', writes: math[1]!, reads: [...new Set([math[2]!, math[4]!].filter((x) => !/^\d/.test(x)))] });
    else return { error: `Line ${i + 1} is not clear. Use t1 = load a, t2 = t1 * 4 or store a = t2.` };
  }
  const [load, mul, add, width] = [f.load, f.mul, f.add, f.width].map((t) => Number(t.trim() || NaN)) as [number, number, number, number];
  for (const [v, what] of [[load, 'a load'], [mul, 'a multiplication'], [add, 'an addition']] as const) if (!(Number.isInteger(v) && v >= 1 && v <= 10)) return { error: `The cycles of ${what} must be a whole number from 1 to 10.` };
  if (!(Number.isInteger(width) && width >= 1 && width <= 3)) return { error: 'The processor can start 1, 2 or 3 instructions in a cycle.' };
  return { values: { code, load, mul, add, width } };
}

/** Which pairs must keep their order, and how far apart they must start. */
export function listSchedEdges(code: ListSchedInstr[], latency: number[]): ListSchedEdge[] {
  const edges: ListSchedEdge[] = [];
  const targets = code.map((x) => x.writes);
  for (let j = 0; j < code.length; j++) {
    const b = code[j]!;
    for (const name of b.reads) {
      const i = targets.slice(0, j).lastIndexOf(name);
      if (i >= 0) edges.push({ from: i, to: j, wait: latency[i]!, kind: 'true', name });
    }
    const last = targets.slice(0, j).lastIndexOf(b.writes);
    for (let i = Math.max(0, last); i < j; i++) if (code[i]!.reads.includes(b.writes)) edges.push({ from: i, to: j, wait: 0, kind: 'anti', name: b.writes });
    if (last >= 0) edges.push({ from: last, to: j, wait: Math.max(1, latency[last]! - latency[j]! + 1), kind: 'output', name: b.writes });
  }
  // One line for each pair: the strictest wait covers the others.
  return edges.filter((e, k) => !edges.some((o, m) => o.from === e.from && o.to === e.to && (o.wait > e.wait || (o.wait === e.wait && m < k))));
}

export function solveListSched(input: ListSchedInput): ListSchedResult {
  const { code, width } = input;
  const n = code.length;
  const latency = code.map((x) => (x.op === 'store' ? 1 : input[x.op]));
  const edges = listSchedEdges(code, latency);
  const priority = [...latency];
  for (let i = n - 1; i >= 0; i--) for (const e of edges) if (e.from === i) priority[i] = Math.max(priority[i]!, e.wait + priority[e.to]!);
  const earliest = (i: number, start: number[]) => Math.max(1, ...edges.filter((e) => e.to === i).map((e) => start[e.from]! + e.wait));
  const lengthOf = (start: number[]) => Math.max(...start.map((s, i) => s + latency[i]! - 1));

  const before: number[] = [];
  for (let i = 0; i < n; i++) {
    let t = Math.max(earliest(i, before), before[i - 1] ?? 1);
    while (before.filter((x) => x === t).length >= width) t++;
    before.push(t);
  }

  const after = Array<number>(n).fill(0);
  const frames: ListSchedFrame[] = [];
  const name = (i: number) => `${i + 1} (${code[i]!.text})`;
  for (let cycle = 1; after.some((x) => !x); cycle++) {
    const issued: number[] = [];
    const over: number[] = [];
    // A wait of 0 lets a pair start in the same cycle, so the ready list is read again after each choice.
    for (;;) {
      const ready = code.map((_, i) => i).filter((i) => !after[i] && edges.every((e) => e.to !== i || (after[e.from]! > 0 && after[e.from]! + e.wait <= cycle)));
      ready.sort((a, b) => priority[b]! - priority[a]! || a - b);
      if (!ready.length || issued.length === width) {
        over.push(...ready);
        break;
      }
      after[ready[0]!] = cycle;
      issued.push(ready[0]!);
    }
    frames.push({
      cycle,
      issued,
      note: issued.length
        ? `Cycle ${cycle}: start ${issued.map((i) => `${name(i)}, longest path ${priority[i]}`).join('; and ')}.${over.length ? ` Also ready, but later: ${over.map((i) => `${i + 1} with ${priority[i]}`).join(', ')}.` : ' Nothing else is ready.'}`
        : `Cycle ${cycle}: nothing is ready, so the processor waits for a result.`,
    });
  }

  const beforeLength = lengthOf(before);
  const afterLength = lengthOf(after);
  const longest = Math.max(...priority);
  const bound = Math.max(longest, Math.ceil(n / width));
  const order = code.map((_, i) => i).sort((a, b) => after[a]! - after[b]! || frames[after[a]! - 1]!.issued.indexOf(a) - frames[after[b]! - 1]!.issued.indexOf(b));
  const kind = { true: 'needs the result of', anti: 'overwrites what is read by', output: 'writes the same place as' };
  const best = afterLength === bound ? ' No order can be shorter.' : '';
  const saved = beforeLength - afterLength;
  return {
    input,
    latency,
    edges,
    priority,
    before,
    after,
    beforeLength,
    afterLength,
    bound,
    frames,
    lines: [
      edges.length
        ? `Order that must stay:\n${edges.map((e) => `${e.to + 1} ${kind[e.kind]} ${e.from + 1} (${e.name.replace('@', 'memory ')}), ${e.wait === 0 ? 'not earlier' : `${plural(e.wait, 'cycle')} later`}`).join('\n')}`
        : 'No instruction depends on another, so any order is allowed.',
      `Longest path from each instruction to the end: ${priority.map((p, i) => `${i + 1}: ${p}`).join(', ')}. The larger number goes first.`,
      `Written order: starts in cycles ${before.join(', ')}. The last result is ready after cycle ${beforeLength}.`,
      `New order: ${order.map((i) => i + 1).join(', ')}, with starts in cycles ${order.map((i) => after[i]).join(', ')}. The last result is ready after cycle ${afterLength}.`,
      `Limits: the longest path needs ${plural(longest, 'cycle')}, and ${plural(n, 'instruction')} at ${width} a cycle need${n === 1 ? 's' : ''} ${Math.ceil(n / width)}. So ${bound} is the least possible.${afterLength > bound ? ' The schedule is longer than that; it may or may not be the best one.' : ''}`,
    ],
    answer:
      saved > 0
        ? `Reordering cuts the block from ${beforeLength} to ${plural(afterLength, 'cycle')}.${best}`
        : saved === 0
          ? `Both orders take ${plural(afterLength, 'cycle')}.${best}`
          : `Here the rule does worse: ${afterLength} cycles instead of ${beforeLength}. A good compiler would keep the written order.`,
  };
}
