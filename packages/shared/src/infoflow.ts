/**
 * Information flow metrics of a module call graph (structure chart):
 *   fan-in  = number of distinct modules that call this module
 *   fan-out = number of distinct modules this module calls
 *   information flow  IF = (fan-in × fan-out)²
 *   Henry–Kafura      HK = length × (fan-in × fan-out)², with length in lines of code.
 * Depth and width of the chart come from each module's level (longest chain of calls from a top
 * module). Calls only: the data-flow parts of the original Henry–Kafura metric are not counted.
 * Deterministic, no AI.
 */

export const INFOFLOW_LIMITS = { maxModules: 12 } as const;

export interface InfoFlowInput {
  /** Calls as [caller, callee], in the order typed, duplicates removed. */
  calls: [string, string][];
  /** Lines of code per module, or null when not given. */
  loc: Record<string, number> | null;
}

export interface InfoFlowRow {
  module: string;
  fanIn: number;
  fanOut: number;
  callers: string[];
  callees: string[];
  /** (fan-in × fan-out)². */
  flow: number;
  loc: number | null;
  /** loc × flow, or null without lines of code. */
  hk: number | null;
  /** Longest chain of calls from a top module, 0 for a top module; null if the module is on a cycle. */
  level: number | null;
}

export interface InfoFlowResult {
  input: InfoFlowInput;
  modules: string[];
  rows: InfoFlowRow[];
  /** Module with the largest HK (or IF without lines of code); first in typed order on a tie. */
  worst: string;
  /** Number of levels, or null when the calls form a cycle (recursion). */
  depth: number | null;
  /** Most modules on one level, or null with a cycle. */
  width: number | null;
  cycle: boolean;
  totalHk: number | null;
  answer: string;
}

const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,15}$/;

export function parseInfoFlow(callsText: string, locText: string): { values?: InfoFlowInput; error?: string } {
  const groups = callsText
    .split(/[;\n]+/)
    .map((g) => g.trim())
    .filter(Boolean);
  if (!groups.length) return { error: 'Type the calls, such as main > read sort print; sort > swap.' };
  const calls: [string, string][] = [];
  const seen = new Set<string>();
  const modules = new Set<string>();
  for (const g of groups) {
    const parts = g.split('>');
    if (parts.length !== 2) return { error: `"${g}" needs one ">": the caller, then the modules it calls.` };
    const caller = parts[0]!.trim();
    if (!NAME.test(caller)) return { error: `"${caller}" is not a module name. Use letters, digits and _ (up to 16), starting with a letter.` };
    const callees = parts[1]!
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!callees.length) return { error: `${caller} calls nothing. List the modules after ">".` };
    modules.add(caller);
    for (const callee of callees) {
      if (!NAME.test(callee)) return { error: `"${callee}" is not a module name. Use letters, digits and _ (up to 16), starting with a letter.` };
      if (callee === caller) return { error: `${caller} calls itself. Direct recursion is not counted in fan-in or fan-out; leave it out.` };
      modules.add(callee);
      const key = `${caller}>${callee}`;
      if (seen.has(key)) continue;
      seen.add(key);
      calls.push([caller, callee]);
    }
  }
  if (modules.size > INFOFLOW_LIMITS.maxModules) return { error: `Use at most ${INFOFLOW_LIMITS.maxModules} modules.` };
  const t = locText.trim();
  if (!t) return { values: { calls, loc: null } };
  const loc: Record<string, number> = {};
  for (const item of t.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\s*[=:\s]\s*(\S+)$/.exec(item);
    if (!m) return { error: `"${item}" should be a module and its lines of code, such as main 40.` };
    const name = m[1]!;
    const v = Number(m[2]);
    if (!modules.has(name)) return { error: `${name} has lines of code but does not appear in the calls.` };
    if (!Number.isInteger(v) || v < 1 || v > 100000) return { error: `Lines of code for ${name} must be a whole number from 1 to 100000.` };
    loc[name] = v;
  }
  for (const name of modules) if (!(name in loc)) return { error: `Give the lines of code for ${name} too, or leave the box empty.` };
  return { values: { calls, loc } };
}

export function solveInfoFlow(input: InfoFlowInput): InfoFlowResult {
  const { calls, loc } = input;
  const modules: string[] = [];
  for (const [a, b] of calls) for (const m of [a, b]) if (!modules.includes(m)) modules.push(m);
  const callersOf = (m: string) => calls.filter(([, b]) => b === m).map(([a]) => a);
  const calleesOf = (m: string) => calls.filter(([a]) => a === m).map(([, b]) => b);

  // Levels by longest path (Kahn's order); modules left over are on or below a cycle.
  const indeg = new Map(modules.map((m) => [m, callersOf(m).length]));
  const level = new Map<string, number>();
  const queue = modules.filter((m) => indeg.get(m) === 0);
  for (const m of queue) level.set(m, 0);
  for (let i = 0; i < queue.length; i++) {
    const m = queue[i]!;
    for (const n of calleesOf(m)) {
      level.set(n, Math.max(level.get(n) ?? 0, level.get(m)! + 1));
      indeg.set(n, indeg.get(n)! - 1);
      if (indeg.get(n) === 0) queue.push(n);
    }
  }
  const cycle = queue.length < modules.length;

  const rows: InfoFlowRow[] = modules.map((m) => {
    const callers = callersOf(m);
    const callees = calleesOf(m);
    const flow = (callers.length * callees.length) ** 2;
    const lines = loc ? loc[m]! : null;
    return {
      module: m,
      fanIn: callers.length,
      fanOut: callees.length,
      callers,
      callees,
      flow,
      loc: lines,
      hk: lines === null ? null : lines * flow,
      level: cycle && !queue.includes(m) ? null : (level.get(m) ?? 0),
    };
  });
  const score = (r: InfoFlowRow) => r.hk ?? r.flow;
  let worstRow = rows[0]!;
  for (const r of rows) if (score(r) > score(worstRow)) worstRow = r;
  let depth: number | null = null;
  let width: number | null = null;
  if (!cycle) {
    const levels = rows.map((r) => r.level!);
    depth = Math.max(...levels) + 1;
    width = Math.max(...Array.from({ length: depth }, (_, k) => levels.filter((l) => l === k).length));
  }
  const totalHk = loc ? rows.reduce((s, r) => s + r.hk!, 0) : null;
  const w = worstRow;
  const product = `(${w.fanIn} × ${w.fanOut})²`;
  const answer =
    score(w) === 0
      ? `No module both receives and makes calls, so every information flow is 0.`
      : loc
        ? `Most complex module: ${w.module}, with fan-in ${w.fanIn} and fan-out ${w.fanOut}: Henry–Kafura ${w.loc} × ${product} = ${w.hk}.`
        : `Most complex module: ${w.module}, with fan-in ${w.fanIn} and fan-out ${w.fanOut}: information flow ${product} = ${w.flow}.`;
  return { input, modules, rows, worst: w.module, depth, width, cycle, totalHk, answer };
}
