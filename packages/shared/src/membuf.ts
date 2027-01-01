/**
 * Store buffers and memory models. Two to four processors run short programs on shared variables.
 *   sequential consistency: every store reaches the memory at once, in program order
 *   with store buffers (TSO, as on x86): a store waits in a first-in first-out buffer of its
 *   processor; a load looks there first; a fence waits until the buffer is empty
 * Every order is tried, so the list of results is complete. Deterministic, no AI.
 */

export type MemOp = { kind: 'store'; v: string; value: number; text: string } | { kind: 'load'; v: string; reg: string; text: string } | { kind: 'fence'; text: string };

export interface MemInput {
  programs: MemOp[][];
}

export interface MemFrame {
  /** Next instruction of each processor. */
  pc: number[];
  buffers: { v: string; value: number }[][];
  memory: Record<string, number>;
  regs: Record<string, number>;
  /** Processor that acted, or null at the start. */
  who: number | null;
  note: string;
}

export interface MemOutcome {
  regs: Record<string, number>;
  text: string;
  /** Possible with sequential consistency? With store buffers every result of the list is possible. */
  sc: boolean;
  /** A shortest run that gives it: without buffers if possible, otherwise with them. */
  frames: MemFrame[];
}

export interface MemResult {
  input: MemInput;
  vars: string[];
  regs: string[];
  outcomes: MemOutcome[];
  scCount: number;
  extra: number;
  notes: string[];
  answer: string;
}

export function parseMem(texts: string[]): { values?: MemInput; error?: string } {
  const programs: MemOp[][] = [];
  const regs = new Set<string>();
  const used = texts.map((t) => t.trim());
  while (used.length && !used.at(-1)) used.pop();
  if (used.length < 2 || !used[0] || !used[1]) return { error: 'Fill in the programs of P1 and P2 at least.' };
  for (const [i, t] of used.entries()) {
    const words = t.split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
    if (!words.length) return { error: `P${i + 1} is empty but a later processor is not.` };
    if (words.length > 4) return { error: `P${i + 1} has more than 4 instructions.` };
    const ops: MemOp[] = [];
    for (const w of words) {
      const s = w.replace(/\s+/g, '').toLowerCase();
      let m: RegExpMatchArray | null;
      if (s === 'fence' || s === 'mfence') ops.push({ kind: 'fence', text: 'fence' });
      else if ((m = s.match(/^([xyz])=(\d)$/))) ops.push({ kind: 'store', v: m[1]!, value: Number(m[2]), text: `${m[1]} = ${m[2]}` });
      else if ((m = s.match(/^(r[1-9])=([xyz])$/))) {
        if (regs.has(m[1]!)) return { error: `${m[1]} is loaded twice. Use a new register for each load.` };
        regs.add(m[1]!);
        ops.push({ kind: 'load', v: m[2]!, reg: m[1]!, text: `${m[1]} = ${m[2]}` });
      } else return { error: `"${w.slice(0, 14)}" in P${i + 1} is not readable. Use x = 1, r1 = y or fence, with the variables x, y, z.` };
    }
    programs.push(ops);
  }
  if (!regs.size) return { error: 'Add at least one load, such as r1 = x. Otherwise there is no result to look at.' };
  if (programs.reduce((a, p) => a + p.length, 0) > 10) return { error: 'Use at most 10 instructions in all.' };
  return { values: { programs } };
}

type State = Omit<MemFrame, 'who' | 'note'>;

function nexts(programs: MemOp[][], s: State, buffered: boolean): MemFrame[] {
  const out: MemFrame[] = [];
  programs.forEach((ops, p) => {
    const op = ops[s.pc[p]!];
    const name = `P${p + 1}`;
    if (op) {
      const pc = s.pc.map((x, i) => (i === p ? x + 1 : x));
      const mine = s.buffers[p]!;
      if (op.kind === 'store') {
        if (buffered) out.push({ ...s, pc, buffers: s.buffers.map((b, i) => (i === p ? [...b, { v: op.v, value: op.value }] : b)), who: p, note: `${name} stores ${op.v} = ${op.value}. It waits in the store buffer of ${name}; nobody else can see it yet.` });
        else out.push({ ...s, pc, memory: { ...s.memory, [op.v]: op.value }, who: p, note: `${name} stores ${op.v} = ${op.value}. The memory changes at once.` });
      } else if (op.kind === 'load') {
        const own = mine.filter((b) => b.v === op.v).at(-1);
        const value = own ? own.value : s.memory[op.v]!;
        out.push({ ...s, pc, regs: { ...s.regs, [op.reg]: value }, who: p, note: own ? `${name} loads ${op.v} into ${op.reg} and finds ${value} in its own store buffer.` : `${name} loads ${op.v} into ${op.reg} from the memory: ${value}.` });
      } else if (!mine.length) out.push({ ...s, pc, who: p, note: `${name} passes its fence${buffered ? ': its store buffer is empty' : ''}.` });
    }
    const first = s.buffers[p]![0];
    if (first) out.push({ ...s, buffers: s.buffers.map((b, i) => (i === p ? b.slice(1) : b)), memory: { ...s.memory, [first.v]: first.value }, who: p, note: `The oldest store of ${name} leaves the buffer: ${first.v} = ${first.value} is now in the memory.` });
  });
  return out;
}

function explore(programs: MemOp[][], vars: string[], regs: string[], buffered: boolean): Map<string, MemFrame[]> {
  const start: MemFrame = { pc: programs.map(() => 0), buffers: programs.map(() => []), memory: Object.fromEntries(vars.map((v) => [v, 0])), regs: {}, who: null, note: 'At the start every variable is 0.' };
  const key = (s: State) => `${s.pc.join()}|${s.buffers.map((b) => b.map((x) => x.v + x.value).join()).join('/')}|${vars.map((v) => s.memory[v]).join()}|${regs.map((r) => s.regs[r] ?? '-').join()}`;
  // Breadth first, so the first run that reaches a result is a shortest one.
  const queue: { f: MemFrame; from: number }[] = [{ f: start, from: -1 }];
  const seen = new Set([key(start)]);
  const found = new Map<string, MemFrame[]>();
  for (let i = 0; i < queue.length; i++) {
    const { f } = queue[i]!;
    const next = nexts(programs, f, buffered);
    if (!next.length) {
      const name = regs.map((r) => f.regs[r]).join();
      if (!found.has(name)) {
        const path: MemFrame[] = [];
        for (let k = i; k >= 0; k = queue[k]!.from) path.unshift(queue[k]!.f);
        found.set(name, path);
      }
      continue;
    }
    for (const g of next) {
      const k = key(g);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ f: g, from: i });
    }
  }
  return found;
}

export function solveMem(input: MemInput): MemResult {
  const { programs } = input;
  const ops = programs.flat();
  const vars = [...new Set(ops.flatMap((o) => (o.kind === 'fence' ? [] : [o.v])))].sort();
  const regs = ops.flatMap((o) => (o.kind === 'load' ? [o.reg] : [])).sort();
  const strict = explore(programs, vars, regs, false);
  const loose = explore(programs, vars, regs, true);
  const outcomes = [...loose.keys()].sort().map((k): MemOutcome => {
    const values = k.split(',').map(Number);
    return { regs: Object.fromEntries(regs.map((r, i) => [r, values[i]!])), text: regs.map((r, i) => `${r} = ${values[i]}`).join(', '), sc: strict.has(k), frames: strict.get(k) ?? loose.get(k)! };
  });
  const scCount = strict.size;
  const added = outcomes.filter((o) => !o.sc);
  const results = (n: number) => `${n} result${n === 1 ? '' : 's'}`;
  const stores = ops.some((o) => o.kind === 'store');
  // Does some processor store and then load another variable with no fence between?
  const risky = programs.findIndex((p) => p.some((o, i) => o.kind === 'store' && p.slice(i + 1).some((q, j) => q.kind === 'load' && q.v !== o.v && !p.slice(i + 1, i + 1 + j).some((x) => x.kind === 'fence'))));
  const notes = [
    added.length
      ? `P${risky + 1} loads a variable while its own earlier store may still wait in the buffer. For the others it looks as if the load came before the store.`
      : risky >= 0
        ? 'A load can overtake an earlier store here, but no result shows it.'
        : stores ? 'No load can overtake an earlier store to another variable here, so the buffers cannot be noticed.' : 'Nothing is stored, so nothing can wait in a buffer.',
  ];
  if (added.length) notes.push('A fence between the store and the load removes such results: it waits until the buffer is empty.');
  return {
    input, vars, regs, outcomes, scCount, extra: added.length, notes,
    answer: `Without store buffers ${results(scCount)} can happen. ${added.length ? `Store buffers add ${added.length}: ${added.slice(0, 3).map((o) => o.text).join('; or ')}${added.length > 3 ? '; and more' : ''}.` : 'Store buffers add no new result.'}`,
  };
}
