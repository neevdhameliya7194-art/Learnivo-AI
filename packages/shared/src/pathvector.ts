/**
 * Path-vector routing (BGP style) for one destination prefix, announced by an origin AS.
 * Every AS keeps a whole AS path to the origin, advertises it to all its neighbours, and on
 * receiving a path that already contains its own name rejects it (loop detection). Each AS
 * picks the shortest AS path among its neighbours' last advertisements; ties keep the
 * current next hop, else the neighbour whose name sorts first (like BGP's lowest router ID).
 * The routes first settle on the network as typed; then one link fails or a new link comes
 * up, and all ASes update in synchronous rounds. Real BGP adds policy (local preference,
 * MED), timers (MRAI) and route-flap damping; none of that is modelled. Deterministic, no AI.
 */

import { solveCountInf, type CountInfLink } from './countinf';

export const PATHVEC_LIMITS = { maxNodes: 10, maxLinks: 20, maxRounds: 200 } as const;

export interface PathVecLink {
  a: string;
  b: string;
}

export interface PathVecInput {
  links: PathVecLink[];
  /** The AS that announces the prefix. */
  origin: string;
  /** A link that fails (kind fail) or a new link that comes up (kind add). */
  change: { a: string; b: string; kind: 'fail' | 'add' };
}

/** paths[u] is u's AS path to the origin as node indexes (u first, the origin last), or null for no route. */
export interface PathVecState {
  paths: (number[] | null)[];
}

export interface PathVecRound extends PathVecState {
  round: number;
  /** ASes whose path changed in this round. */
  changed: number[];
  /** Advertisements rejected this round because the path already contained the receiver. */
  rejected: number;
  /** ASes whose next hops form a forwarding loop in this round. */
  loop: number[];
  note: string;
}

export interface PathVecResult {
  input: PathVecInput;
  nodes: string[];
  /** Links after the change. */
  after: PathVecLink[];
  /** Rounds the network took to settle from scratch before the change. */
  initialRounds: number;
  before: PathVecState;
  /** Round 0 is the settled state at the moment of the change, then one entry per round. */
  rounds: PathVecRound[];
  settled: boolean;
  settleRounds: number;
  /** Total path changes after the change (path exploration). */
  pathChanges: number;
  /** The AS whose path changed most often after the change, or −1. */
  explorer: number;
  explorerChanges: number;
  /** Its paths at the change and after each change, such as "B D → B C D → none". */
  explored: string;
  /** Advertisements rejected for loops after the change. */
  rejectedTotal: number;
  loopRounds: number;
  /** Rounds that hop-count distance vector (RIP, infinity 16) needs for the same change. */
  dvRounds: number;
  answer: string;
}

const NAME = /^[A-Za-z][A-Za-z0-9]{0,3}$/;

export function parsePathVector(f: { links: string; origin: string; change: string }): { values?: PathVecInput; error?: string } {
  const lines = f.links
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the links between ASes, one per line, such as A B.' };
  if (lines.length > PATHVEC_LIMITS.maxLinks) return { error: `Use at most ${PATHVEC_LIMITS.maxLinks} links.` };
  const links: PathVecLink[] = [];
  const nodes: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i]!.split(/[\s,–-]+/).filter(Boolean);
    if (parts.length !== 2 || !NAME.test(parts[0]!) || !NAME.test(parts[1]!))
      return { error: `Link ${i + 1}: write two AS names (a letter, then up to 3 letters or digits), such as A B.` };
    const [a, b] = [parts[0]!, parts[1]!];
    if (a === b) return { error: `Link ${i + 1}: a link joins two different ASes.` };
    const key = [a, b].sort().join(' ');
    if (seen.has(key)) return { error: `Link ${i + 1}: ${a}–${b} is listed twice.` };
    seen.add(key);
    for (const x of [a, b]) if (!nodes.includes(x)) nodes.push(x);
    links.push({ a, b });
  }
  if (nodes.length > PATHVEC_LIMITS.maxNodes) return { error: `Use at most ${PATHVEC_LIMITS.maxNodes} ASes.` };
  const origin = f.origin.trim();
  if (!nodes.includes(origin)) return { error: `The origin must be one of the ASes: ${nodes.join(', ')}.` };
  const cp = f.change.trim().split(/[\s,]+/);
  if (cp.length !== 3 || !/^(fail|add)$/i.test(cp[2]!)) return { error: 'Write the change as two ASes and fail or add, such as B D fail.' };
  const [ca, cb] = [cp[0]!, cp[1]!];
  const kind = cp[2]!.toLowerCase() as 'fail' | 'add';
  if (kind === 'fail') {
    const l = links.find((x) => (x.a === ca && x.b === cb) || (x.a === cb && x.b === ca));
    if (!l) return { error: `There is no link ${ca}–${cb} to fail.` };
    return { values: { links, origin, change: { a: l.a, b: l.b, kind } } };
  }
  for (const x of [ca, cb]) if (!nodes.includes(x)) return { error: `A new link must join two ASes already listed; ${x} is not one of them.` };
  if (ca === cb) return { error: 'A new link joins two different ASes.' };
  if (seen.has([ca, cb].sort().join(' '))) return { error: `The link ${ca}–${cb} already exists: fail it, or add a different one.` };
  if (links.length >= PATHVEC_LIMITS.maxLinks) return { error: `Use at most ${PATHVEC_LIMITS.maxLinks} links, counting the new one.` };
  return { values: { links, origin, change: { a: ca, b: cb, kind } } };
}

function adjacency(nodes: string[], links: PathVecLink[]): number[][] {
  const adj = nodes.map(() => [] as number[]);
  for (const l of links) {
    const a = nodes.indexOf(l.a);
    const b = nodes.indexOf(l.b);
    adj[a]!.push(b);
    adj[b]!.push(a);
  }
  return adj;
}

function step(s: PathVecState, adj: number[][], o: number, nodes: string[]): { state: PathVecState; rejected: number } {
  let rejected = 0;
  const paths = s.paths.map((cur, u) => {
    if (u === o) return [o];
    let best: number[] | null = null;
    const ties: number[] = [];
    for (const v of adj[u]!) {
      const pv = s.paths[v];
      if (!pv) continue;
      if (pv.includes(u)) {
        rejected++;
        continue;
      }
      if (!best || pv.length + 1 < best.length) {
        best = [u, ...pv];
        ties.length = 0;
        ties.push(v);
      } else if (pv.length + 1 === best.length) ties.push(v);
    }
    if (!best) return null;
    const keep = cur && cur.length > 1 && ties.includes(cur[1]!) ? cur[1]! : ties.reduce((m, v) => (nodes[v]! < nodes[m]! ? v : m));
    return [u, ...s.paths[keep]!];
  });
  return { state: { paths }, rejected };
}

function samePath(p: number[] | null, q: number[] | null): boolean {
  if (!p || !q) return p === q;
  return p.length === q.length && p.every((x, i) => x === q[i]);
}

/** ASes on a cycle of next hops (each forwards to the next AS on its own path). */
function forwardingLoops(s: PathVecState, o: number): number[] {
  const next = s.paths.map((p, u) => (u === o || !p ? -1 : p[1]!));
  const out: number[] = [];
  for (let u = 0; u < next.length; u++) {
    let x = next[u]!;
    for (let k = 0; k < next.length && x >= 0 && x !== u && x !== o; k++) x = next[x]!;
    if (x === u) out.push(u);
  }
  return out;
}

export function showPath(nodes: string[], p: number[] | null): string {
  return p ? p.map((i) => nodes[i]).join(' ') : 'none';
}

export function solvePathVector(input: PathVecInput): PathVecResult {
  const { links, origin, change } = input;
  const nodes: string[] = [];
  for (const l of links) for (const x of [l.a, l.b]) if (!nodes.includes(x)) nodes.push(x);
  const o = nodes.indexOf(origin);
  const same = (p: PathVecState, q: PathVecState) => p.paths.every((x, i) => samePath(x, q.paths[i]!));
  const adj0 = adjacency(nodes, links);
  let s: PathVecState = { paths: nodes.map((_, i) => (i === o ? [o] : null)) };
  let initialRounds = 0;
  for (let k = 0; k < PATHVEC_LIMITS.maxRounds; k++) {
    const n = step(s, adj0, o, nodes).state;
    if (same(n, s)) break;
    s = n;
    initialRounds++;
  }
  const before = s;
  const isChanged = (l: PathVecLink) => (l.a === change.a && l.b === change.b) || (l.a === change.b && l.b === change.a);
  const after = change.kind === 'fail' ? links.filter((l) => !isChanged(l)) : [...links, { a: change.a, b: change.b }];
  const adj = adjacency(nodes, after);
  const what = change.kind === 'fail' ? `the link ${change.a}–${change.b} fails` : `a new link ${change.a}–${change.b} comes up`;
  const rounds: PathVecRound[] = [{ round: 0, ...before, changed: [], rejected: 0, loop: forwardingLoops(before, o), note: `AS paths to ${origin} have settled. Now ${what}.` }];
  let settled = false;
  for (let k = 1; k <= PATHVEC_LIMITS.maxRounds; k++) {
    const { state: n, rejected } = step(s, adj, o, nodes);
    if (same(n, s)) {
      settled = true;
      break;
    }
    const changed = nodes.map((_, i) => i).filter((i) => !samePath(n.paths[i]!, s.paths[i]!));
    const loop = forwardingLoops(n, o);
    const parts = changed.map((i) => `${nodes[i]} → ${n.paths[i] ? showPath(nodes, n.paths[i]!) : 'no route'}`);
    const rej = rejected ? ` ${rejected} advertisement${rejected === 1 ? '' : 's'} rejected for containing the receiver.` : '';
    const lp = loop.length ? ` Forwarding loop: ${loop.map((i) => nodes[i]).join(', ')}.` : '';
    rounds.push({ round: k, ...n, changed, rejected, loop, note: `Round ${k}: ${parts.join(', ')}.${rej}${lp}` });
    s = n;
  }
  const settleRounds = rounds.length - 1;
  const pathChanges = rounds.reduce((t, x) => t + x.changed.length, 0);
  const rejectedTotal = rounds.reduce((t, x) => t + x.rejected, 0);
  const loopRounds = rounds.filter((x) => x.round > 0 && x.loop.length).length;
  let explorer = -1;
  let explorerChanges = 0;
  for (let i = 0; i < nodes.length; i++) {
    const k = rounds.filter((x) => x.changed.includes(i)).length;
    if (k > explorerChanges) {
      explorerChanges = k;
      explorer = i;
    }
  }
  let explored = '';
  if (explorer >= 0) {
    const seq = [rounds[0]!.paths[explorer]!];
    for (let j = 1; j < rounds.length; j++) if (rounds[j]!.changed.includes(explorer)) seq.push(rounds[j]!.paths[explorer]!);
    explored = seq.map((p) => showPath(nodes, p)).join(' → ');
  }
  // The same change under hop-count distance vector (RIP, infinity 16), for comparison.
  const dvLinks: CountInfLink[] = links.map((l) => ({ ...l, cost: 1 }));
  if (change.kind === 'add') dvLinks.push({ a: change.a, b: change.b, cost: 1000 });
  const dv = solveCountInf({ links: dvLinks, change: { a: change.a, b: change.b, newCost: change.kind === 'fail' ? null : 1 }, dest: origin, infinity: 16, method: 'plain' });
  const dvRounds = dv.settleRounds;
  const unreachable = nodes.filter((_, i) => i !== o && !s.paths[i]);
  let answer: string;
  if (!settled) answer = `After ${what}, the AS paths to ${origin} had not settled after ${PATHVEC_LIMITS.maxRounds} rounds.`;
  else if (settleRounds === 0) answer = `No AS path to ${origin} changes when ${what}.`;
  else {
    const end = unreachable.length ? `${unreachable.join(', ')} end${unreachable.length === 1 ? 's' : ''} with no route` : 'every AS still has a route';
    const exp = explorerChanges >= 2 ? ` Path exploration: ${nodes[explorer]}’s path changed ${explorerChanges} times (${explored}).` : '';
    const rej = rejectedTotal ? ` Loop detection rejected ${rejectedTotal} advertisement${rejectedTotal === 1 ? '' : 's'}.` : '';
    const lp = loopRounds ? ` A short forwarding loop existed in ${loopRounds} round${loopRounds === 1 ? '' : 's'}.` : '';
    answer = `After ${what}, the AS paths to ${origin} settle in ${settleRounds} round${settleRounds === 1 ? '' : 's'} with ${pathChanges} path change${pathChanges === 1 ? '' : 's'}: ${end}.${exp}${rej}${lp}`;
  }
  return { input, nodes, after, initialRounds, before, rounds, settled, settleRounds, pathChanges, explorer, explorerChanges, explored, rejectedTotal, loopRounds, dvRounds, answer };
}

/** Fewest AS hops from every AS to the origin by breadth-first search, or −1 (for tests and checks). */
export function pathVectorHops(nodes: string[], links: PathVecLink[], origin: string): number[] {
  const adj = adjacency(nodes, links);
  const d = nodes.map(() => -1);
  const o = nodes.indexOf(origin);
  d[o] = 0;
  const q = [o];
  while (q.length) {
    const u = q.shift()!;
    for (const v of adj[u]!) if (d[v]! < 0) {
      d[v] = d[u]! + 1;
      q.push(v);
    }
  }
  return d;
}
