/**
 * Count to infinity in distance-vector routing (RIP style), for one destination.
 * The routes first settle on the network as typed; then one link changes cost or fails,
 * and every router recomputes in synchronous rounds from its neighbours' last advertisements:
 *   D(u) = min over neighbours v of c(u, v) + adv(v → u), capped at "infinity" (16 in RIP).
 * Plain: v advertises its own distance to everyone. Poisoned reverse (split horizon with
 * poison): v advertises infinity to the neighbour it routes through. In this synchronous model
 * plain split horizon (staying silent) gives the same result, because a route not heard this
 * round is not used. Next-hop ties keep the current next hop, else the first neighbour in the
 * order typed. Deterministic, no AI.
 */

export const COUNTINF_LIMITS = { maxNodes: 10, maxLinks: 20, maxCost: 1000, maxRounds: 3000 } as const;

export type CountInfMethod = 'plain' | 'poison';

export interface CountInfLink {
  a: string;
  b: string;
  cost: number;
}

export interface CountInfInput {
  links: CountInfLink[];
  /** The link that changes; newCost null means it fails. */
  change: { a: string; b: string; newCost: number | null };
  dest: string;
  infinity: number;
  method: CountInfMethod;
}

export interface CountInfState {
  /** Distance per node (infinity when no route). */
  dist: number[];
  /** Next-hop node index, −1 for none (and for the destination itself). */
  next: number[];
}

export interface CountInfRound extends CountInfState {
  round: number;
  /** Nodes whose distance or next hop changed in this round. */
  changed: number[];
  /** Nodes caught in a routing loop (following next hops never reaches the destination). */
  loop: number[];
  note: string;
}

export interface CountInfResult {
  input: CountInfInput;
  nodes: string[];
  /** Links after the change (a failed link is left out). */
  after: CountInfLink[];
  /** Settled routes before the change. */
  before: CountInfState;
  /** Round 0 is the moment of the change, then one entry per round until nothing changes. */
  rounds: CountInfRound[];
  settled: boolean;
  /** Rounds after the change until nothing changed (the last round changes something). */
  settleRounds: number;
  loopRounds: number;
  /** The router whose distance rose the most times after the change, or −1. */
  climber: number;
  /** How many times its distance rose. */
  rises: number;
  /** Its distances at the change and after each of its changes, such as "1 → 3 → 5 → ∞". */
  climb: string;
  answer: string;
}

const NAME = /^[A-Za-z][A-Za-z0-9]{0,3}$/;

export function parseCountInf(f: { links: string; change: string; dest: string; infinity: string; method: CountInfMethod }): { values?: CountInfInput; error?: string } {
  const lines = f.links
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the links, one per line: two router names and a cost, such as A B 1.' };
  if (lines.length > COUNTINF_LIMITS.maxLinks) return { error: `Use at most ${COUNTINF_LIMITS.maxLinks} links.` };
  const links: CountInfLink[] = [];
  const nodes: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i]!.split(/[\s,]+/);
    if (parts.length !== 3 || !NAME.test(parts[0]!) || !NAME.test(parts[1]!) || !/^\d+$/.test(parts[2]!))
      return { error: `Link ${i + 1}: write two router names (a letter, then up to 3 letters or digits) and a whole-number cost, such as A B 1.` };
    const [a, b] = [parts[0]!, parts[1]!];
    const cost = Number(parts[2]);
    if (a === b) return { error: `Link ${i + 1}: a link joins two different routers.` };
    if (cost < 1 || cost > COUNTINF_LIMITS.maxCost) return { error: `Link ${i + 1}: the cost must be from 1 to ${COUNTINF_LIMITS.maxCost}.` };
    const key = [a, b].sort().join(' ');
    if (seen.has(key)) return { error: `Link ${i + 1}: ${a}–${b} is listed twice.` };
    seen.add(key);
    for (const x of [a, b]) if (!nodes.includes(x)) nodes.push(x);
    links.push({ a, b, cost });
  }
  if (nodes.length > COUNTINF_LIMITS.maxNodes) return { error: `Use at most ${COUNTINF_LIMITS.maxNodes} routers.` };
  const dest = f.dest.trim();
  if (!nodes.includes(dest)) return { error: `The destination must be one of the routers: ${nodes.join(', ')}.` };
  const cp = f.change.trim().split(/[\s,]+/);
  if (cp.length !== 3 || !/^(\d+|fail)$/i.test(cp[2]!)) return { error: 'Write the change as two routers and a new cost, or the word fail, such as B C fail.' };
  const [ca, cb] = [cp[0]!, cp[1]!];
  const changed = links.find((l) => (l.a === ca && l.b === cb) || (l.a === cb && l.b === ca));
  if (!changed) return { error: `There is no link ${ca}–${cb} to change.` };
  const newCost = /^fail$/i.test(cp[2]!) ? null : Number(cp[2]);
  if (newCost !== null && (newCost < 1 || newCost > COUNTINF_LIMITS.maxCost)) return { error: `The new cost must be from 1 to ${COUNTINF_LIMITS.maxCost}, or fail.` };
  if (newCost === changed.cost) return { error: `The link ${ca}–${cb} already costs ${newCost}: give a different cost, or fail.` };
  const it = f.infinity.trim();
  if (!/^\d+$/.test(it) || Number(it) < 2 || Number(it) > 1000) return { error: 'Infinity must be a whole number from 2 to 1000 (RIP uses 16).' };
  return { values: { links, change: { a: changed.a, b: changed.b, newCost }, dest, infinity: Number(it), method: f.method } };
}

function neighbours(nodes: string[], links: CountInfLink[]): { v: number; cost: number }[][] {
  const adj = nodes.map(() => [] as { v: number; cost: number }[]);
  for (const l of links) {
    const a = nodes.indexOf(l.a);
    const b = nodes.indexOf(l.b);
    adj[a]!.push({ v: b, cost: l.cost });
    adj[b]!.push({ v: a, cost: l.cost });
  }
  return adj;
}

function step(s: CountInfState, adj: { v: number; cost: number }[][], d: number, inf: number, method: CountInfMethod): CountInfState {
  const dist: number[] = [];
  const next: number[] = [];
  for (let u = 0; u < adj.length; u++) {
    if (u === d) {
      dist.push(0);
      next.push(-1);
      continue;
    }
    let best = inf;
    let hops: number[] = [];
    for (const { v, cost } of adj[u]!) {
      const adv = method === 'poison' && s.next[v] === u ? inf : s.dist[v]!;
      const via = Math.min(inf, cost + adv);
      if (via >= inf) continue;
      if (via < best) {
        best = via;
        hops = [v];
      } else if (via === best) hops.push(v);
    }
    dist.push(best);
    next.push(best >= inf ? -1 : hops.includes(s.next[u]!) ? s.next[u]! : hops[0]!);
  }
  return { dist, next };
}

/** Routers on a next-hop cycle (a routing loop that never reaches the destination). */
function loops(s: CountInfState, d: number): number[] {
  const out: number[] = [];
  for (let u = 0; u < s.next.length; u++) {
    if (u === d) continue;
    let x = s.next[u]!;
    for (let k = 0; k < s.next.length && x >= 0 && x !== u; k++) x = s.next[x]!;
    if (x === u) out.push(u);
  }
  return out;
}

export function showCountInf(v: number, inf: number): string {
  return v >= inf ? '∞' : String(v);
}

export function solveCountInf(input: CountInfInput): CountInfResult {
  const { links, change, dest, infinity: inf, method } = input;
  const nodes: string[] = [];
  for (const l of links) for (const x of [l.a, l.b]) if (!nodes.includes(x)) nodes.push(x);
  const d = nodes.indexOf(dest);
  const same = (p: CountInfState, q: CountInfState) => p.dist.every((x, i) => x === q.dist[i]) && p.next.every((x, i) => x === q.next[i]);
  // Settle before the change, starting from "only the destination knows itself".
  const adj0 = neighbours(nodes, links);
  let s: CountInfState = { dist: nodes.map((_, i) => (i === d ? 0 : inf)), next: nodes.map(() => -1) };
  for (let k = 0; k < COUNTINF_LIMITS.maxRounds; k++) {
    const n = step(s, adj0, d, inf, method);
    if (same(n, s)) break;
    s = n;
  }
  const before = s;
  const isChanged = (l: CountInfLink) => (l.a === change.a && l.b === change.b) || (l.a === change.b && l.b === change.a);
  const after = links.filter((l) => !(isChanged(l) && change.newCost === null)).map((l) => (isChanged(l) ? { ...l, cost: change.newCost! } : l));
  const adj = neighbours(nodes, after);
  const what = change.newCost === null ? `the link ${change.a}–${change.b} fails` : `the link ${change.a}–${change.b} changes cost to ${change.newCost}`;
  const rounds: CountInfRound[] = [{ round: 0, ...before, changed: [], loop: loops(before, d), note: `Routes to ${dest} have settled. Now ${what}.` }];
  let settled = false;
  for (let k = 1; k <= COUNTINF_LIMITS.maxRounds; k++) {
    const n = step(s, adj, d, inf, method);
    if (same(n, s)) {
      settled = true;
      break;
    }
    const changed = nodes.map((_, i) => i).filter((i) => n.dist[i] !== s.dist[i] || n.next[i] !== s.next[i]);
    const loop = loops(n, d);
    const parts = changed.map((i) => `${nodes[i]} → ${showCountInf(n.dist[i]!, inf)}${n.next[i]! >= 0 ? ` via ${nodes[n.next[i]!]}` : ' (no route)'}`);
    rounds.push({ round: k, ...n, changed, loop, note: `Round ${k}: ${parts.join(', ')}.${loop.length ? ` Routing loop: ${loop.map((i) => nodes[i]).join(', ')}.` : ''}` });
    s = n;
  }
  const settleRounds = rounds.length - 1;
  const loopRounds = rounds.filter((r) => r.round > 0 && r.loop.length).length;
  const unreachable = nodes.filter((_, i) => i !== d && s.dist[i]! >= inf);
  // Count, for every router, how many rounds raised its distance.
  let climber = -1;
  let rises = 0;
  for (let i = 0; i < nodes.length; i++) {
    let k = 0;
    for (let j = 1; j < rounds.length; j++) if (rounds[j]!.dist[i]! > rounds[j - 1]!.dist[i]!) k++;
    if (k > rises) {
      rises = k;
      climber = i;
    }
  }
  let climb = '';
  if (climber >= 0) {
    const seq = [rounds[0]!.dist[climber]!];
    for (let j = 1; j < rounds.length; j++) if (rounds[j]!.dist[climber] !== rounds[j - 1]!.dist[climber]) seq.push(rounds[j]!.dist[climber]!);
    const shown = seq.length > 8 ? [...seq.slice(0, 6).map((v) => showCountInf(v, inf)), '…', showCountInf(seq[seq.length - 1]!, inf)] : seq.map((v) => showCountInf(v, inf));
    climb = shown.join(' → ');
  }
  const label = method === 'poison' ? 'poisoned reverse' : 'plain distance vector';
  let answer: string;
  if (!settled) answer = `With ${label}, the routes to ${dest} had not settled after ${COUNTINF_LIMITS.maxRounds} rounds.`;
  else if (settleRounds === 0) answer = `With ${label}, no route to ${dest} changes when ${what}.`;
  else {
    const end = unreachable.length ? `${unreachable.join(', ')} end${unreachable.length === 1 ? 's' : ''} with no route (${inf} = infinity)` : 'every router still has a route';
    const slow = rises >= 2 ? `Bad news travels slowly: ${nodes[climber]}’s distance rose ${rises} times (${climb}), the count-to-infinity problem.` : 'No router’s distance rose more than once.';
    const loopTxt = loopRounds ? ` A routing loop existed in ${loopRounds} round${loopRounds === 1 ? '' : 's'}.` : '';
    answer = `With ${label}, after ${what} the routes to ${dest} settle in ${settleRounds} round${settleRounds === 1 ? '' : 's'}: ${end}. ${slow}${loopTxt}`;
  }
  return { input, nodes, after, before, rounds, settled, settleRounds, loopRounds, climber, rises, climb, answer };
}

/** Shortest distances to the destination by Dijkstra, capped at infinity (for tests and checks). */
export function countInfTruth(nodes: string[], links: CountInfLink[], dest: string, inf: number): number[] {
  const adj = neighbours(nodes, links);
  const dist = nodes.map(() => Infinity);
  const done = nodes.map(() => false);
  dist[nodes.indexOf(dest)] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i]! < Infinity && (u < 0 || dist[i]! < dist[u]!)) u = i;
    if (u < 0) break;
    done[u] = true;
    for (const { v, cost } of adj[u]!) if (dist[u]! + cost < dist[v]!) dist[v] = dist[u]! + cost;
  }
  return dist.map((x) => Math.min(x, inf));
}
