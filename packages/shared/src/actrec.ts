/**
 * Activation records for nested procedures (Pascal-style lexical scope). The nesting is typed as
 * "p in main, q in p, r in main" and the run as a call chain "main p q r", each procedure calling
 * the next. Every call pushes a frame with
 *   - a control (dynamic) link to the caller's frame, and
 *   - an access (static) link to the newest frame of the procedure it is declared in. With caller
 *     depth d_caller and callee depth d_callee, the compiler follows d_caller − d_callee + 1 access
 *     links from the caller (0 means the caller itself is the parent).
 * A non-local variable declared at depth d is reached from depth d_use in d_use − d hops.
 * Deterministic, no AI.
 */

export const ACTREC_LIMITS = { maxProcs: 8, maxCalls: 12 } as const;

export interface ActRecInput {
  /** Procedure names; the first is the main program. */
  procs: string[];
  /** Index of the enclosing procedure, −1 for main. */
  parent: number[];
  /** Procedure indices in call order, starting with main. */
  calls: number[];
}

export interface ActFrame {
  /** 1-based position on the stack (1 = bottom). */
  n: number;
  proc: string;
  depth: number;
  /** Frame number the control link points to, or null for main. */
  control: number | null;
  /** Frame number the access link points to, or null for main. */
  access: number | null;
  /** Access links followed from the caller to set this one up. */
  hops: number;
  note: string;
}

export interface ActReach {
  proc: string;
  frame: number;
  hops: number;
}

export interface ActRecResult {
  input: ActRecInput;
  frames: ActFrame[];
  /** For the top frame: the frame of each enclosing procedure (itself first) and the hops to it. */
  reach: ActReach[];
  answer: string;
}

const NAME = /^[A-Za-z][A-Za-z0-9_]{0,7}$/;

export function parseActRec(nestText: string, callText: string): { values?: ActRecInput; error?: string } {
  const pairs = nestText.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!pairs.length) return { error: 'Type the nesting, like p in main, q in p.' };
  const procs: string[] = [];
  const parentName = new Map<string, string>();
  for (const p of pairs) {
    const m = /^(\S+)\s+in\s+(\S+)$/i.exec(p);
    if (!m) return { error: `"${p.slice(0, 20)}" should look like q in p: procedure q is declared inside p.` };
    const [child, par] = [m[1]!, m[2]!];
    for (const nm of [child, par]) if (!NAME.test(nm)) return { error: `"${nm.slice(0, 12)}" is not a procedure name. Use letters and digits, up to 8 characters.` };
    if (child === par) return { error: `${child} cannot be declared inside itself.` };
    if (parentName.has(child)) return { error: `${child} is declared twice. Each procedure has one enclosing procedure.` };
    parentName.set(child, par);
    for (const nm of [par, child]) if (!procs.includes(nm)) procs.push(nm);
  }
  const roots = procs.filter((p) => !parentName.has(p));
  if (roots.length !== 1) return { error: roots.length ? `Only one procedure can be outermost; ${roots.join(' and ')} are both outside everything.` : 'The nesting goes round in a circle. One procedure (the main program) must be outermost.' };
  if (procs.length > ACTREC_LIMITS.maxProcs) return { error: `Use at most ${ACTREC_LIMITS.maxProcs} procedures.` };
  // Main first, then the rest in the order they appear.
  const order = [roots[0]!, ...procs.filter((p) => p !== roots[0])];
  const parent = order.map((p) => (parentName.has(p) ? order.indexOf(parentName.get(p)!) : -1));
  // A cycle among non-roots cannot reach the root.
  for (let i = 0; i < order.length; i++) {
    let x = i;
    for (let k = 0; k <= order.length && x !== -1; k++) x = parent[x]!;
    if (x !== -1) return { error: 'The nesting goes round in a circle. One procedure (the main program) must be outermost.' };
  }
  const callNames = callText.split(/[\s,→>-]+/).map((s) => s.trim()).filter(Boolean);
  if (!callNames.length) return { error: `Type the calls in order, starting with ${order[0]}.` };
  if (callNames.length > ACTREC_LIMITS.maxCalls) return { error: `Use at most ${ACTREC_LIMITS.maxCalls} frames.` };
  const calls: number[] = [];
  for (const nm of callNames) {
    const i = order.indexOf(nm);
    if (i < 0) return { error: `${nm.slice(0, 12)} is not in the nesting.` };
    calls.push(i);
  }
  if (calls[0] !== 0) return { error: `The run starts with the main program, ${order[0]}.` };
  for (let k = 1; k < calls.length; k++) {
    const [from, to] = [calls[k - 1]!, calls[k]!];
    if (to === 0) return { error: `${order[0]} is the main program; nothing calls it.` };
    // to is visible from `from` when its parent is `from` or one of from's enclosing procedures.
    let ok = false;
    for (let x = from; x !== -1; x = parent[x]!) if (parent[to] === x) ok = true;
    if (!ok) return { error: `${order[from]} cannot call ${order[to]}: ${order[to]} is declared inside ${order[parent[to]!]}, which does not enclose ${order[from]}.` };
  }
  return { values: { procs: order, parent, calls } };
}

export function solveActRec(input: ActRecInput): ActRecResult {
  const { procs, parent, calls } = input;
  const depthOf = (i: number) => {
    let d = 1;
    for (let x = parent[i]!; x !== -1; x = parent[x]!) d++;
    return d;
  };
  const frames: ActFrame[] = [];
  for (const [k, p] of calls.entries()) {
    const depth = depthOf(p);
    if (k === 0) {
      frames.push({ n: 1, proc: procs[p]!, depth, control: null, access: null, hops: 0, note: `${procs[p]} starts: frame 1 at depth 1 has no links.` });
      continue;
    }
    const caller = frames[k - 1]!;
    const hops = caller.depth - depth + 1;
    let target = caller;
    for (let h = 0; h < hops; h++) target = frames[target.access! - 1]!;
    const how = hops === 0 ? `${procs[p]} is declared inside ${caller.proc}, so its access link is the caller's own frame ${caller.n}` : `follow ${hops} access link${hops === 1 ? '' : 's'} from ${caller.proc} (depth ${caller.depth} − ${depth} + 1 = ${hops}) to reach frame ${target.n} (${target.proc})`;
    frames.push({ n: k + 1, proc: procs[p]!, depth, control: caller.n, access: target.n, hops, note: `${caller.proc} calls ${procs[p]} (depth ${depth}): control link to frame ${caller.n}; ${how}.` });
  }
  const top = frames.at(-1)!;
  const reach: ActReach[] = [];
  for (let f: ActFrame | undefined = top, h = 0; f; f = f.access ? frames[f.access - 1] : undefined, h++) reach.push({ proc: f.proc, frame: f.n, hops: h });
  const main = reach.at(-1)!;
  const answer =
    frames.length === 1
      ? `Only ${top.proc} is running: one frame, no links.`
      : `${frames.length} frames. The top frame, ${top.proc}, has its control link to frame ${top.control} (${frames[top.control! - 1]!.proc}) and its access link to frame ${top.access} (${frames[top.access! - 1]!.proc}); a variable of ${main.proc} is ${main.hops} access link${main.hops === 1 ? '' : 's'} away.`;
  return { input, frames, reach, answer };
}
