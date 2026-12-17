/**
 * Reaching definitions on three-address code, one statement per line. Every assignment is a
 * definition d1, d2, … in line order. A definition d of x reaches a point if some path from d to
 * that point does not assign x again. Forward data flow, solved by iteration in line order:
 *   OUT[n] = gen[n] ∪ (IN[n] − kill[n]),   IN[n] = ∪ OUT[p] over the predecessors p,
 * where gen[n] is the line's own definition and kill[n] every other definition of the same
 * variable. From the final IN sets come use–def chains, uses that can see the entry value (inputs
 * or uninitialised), and uses where a single constant definition reaches (constant propagation).
 * Deterministic, no AI. The statement syntax is shared with the live-variable lab.
 */
import { parseLiveness, type LivenessStmt } from './liveness';

export const REACHDEF_LIMITS = { maxPasses: 40 } as const;

export interface ReachDefInput {
  stmts: LivenessStmt[];
}

export interface ReachDefinition {
  /** d1, d2, … */
  id: string;
  line: number;
  variable: string;
  /** The value when the right side is a single number, such as 5 in x = 5. */
  constant: number | null;
}

export interface ReachDefPass {
  pass: number;
  in: string[][];
  out: string[][];
  /** Lines whose IN or OUT changed in this pass. */
  changed: number[];
}

export interface ReachDefUse {
  line: number;
  variable: string;
  /** Definitions of the variable that reach the use. */
  defs: string[];
  /** True when some path from the start reaches the use without assigning the variable. */
  fromEntry: boolean;
  /** The constant when exactly one definition reaches, it assigns a number, and the entry value cannot. */
  constant: number | null;
}

export interface ReachDefResult {
  input: ReachDefInput;
  defs: ReachDefinition[];
  gen: string[][];
  kill: string[][];
  preds: number[][];
  passes: ReachDefPass[];
  in: string[][];
  out: string[][];
  uses: ReachDefUse[];
  answer: string;
}

export const REACHDEF_EXAMPLES = [
  { label: 'Textbook loop (d1 to d7)', code: 'i = m - 1\nj = n\na = u1\ni = i + 1\nj = j - 1\nif e1 goto 8\na = u2\ni = u3\nif e2 goto 4' },
  { label: 'If–else merge', code: 'if a < b goto 4\nx = 1\ngoto 5\nx = 2\ny = x + a\nreturn y' },
  { label: 'While loop sum', code: 's = 0\ni = 1\nif i > n goto 7\ns = s + i\ni = i + 1\ngoto 3\nreturn s' },
  { label: 'Constants to propagate', code: 'x = 5\ny = x + 1\nx = y * 2\nz = x + y\nreturn z' },
] as const;

const byId = (a: string, b: string) => Number(a.slice(1)) - Number(b.slice(1));
const sortIds = (xs: Iterable<string>) => [...xs].sort(byId);
const setText = (xs: string[]) => (xs.length ? `{${xs.join(', ')}}` : '∅');

export function parseReachDef(code: string): { values?: ReachDefInput; error?: string } {
  const p = parseLiveness(code, '');
  return p.values ? { values: { stmts: p.values.stmts } } : { error: p.error };
}

export function solveReachDef(input: ReachDefInput): ReachDefResult {
  const { stmts } = input;
  const n = stmts.length;
  const defs: ReachDefinition[] = [];
  for (const s of stmts)
    if (s.def.length) {
      const rhs = s.text.split('=').slice(1).join('=').trim();
      const k = /^-?\d+(?:\.\d+)?$/.test(rhs) ? Number(rhs) : null;
      defs.push({ id: `d${defs.length + 1}`, line: s.line, variable: s.def[0]!, constant: k });
    }
  const defAt = (line: number) => defs.find((d) => d.line === line);
  const gen = stmts.map((s) => {
    const d = defAt(s.line);
    return d ? [d.id] : [];
  });
  const kill = stmts.map((s) => {
    const d = defAt(s.line);
    return d ? defs.filter((e) => e.variable === d.variable && e.id !== d.id).map((e) => e.id) : [];
  });
  const preds = stmts.map((s) => stmts.filter((p) => p.succ.includes(s.line)).map((p) => p.line));
  const ins: Set<string>[] = stmts.map(() => new Set());
  const outs: Set<string>[] = stmts.map(() => new Set());
  const passes: ReachDefPass[] = [];
  for (let pass = 1; pass <= REACHDEF_LIMITS.maxPasses; pass++) {
    const changed: number[] = [];
    // Forward problem: visit lines from first to last so most information arrives in one pass.
    for (let i = 0; i < n; i++) {
      const inn = new Set<string>();
      for (const p of preds[i]!) for (const d of outs[p - 1]!) inn.add(d);
      const out = new Set<string>(gen[i]);
      for (const d of inn) if (!kill[i]!.includes(d)) out.add(d);
      if (inn.size !== ins[i]!.size || out.size !== outs[i]!.size) changed.push(stmts[i]!.line);
      ins[i] = inn;
      outs[i] = out;
    }
    passes.push({ pass, in: ins.map(sortIds), out: outs.map(sortIds), changed });
    if (!changed.length) break;
  }
  // Paths from the start that have not yet assigned a variable: the same flow with one
  // pseudo-definition per variable at the entry, killed by any real definition of it.
  const vars = [...new Set(stmts.flatMap((s) => [...s.def, ...s.use]))];
  const eIn: Set<string>[] = stmts.map((_, i) => new Set(i === 0 ? vars : []));
  const eOut: Set<string>[] = stmts.map(() => new Set());
  for (let changed = true, guard = 0; changed && guard < REACHDEF_LIMITS.maxPasses; guard++) {
    changed = false;
    for (let i = 0; i < n; i++) {
      const inn = new Set<string>(i === 0 ? vars : []);
      for (const p of preds[i]!) for (const v of eOut[p - 1]!) inn.add(v);
      const out = new Set([...inn].filter((v) => !stmts[i]!.def.includes(v)));
      if (inn.size !== eIn[i]!.size || out.size !== eOut[i]!.size) changed = true;
      eIn[i] = inn;
      eOut[i] = out;
    }
  }
  const uses: ReachDefUse[] = [];
  stmts.forEach((s, i) => {
    for (const v of s.use) {
      const ds = sortIds([...ins[i]!].filter((id) => defs.find((d) => d.id === id)!.variable === v));
      const fromEntry = eIn[i]!.has(v);
      const one = ds.length === 1 && !fromEntry ? defs.find((d) => d.id === ds[0])! : null;
      uses.push({ line: s.line, variable: v, defs: ds, fromEntry, constant: one ? one.constant : null });
    }
  });
  const work = passes.length - 1;
  const many = uses.filter((u) => u.defs.length + (u.fromEntry ? 1 : 0) > 1);
  const consts = uses.filter((u) => u.constant !== null);
  const show = (u: ReachDefUse) => `${u.variable} at line ${u.line}`;
  const answer = [
    `${defs.length} definition${defs.length === 1 ? '' : 's'}; IN and OUT settle after ${work} ${work === 1 ? 'pass' : 'passes'} (pass ${passes.length} changes nothing).`,
    many.length ? `More than one value can reach ${many.map(show).join(', ')}.` : 'Every use is reached by exactly one value.',
    consts.length ? `Constant to propagate: ${consts.map((u) => `${show(u)} is ${String(u.constant).replace('-', '−')}`).join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return { input, defs, gen, kill, preds, passes, in: ins.map(sortIds), out: outs.map(sortIds), uses, answer };
}

/** "{d1, d2}" or "∅", as the lab prints a set of definitions. */
export const reachDefSet = setText;
