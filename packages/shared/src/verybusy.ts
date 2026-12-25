/**
 * Very busy (anticipated) expressions on three-address code, one statement per line. An
 * expression y op z is very busy at a point if every path from there to the end computes it
 * before assigning y or z. Backward data flow with intersection (a "must" problem), solved by
 * iteration:
 *   OUT[n] = ∅ where the program ends,   OUT[n] = ∩ IN[s] over the successors s,
 *   IN[n] = use[n] ∪ (OUT[n] − kill[n]),
 * starting every set at the full set U of expressions. use[n] is the expression line n computes
 * (it is read before the line assigns anything, so i = i + 1 still uses i + 1); kill[n] is every
 * expression that uses the variable line n assigns. An expression that is very busy just after a
 * branch is computed on every way out of it, so it can be computed once before the branch
 * (code hoisting). Deterministic, no AI. The statement syntax is shared with the live-variable lab.
 */
import { parseLiveness, type LivenessStmt } from './liveness';

export const VERYBUSY_LIMITS = { maxPasses: 40 } as const;

export interface VeryBusyInput {
  stmts: LivenessStmt[];
}

export interface VeryBusyExpression {
  /** e1, e2, … in order of first appearance. */
  id: string;
  /** Normalised text such as "b + c". */
  text: string;
  /** The variables it uses (constants are never assigned). */
  vars: string[];
}

export interface VeryBusyPass {
  pass: number;
  in: string[][];
  out: string[][];
  /** Lines whose IN or OUT changed in this pass. */
  changed: number[];
}

export interface VeryBusyHoist {
  /** The branch the expression can be moved above. */
  line: number;
  id: string;
  text: string;
}

export interface VeryBusyResult {
  input: VeryBusyInput;
  exprs: VeryBusyExpression[];
  /** The expression each line computes on its right side, or null. */
  computes: (string | null)[];
  use: string[][];
  kill: string[][];
  passes: VeryBusyPass[];
  in: string[][];
  out: string[][];
  /** Lines from which the program can never reach its end (an endless loop). */
  endless: number[];
  /** Expressions very busy just after a two-way branch. */
  hoist: VeryBusyHoist[];
  answer: string;
}

export const VERYBUSY_EXAMPLES = [
  { label: 'Both branches compute', code: 'if p goto 4\nx = a + b\ngoto 5\ny = a + b\nz = a - b\nreturn z' },
  { label: 'One branch changes a', code: 'if p goto 4\na = 1\ngoto 5\nx = a + b\ny = a + b\nreturn y' },
  { label: 'Loop needs a second pass', code: 'i = i - 1\nif i > 0 goto 1\ny = i + b\nreturn y' },
  { label: 'Loop body', code: 'i = 0\nt = i * 4\ns = s + t\ni = i + 1\nif i < n goto 2\nreturn s' },
] as const;

const veryBusyById = (a: string, b: string) => Number(a.slice(1)) - Number(b.slice(1));
const veryBusySort = (xs: Iterable<string>) => [...xs].sort(veryBusyById);
const veryBusyIsVar = (s: string) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s);
const veryBusySame = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));

/** The binary expression on the right of "x = y op z", normalised to "y op z", or null. */
function veryBusyRightSide(s: LivenessStmt): { text: string; vars: string[] } | null {
  if (!s.def.length) return null;
  const rhs = s.text.split('=').slice(1).join('=').trim();
  const m = rhs.match(/^(\S+?) ?([-+*/%]) ?(\S+)$/);
  if (!m || m[1] === '' || m[1] === '-') return null;
  const a = m[1]!;
  const b = m[3]!;
  return { text: `${a} ${m[2]} ${b}`, vars: [...new Set([a, b].filter(veryBusyIsVar))] };
}

export function parseVeryBusy(code: string): { values?: VeryBusyInput; error?: string } {
  const p = parseLiveness(code, '');
  return p.values ? { values: { stmts: p.values.stmts } } : { error: p.error };
}

export function solveVeryBusy(input: VeryBusyInput): VeryBusyResult {
  const { stmts } = input;
  const n = stmts.length;
  const exprs: VeryBusyExpression[] = [];
  const computes = stmts.map((s) => {
    const e = veryBusyRightSide(s);
    if (!e) return null;
    let found = exprs.find((x) => x.text === e.text);
    if (!found) {
      found = { id: `e${exprs.length + 1}`, text: e.text, vars: e.vars };
      exprs.push(found);
    }
    return found.id;
  });
  const all = exprs.map((e) => e.id);
  const kill = stmts.map((s) => (s.def.length ? exprs.filter((e) => e.vars.includes(s.def[0]!)).map((e) => e.id) : []));
  // The right side is read before the assignment happens, so a line always uses what it computes.
  const use = computes.map((id) => (id ? [id] : []));
  // Lines that can reach the end of the program. From the others every "path to the end" claim is
  // empty, so the equations leave them at the full set.
  const finishes = new Set<number>(stmts.filter((s) => !s.succ.length).map((s) => s.line));
  for (let grew = true; grew; ) {
    grew = false;
    for (const s of stmts) {
      if (!finishes.has(s.line) && s.succ.some((t) => finishes.has(t))) {
        finishes.add(s.line);
        grew = true;
      }
    }
  }
  const endless = stmts.map((s) => s.line).filter((l) => !finishes.has(l));
  // Must problem: start every set at the full set and let the intersections shrink it.
  const ins: Set<string>[] = stmts.map(() => new Set(all));
  const outs: Set<string>[] = stmts.map(() => new Set(all));
  const passes: VeryBusyPass[] = [];
  for (let pass = 1; pass <= VERYBUSY_LIMITS.maxPasses; pass++) {
    const changed: number[] = [];
    // Backward problem: visit lines from last to first so most information arrives in one pass.
    for (let i = n - 1; i >= 0; i--) {
      const s = stmts[i]!;
      let out: Set<string>;
      if (!s.succ.length) out = new Set();
      else {
        out = new Set(ins[s.succ[0]! - 1]!);
        for (const t of s.succ.slice(1)) for (const e of [...out]) if (!ins[t - 1]!.has(e)) out.delete(e);
      }
      const inn = new Set<string>(use[i]);
      for (const e of out) if (!kill[i]!.includes(e)) inn.add(e);
      if (!veryBusySame(inn, ins[i]!) || !veryBusySame(out, outs[i]!)) changed.push(s.line);
      ins[i] = inn;
      outs[i] = out;
    }
    passes.push({ pass, in: ins.map(veryBusySort), out: outs.map(veryBusySort), changed: changed.reverse() });
    if (!changed.length) break;
  }
  const hoist: VeryBusyHoist[] = [];
  stmts.forEach((s, i) => {
    if (s.succ.length < 2 || !finishes.has(s.line)) return;
    for (const id of veryBusySort(outs[i]!)) hoist.push({ line: s.line, id, text: exprs.find((e) => e.id === id)!.text });
  });
  const work = passes.length - 1;
  const branches = [...new Set(hoist.map((h) => h.line))];
  const answer = [
    `${exprs.length} expression${exprs.length === 1 ? '' : 's'}; IN and OUT settle after ${work} ${work === 1 ? 'pass' : 'passes'} (pass ${passes.length} changes nothing).`,
    hoist.length
      ? `Very busy just after a branch, so worth computing once before it: ${branches.map((l) => `${hoist.filter((h) => h.line === l).map((h) => h.text).join(' and ')} at line ${l}`).join('; ')}.`
      : 'No expression is very busy just after a branch, so nothing can be hoisted.',
    endless.length ? `Line${endless.length === 1 ? '' : 's'} ${endless.join(', ')} can never reach the end of the program, so every expression counts as very busy there.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return { input, exprs, computes, use, kill, passes, in: ins.map(veryBusySort), out: outs.map(veryBusySort), endless, hoist, answer };
}

/** "{e1, e2}" or "∅", as the lab prints a set of expressions. */
export function veryBusySet(xs: string[]): string {
  return xs.length ? `{${xs.join(', ')}}` : '∅';
}
