/**
 * Available expressions on three-address code, one statement per line. An expression y op z is
 * available at a point if every path from the start computes it and assigns neither y nor z
 * afterwards. Forward data flow with intersection (a "must" problem), solved by iteration:
 *   IN[1] = ∅,   IN[n] = ∩ OUT[p] over the predecessors p,   OUT[n] = gen[n] ∪ (IN[n] − kill[n]),
 * starting every OUT at the full set U of expressions. gen[n] is the expression line n computes,
 * unless the line then assigns one of its operands (as in i = i + 1); kill[n] is every expression
 * that uses the variable line n assigns. A line that computes an expression already in its IN set
 * repeats work: a global common subexpression whose earlier value can be reused.
 * Deterministic, no AI. The statement syntax is shared with the live-variable lab.
 */
import { parseLiveness, type LivenessStmt } from './liveness';

export const AVAILEXPR_LIMITS = { maxPasses: 40 } as const;

export interface AvailExprInput {
  stmts: LivenessStmt[];
}

export interface AvailExpression {
  /** e1, e2, … in order of first appearance. */
  id: string;
  /** Normalised text such as "b + c". */
  text: string;
  /** The variables it uses (constants are never assigned). */
  vars: string[];
}

export interface AvailExprPass {
  pass: number;
  in: string[][];
  out: string[][];
  /** Lines whose IN or OUT changed in this pass. */
  changed: number[];
}

export interface AvailExprRedundant {
  line: number;
  id: string;
  text: string;
}

export interface AvailExprResult {
  input: AvailExprInput;
  exprs: AvailExpression[];
  /** The expression each line computes on its right side, or null. */
  computes: (string | null)[];
  gen: string[][];
  kill: string[][];
  preds: number[][];
  passes: AvailExprPass[];
  in: string[][];
  out: string[][];
  /** Lines no path from the start reaches (dead code). */
  unreachable: number[];
  /** Lines that recompute an expression already available there. */
  redundant: AvailExprRedundant[];
  answer: string;
}

export const AVAILEXPR_EXAMPLES = [
  { label: 'Common subexpression', code: 'a = b + c\nd = b + c\nb = a - d\ne = b + c\nf = a - d\nreturn f' },
  { label: 'If–else, both compute', code: 'if p goto 4\nx = a * b\ngoto 5\ny = a * b\nz = a * b\nreturn z' },
  { label: 'Loop changes i', code: 't = 4 * i\nu = 4 * i\nv = a + u\ni = i + 1\nif i < n goto 2\nw = 4 * i\nreturn w' },
  { label: 'One path kills it', code: 'x = a + b\nif p goto 4\na = 1\ny = a + b\nz = x * y\nreturn z' },
] as const;

const byId = (a: string, b: string) => Number(a.slice(1)) - Number(b.slice(1));
const sortIds = (xs: Iterable<string>) => [...xs].sort(byId);
const isVar = (s: string) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s);
const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));

/** The binary expression on the right of "x = y op z", normalised to "y op z", or null. */
function rightSide(s: LivenessStmt): { text: string; vars: string[] } | null {
  if (!s.def.length) return null;
  const rhs = s.text.split('=').slice(1).join('=').trim();
  const m = rhs.match(/^(\S+?) ?([-+*/%]) ?(\S+)$/);
  if (!m || m[1] === '' || m[1] === '-') return null;
  const a = m[1]!;
  const b = m[3]!;
  return { text: `${a} ${m[2]} ${b}`, vars: [...new Set([a, b].filter(isVar))] };
}

export function parseAvailExpr(code: string): { values?: AvailExprInput; error?: string } {
  const p = parseLiveness(code, '');
  return p.values ? { values: { stmts: p.values.stmts } } : { error: p.error };
}

export function solveAvailExpr(input: AvailExprInput): AvailExprResult {
  const { stmts } = input;
  const n = stmts.length;
  const exprs: AvailExpression[] = [];
  const computes = stmts.map((s) => {
    const e = rightSide(s);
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
  const gen = stmts.map((s, i) => {
    const id = computes[i];
    return id && !kill[i]!.includes(id) ? [id] : [];
  });
  const preds = stmts.map((s) => stmts.filter((p) => p.succ.includes(s.line)).map((p) => p.line));
  // Lines no path from the start can reach never run, so they must not shrink an intersection.
  const reach = new Set<number>();
  for (const todo = [1]; todo.length; ) {
    const l = todo.pop()!;
    if (reach.has(l)) continue;
    reach.add(l);
    todo.push(...stmts[l - 1]!.succ);
  }
  const unreachable = stmts.map((s) => s.line).filter((l) => !reach.has(l));
  const live = preds.map((ps) => ps.filter((p) => reach.has(p)));
  // Must problem: start every OUT at the full set and let the intersections shrink it.
  const ins: Set<string>[] = stmts.map(() => new Set(all));
  const outs: Set<string>[] = stmts.map(() => new Set(all));
  const passes: AvailExprPass[] = [];
  for (let pass = 1; pass <= AVAILEXPR_LIMITS.maxPasses; pass++) {
    const changed: number[] = [];
    for (let i = 0; i < n; i++) {
      // Line 1 is also entered from the start, where nothing has been computed.
      let inn: Set<string>;
      if (i === 0) inn = new Set();
      else if (!live[i]!.length) inn = new Set(all);
      else {
        inn = new Set(outs[live[i]![0]! - 1]!);
        for (const p of live[i]!.slice(1)) for (const e of [...inn]) if (!outs[p - 1]!.has(e)) inn.delete(e);
      }
      const out = new Set<string>(gen[i]);
      for (const e of inn) if (!kill[i]!.includes(e)) out.add(e);
      if (!sameSet(inn, ins[i]!) || !sameSet(out, outs[i]!)) changed.push(stmts[i]!.line);
      ins[i] = inn;
      outs[i] = out;
    }
    passes.push({ pass, in: ins.map(sortIds), out: outs.map(sortIds), changed });
    if (!changed.length) break;
  }
  const redundant: AvailExprRedundant[] = [];
  stmts.forEach((s, i) => {
    const id = computes[i];
    if (id && reach.has(s.line) && ins[i]!.has(id)) redundant.push({ line: s.line, id, text: exprs.find((e) => e.id === id)!.text });
  });
  const work = passes.length - 1;
  const answer = [
    `${exprs.length} expression${exprs.length === 1 ? '' : 's'}; IN and OUT settle after ${work} ${work === 1 ? 'pass' : 'passes'} (pass ${passes.length} changes nothing).`,
    redundant.length
      ? `Already available, so the earlier value can be reused: ${redundant.map((x) => `${x.text} at line ${x.line}`).join(', ')}.`
      : 'No line recomputes an available expression.',
    unreachable.length ? `Line${unreachable.length === 1 ? '' : 's'} ${unreachable.join(', ')} can never run, so ${unreachable.length === 1 ? 'it is' : 'they are'} left out of the intersections.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return { input, exprs, computes, gen, kill, preds, passes, in: ins.map(sortIds), out: outs.map(sortIds), unreachable, redundant, answer };
}

/** "{e1, e2}" or "∅", as the lab prints a set of expressions. */
export function availExprSet(xs: string[]): string {
  return xs.length ? `{${xs.join(', ')}}` : '∅';
}
