/**
 * Deadlock detection with single-instance resources: build the wait-for graph from a
 * resource-allocation graph (Pi → Pj when Pi requests a resource Pj holds), then reduce it.
 * A process that waits on no unfinished process can finish and release what it holds; whoever
 * is left at the end is deadlocked (on a cycle, or stuck waiting behind one).
 * Deterministic, no AI.
 */

export const WAITFOR_LIMITS = { maxProcesses: 10, maxResources: 10 } as const;

export interface WaitForInput {
  /** [process, resource] pairs: the process holds the resource. */
  holds: [string, string][];
  /** [process, resource] pairs: the process waits for the resource. */
  requests: [string, string][];
}

export interface WaitForEdge {
  from: string;
  to: string;
  resource: string;
}

export interface WaitForStep {
  /** The process that finishes, or null for the final "stuck" row. */
  who: string | null;
  finished: string[];
  note: string;
}

export interface WaitForResult {
  input: WaitForInput;
  processes: string[];
  edges: WaitForEdge[];
  order: string[];
  deadlocked: string[];
  /** One cycle, first node repeated at the end, or [] when there is none. */
  cycle: string[];
  /** Deadlocked processes that are not on the reported cycle. */
  behind: string[];
  steps: WaitForStep[];
  answer: string;
}

const num = (s: string) => Number(s.slice(1));
const byNum = (a: string, b: string) => num(a) - num(b);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

function parsePairs(text: string, what: string): { pairs?: [string, string][]; error?: string } {
  const pairs: [string, string][] = [];
  for (const part of text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^(P\d{1,2})\s*[:=]?\s*((?:R\d{1,2}\s*)+)$/i.exec(part);
    if (!m) return { error: `"${part}" is not understood in ${what}. Write a process then resources, such as P1: R2.` };
    const p = m[1]!.toUpperCase();
    for (const r of m[2]!.trim().split(/\s+/)) pairs.push([p, r.toUpperCase()]);
  }
  return { pairs };
}

export function parseWaitFor(holdsText: string, requestsText: string): { values?: WaitForInput; error?: string } {
  const h = parsePairs(holdsText, '"holds"');
  if (h.error) return { error: h.error };
  const q = parsePairs(requestsText, '"waits for"');
  if (q.error) return { error: q.error };
  const holds = h.pairs!;
  const requests = q.pairs!;
  if (!holds.length) return { error: 'Say which process holds which resource, such as P1: R1, P2: R2.' };
  const owner = new Map<string, string>();
  for (const [p, r] of holds) {
    const o = owner.get(r);
    if (o && o !== p) return { error: `${r} is held by both ${o} and ${p}, but each resource here has one instance.` };
    owner.set(r, p);
  }
  for (const [p, r] of requests) {
    const o = owner.get(r);
    if (!o) return { error: `${p} waits for ${r}, but no process holds ${r}, so it would be granted at once. List only requests for held resources.` };
    if (o === p) return { error: `${p} already holds ${r}, so it cannot wait for it.` };
  }
  const procs = new Set([...holds, ...requests].map(([p]) => p));
  if (procs.size > WAITFOR_LIMITS.maxProcesses) return { error: `Use at most ${WAITFOR_LIMITS.maxProcesses} processes.` };
  if (owner.size > WAITFOR_LIMITS.maxResources) return { error: `Use at most ${WAITFOR_LIMITS.maxResources} resources.` };
  const dedupe = (xs: [string, string][]) => xs.filter(([p, r], i) => xs.findIndex(([a, b]) => a === p && b === r) === i);
  return { values: { holds: dedupe(holds), requests: dedupe(requests) } };
}

export function solveWaitFor(input: WaitForInput): WaitForResult {
  const owner = new Map(input.holds.map(([p, r]) => [r, p]));
  const processes = [...new Set([...input.holds, ...input.requests].map(([p]) => p))].sort(byNum);
  const edges: WaitForEdge[] = input.requests
    .map(([p, r]) => ({ from: p, to: owner.get(r)!, resource: r }))
    .sort((a, b) => byNum(a.from, b.from) || byNum(a.to, b.to) || byNum(a.resource, b.resource));
  const held = (p: string) => input.holds.filter(([q]) => q === p).map(([, r]) => r).sort(byNum);

  // Reduction: repeatedly let the lowest-numbered process that waits on nobody unfinished finish.
  const done = new Set<string>();
  const order: string[] = [];
  const steps: WaitForStep[] = [];
  for (;;) {
    const next = processes.find((p) => !done.has(p) && edges.every((e) => e.from !== p || done.has(e.to)));
    if (!next) break;
    done.add(next);
    order.push(next);
    const waited = edges.filter((e) => e.from === next);
    const rel = held(next);
    const why = waited.length ? `its requests (${waited.map((e) => e.resource).join(', ')}) can now be granted` : 'it waits for nothing';
    steps.push({ who: next, finished: order.slice(), note: `${next} can finish: ${why}. It releases ${rel.length ? rel.join(', ') : 'nothing'}.` });
  }
  const deadlocked = processes.filter((p) => !done.has(p));

  // Every deadlocked process waits on another deadlocked one, so following the first such edge must loop.
  let cycle: string[] = [];
  if (deadlocked.length) {
    const path: string[] = [];
    let p = deadlocked[0]!;
    while (!path.includes(p)) {
      path.push(p);
      p = edges.find((e) => e.from === p && !done.has(e.to))!.to;
    }
    cycle = [...path.slice(path.indexOf(p)), p];
  }
  const behind = deadlocked.filter((p) => !cycle.includes(p));
  if (deadlocked.length) {
    steps.push({
      who: null,
      finished: order.slice(),
      note: `No other process can finish: ${list(deadlocked)} each wait for a resource held by another of them. Cycle: ${cycle.join(' → ')}.`,
    });
  }
  const answer = deadlocked.length
    ? `Deadlock: ${list(deadlocked)} ${deadlocked.length === 1 ? 'is' : 'are'} deadlocked, with the cycle ${cycle.join(' → ')}.${behind.length ? ` ${list(behind)} ${behind.length === 1 ? 'is' : 'are'} stuck waiting behind it.` : ''}`
    : `No deadlock: the wait-for graph has no cycle, so the processes can finish in the order ${order.join(', ')}.`;
  return { input, processes, edges, order, deadlocked, cycle, behind, steps, answer };
}
