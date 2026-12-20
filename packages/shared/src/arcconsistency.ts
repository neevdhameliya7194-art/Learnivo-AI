/**
 * Constraint satisfaction with AC-3 (Mackworth): variables with finite domains and binary
 * constraints (≠, =, <, >, ≤, ≥). AC-3 keeps a queue of arcs X→Y; revising an arc removes
 * every value of X with no supporting value in Y, and a change puts back every arc Z→X. An
 * empty domain proves there is no solution; otherwise backtracking search (variables in the
 * order given, values in domain order) on the reduced domains finds a solution or shows there
 * is none. Deterministic, no AI.
 */

export const AC3_LIMITS = { maxVars: 10, maxValues: 10, maxConstraints: 30 } as const;

export type Ac3Op = '≠' | '=' | '<' | '>' | '≤' | '≥';

export interface Ac3Constraint {
  a: string;
  op: Ac3Op;
  b: string;
}

export interface Ac3Input {
  vars: string[];
  domains: string[][];
  constraints: Ac3Constraint[];
}

export interface Ac3Step {
  arc: [string, string];
  removed: string[];
  added: [string, string][];
  domains: string[][];
  note: string;
}

export interface Ac3Result {
  input: Ac3Input;
  steps: Ac3Step[];
  domains: string[][];
  wiped?: string;
  removedCount: number;
  solution?: Record<string, string>;
  nodes: number;
  answer: string;
}

const OPS: Record<string, Ac3Op> = { '≠': '≠', '!=': '≠', '<>': '≠', '=': '=', '==': '=', '<': '<', '>': '>', '≤': '≤', '<=': '≤', '≥': '≥', '>=': '≥' };
const FLIP: Record<Ac3Op, Ac3Op> = { '≠': '≠', '=': '=', '<': '>', '>': '<', '≤': '≥', '≥': '≤' };

const isNum = (v: string) => /^-?\d+(\.\d+)?$/.test(v);

function holds(x: string, op: Ac3Op, y: string): boolean {
  if (op === '≠') return x !== y;
  if (op === '=') return x === y;
  const a = Number(x);
  const b = Number(y);
  if (op === '<') return a < b;
  if (op === '>') return a > b;
  if (op === '≤') return a <= b;
  return a >= b;
}

const NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

export function parseAc3(domainsText: string, constraintsText: string): { values?: Ac3Input; error?: string } {
  const parts = domainsText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Give each variable and its values, such as WA: r g b; NT: r g b.' };
  if (parts.length > AC3_LIMITS.maxVars) return { error: `Use at most ${AC3_LIMITS.maxVars} variables.` };
  const vars: string[] = [];
  const domains: string[][] = [];
  for (const p of parts) {
    const m = /^([^:=]+?)\s*[:=]\s*(.*)$/.exec(p);
    if (!m) return { error: `"${p}" needs a colon between the variable and its values, such as X: 1 2 3.` };
    const v = m[1]!.trim();
    if (!NAME.test(v)) return { error: `"${v}" is not a variable name. Start with a letter; use letters, digits or _.` };
    if (vars.includes(v)) return { error: `Variable ${v} is listed twice.` };
    const vals = m[2]!
      .replace(/[{}]/g, ' ')
      .split(/[\s,]+/)
      .filter(Boolean);
    if (!vals.length) return { error: `Variable ${v} has no values.` };
    if (vals.length > AC3_LIMITS.maxValues) return { error: `Give ${v} at most ${AC3_LIMITS.maxValues} values.` };
    if (new Set(vals).size !== vals.length) return { error: `A value is repeated in the domain of ${v}.` };
    vars.push(v);
    domains.push(vals);
  }
  const cs = constraintsText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!cs.length) return { error: 'Give at least one constraint, such as WA ≠ NT.' };
  if (cs.length > AC3_LIMITS.maxConstraints) return { error: `Use at most ${AC3_LIMITS.maxConstraints} constraints.` };
  const constraints: Ac3Constraint[] = [];
  for (const c of cs) {
    const m = /^([A-Za-z][A-Za-z0-9_]*)\s*(!=|<>|<=|>=|==|≠|≤|≥|=|<|>)\s*([A-Za-z][A-Za-z0-9_]*)$/.exec(c);
    if (!m) return { error: `"${c}" is not a constraint. Write two variables with ≠, =, <, >, ≤ or ≥ between them, such as A < B.` };
    const a = m[1]!;
    const b = m[3]!;
    const op = OPS[m[2]!]!;
    for (const v of [a, b]) if (!vars.includes(v)) return { error: `The constraint "${c}" uses ${v}, which has no domain.` };
    if (a === b) return { error: `The constraint "${c}" compares ${a} with itself.` };
    if (op !== '≠' && op !== '=') {
      for (const v of [a, b]) if (!domains[vars.indexOf(v)]!.every(isNum)) return { error: `"${c}" compares sizes, so the values of ${v} must be numbers.` };
    }
    constraints.push({ a, op, b });
  }
  return { values: { vars, domains, constraints } };
}

export function solveAc3(input: Ac3Input): Ac3Result {
  const { vars, constraints } = input;
  const idx = (v: string) => vars.indexOf(v);
  // Constraints from X's point of view: arcs[X][Y] = list of ops that must hold for (x, y).
  const rel = new Map<string, Ac3Op[]>();
  const arcs: [string, string][] = [];
  for (const c of constraints) {
    for (const [x, op, y] of [
      [c.a, c.op, c.b],
      [c.b, FLIP[c.op], c.a],
    ] as [string, Ac3Op, string][]) {
      const key = `${x}→${y}`;
      if (!rel.has(key)) {
        rel.set(key, []);
        arcs.push([x, y]);
      }
      rel.get(key)!.push(op);
    }
  }
  const ok = (x: string, xv: string, y: string, yv: string) => (rel.get(`${x}→${y}`) ?? []).every((op) => holds(xv, op, yv));
  const doms = input.domains.map((d) => d.slice());
  const queue: [string, string][] = arcs.slice();
  const inQueue = new Set(queue.map(([x, y]) => `${x}→${y}`));
  const steps: Ac3Step[] = [];
  let wiped: string | undefined;
  let removedCount = 0;
  while (queue.length && !wiped) {
    const [x, y] = queue.shift()!;
    inQueue.delete(`${x}→${y}`);
    const dx = doms[idx(x)]!;
    const dy = doms[idx(y)]!;
    const removed = dx.filter((xv) => !dy.some((yv) => ok(x, xv, y, yv)));
    const added: [string, string][] = [];
    if (removed.length) {
      doms[idx(x)] = dx.filter((v) => !removed.includes(v));
      removedCount += removed.length;
      if (!doms[idx(x)]!.length) wiped = x;
      else {
        for (const [z, t] of arcs) {
          if (t === x && z !== y && !inQueue.has(`${z}→${x}`)) {
            queue.push([z, x]);
            inQueue.add(`${z}→${x}`);
            added.push([z, x]);
          }
        }
      }
    }
    const note = removed.length
      ? `Revise ${x} → ${y}: ${removed.join(', ')} ${removed.length === 1 ? 'has' : 'have'} no support in ${y} = {${dy.join(', ')}}, so ${x} = {${doms[idx(x)]!.join(', ')}}.${wiped ? ` ${x} is empty: no solution.` : added.length ? ` Recheck ${added.map(([a, b]) => `${a} → ${b}`).join(', ')}.` : ''}`
      : `Revise ${x} → ${y}: every value of ${x} has support in ${y}. No change.`;
    steps.push({ arc: [x, y], removed, added, domains: doms.map((d) => d.slice()), note });
  }

  // Backtracking on the reduced domains, variables in the order given.
  let nodes = 0;
  let solution: Record<string, string> | undefined;
  if (!wiped) {
    const assign: Record<string, string> = {};
    const search = (i: number): boolean => {
      if (i === vars.length) return true;
      const v = vars[i]!;
      for (const val of doms[i]!) {
        nodes++;
        let fine = true;
        for (const [k, w] of Object.entries(assign)) {
          if (!ok(v, val, k, w)) {
            fine = false;
            break;
          }
        }
        if (!fine) continue;
        assign[v] = val;
        if (search(i + 1)) return true;
        delete assign[v];
      }
      return false;
    };
    if (search(0)) solution = { ...assign };
  }
  const n = steps.length;
  const answer = wiped
    ? `AC-3 empties the domain of ${wiped} after ${n} arc revision${n === 1 ? '' : 's'}, so the problem has no solution.`
    : `AC-3 makes every arc consistent in ${n} revisions, removing ${removedCount} value${removedCount === 1 ? '' : 's'}. ` +
      (solution
        ? `Backtracking then finds ${vars.map((v) => `${v} = ${solution![v]}`).join(', ')} after trying ${nodes} value${nodes === 1 ? '' : 's'}.`
        : `Backtracking still finds no solution (${nodes} value${nodes === 1 ? '' : 's'} tried): arc consistency alone could not show it.`);
  return { input, steps, domains: doms, wiped, removedCount, solution, nodes, answer };
}
