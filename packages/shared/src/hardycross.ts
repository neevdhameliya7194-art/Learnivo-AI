/**
 * Hardy Cross method for looped pipe networks. Head loss in a pipe: h = K·Q·|Q|^(n−1).
 * Start with any flows that balance at every node. For each loop, ΔQ = −Σh ÷ Σ(n·K·|Q|^(n−1)), signs taken
 * clockwise round the loop; a pipe in two loops gets both corrections. All loops of a round use the same flows,
 * as in the textbook tables. Loops are found automatically (shortest independent ones). Deterministic, no AI.
 */

export interface HcPipe {
  from: string;
  to: string;
  k: number;
  /** Assumed flow, positive from `from` to `to`. */
  q: number;
}

export interface HcInput {
  pipes: HcPipe[];
  n: number;
}

export interface HcLoopStep {
  sumH: number;
  /** Σ n·K·|Q|^(n−1). */
  sumD: number;
  dq: number;
}

export interface HcRound {
  /** Flows at the start of the round, and their head losses. */
  q: number[];
  h: number[];
  loops: HcLoopStep[];
}

export interface HcResult {
  input: HcInput;
  nodes: string[];
  /** Nodes of each loop in order, and its pipes with +1 (same direction) or −1. */
  loops: { nodes: string[]; pipes: { i: number; sign: 1 | -1 }[] }[];
  /** Water fed in (+) or drawn off (−) at each node; the corrections never change it. */
  supply: number[];
  /** The last round is the settled one: its corrections are too small to matter. */
  rounds: HcRound[];
  settled: boolean;
  final: number[];
  answer: string;
}

export const HARDYCROSS_LIMITS = { nodes: 9, pipes: 12, rounds: 60 } as const;
export const showHc = (v: number, digits = 4): string => String(Number((Math.abs(v) < 1e-9 ? 0 : v).toPrecision(digits)) + 0).replace('-', '−');
export const hcLoss = (k: number, q: number, n: number): number => k * q * Math.abs(q) ** (n - 1);

/** Shortest independent loops: for every pipe and node the short round trip, taken in order of length. */
function findLoops(nodes: string[], pipes: HcPipe[]): HcResult['loops'] {
  const at = (x: string) => nodes.indexOf(x);
  const next = nodes.map((x) => pipes.flatMap((p, i) => (p.from === x ? [{ to: at(p.to), i }] : p.to === x ? [{ to: at(p.from), i }] : [])));
  /** Shortest way from a to every node, as lists of nodes. */
  const ways = nodes.map((_, a) => {
    const path: (number[] | null)[] = nodes.map(() => null);
    path[a] = [a];
    const queue = [a];
    for (const u of queue) for (const e of next[u]!) {
        if (path[e.to]) continue;
        path[e.to] = [...path[u]!, e.to];
        queue.push(e.to);
      }
    return path;
  });
  const pipeOf = (u: number, v: number) => next[u]!.find((e) => e.to === v)!.i;
  const found: number[][] = [];
  for (const p of pipes)
    for (let x = 0; x < nodes.length; x++) {
      const [a, b] = [ways[x]![at(p.from)]!, ways[x]![at(p.to)]!];
      if (a.filter((u) => b.includes(u)).length !== 1 || a.length + b.length < 4) continue;
      found.push([...a, ...b.slice(1).reverse()]);
    }
  found.sort((a, b) => a.length - b.length);
  const basis: number[] = [];
  const out: HcResult['loops'] = [];
  for (const ring of found) {
    let mask = 0;
    ring.forEach((u, i) => (mask ^= 1 << pipeOf(u, ring[(i + 1) % ring.length]!)));
    let m = mask;
    for (const b of basis) m = Math.min(m, m ^ b);
    if (!m) continue;
    basis.push(m);
    basis.sort((a, b) => b - a);
    // Start at the first name and go on to the smaller neighbour, so that a square reads A B C D.
    const start = ring.indexOf(Math.min(...ring));
    let turn = ring.slice(start).concat(ring.slice(0, start));
    if (turn[1]! > turn.at(-1)!) turn = [turn[0]!, ...turn.slice(1).reverse()];
    out.push({
      nodes: turn.map((u) => nodes[u]!),
      pipes: turn.map((u, i) => {
        const id = pipeOf(u, turn[(i + 1) % turn.length]!);
        return { i: id, sign: at(pipes[id]!.from) === u ? 1 : -1 };
      }),
    });
  }
  return out.sort((a, b) => a.nodes.join('').localeCompare(b.nodes.join('')));
}

export function solveHc(input: HcInput): HcResult {
  const { pipes, n } = input;
  const nodes = [...new Set(pipes.flatMap((p) => [p.from, p.to]))].sort();
  const loops = findLoops(nodes, pipes);
  const supply = nodes.map((x) => pipes.reduce((s, p) => s + (p.from === x ? p.q : p.to === x ? -p.q : 0), 0));
  const rounds: HcRound[] = [];
  let q = pipes.map((p) => p.q);
  let settled = false;
  while (rounds.length < HARDYCROSS_LIMITS.rounds && !settled) {
    const now = q;
    const h = pipes.map((p, i) => hcLoss(p.k, now[i]!, n));
    const steps = loops.map((l): HcLoopStep => {
      const sumH = l.pipes.reduce((s, e) => s + e.sign * h[e.i]!, 0);
      const sumD = l.pipes.reduce((s, e) => s + n * pipes[e.i]!.k * Math.abs(now[e.i]!) ** (n - 1), 0);
      return { sumH, sumD, dq: sumD ? -sumH / sumD : 0 };
    });
    rounds.push({ q: now, h, loops: steps });
    settled = Math.max(...steps.map((s) => Math.abs(s.dq))) <= 1e-4 * Math.max(...now.map(Math.abs));
    if (!settled) {
      q = now.slice();
      loops.forEach((l, j) => l.pipes.forEach((e) => (q[e.i]! += e.sign * steps[j]!.dq)));
    }
  }
  const big = q.reduce((b, v, i) => (Math.abs(v) > Math.abs(q[b]!) + 1e-9 ? i : b), 0);
  const [from, to] = q[big]! >= 0 ? [pipes[big]!.from, pipes[big]!.to] : [pipes[big]!.to, pipes[big]!.from];
  const count = rounds.length - 1;
  const answer = settled
    ? `${count ? `The flows settle after ${count} round${count === 1 ? '' : 's'} of corrections` : 'The assumed flows are already right'}. The largest is ${showHc(Math.abs(q[big]!))}, from ${from} to ${to}.`
    : `The flows have not settled after ${HARDYCROSS_LIMITS.rounds} rounds. Try other starting flows.`;
  return { input, nodes, loops, supply, rounds, settled, final: q, answer };
}

export function parseHc(pipeText: string, n: number): { values?: HcInput; error?: string } {
  const parts = pipeText.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 3) return { error: 'Type at least three pipes, such as AB 2 60 (from A to B, K = 2, assumed flow 60).' };
  if (parts.length > HARDYCROSS_LIMITS.pipes) return { error: `Use at most ${HARDYCROSS_LIMITS.pipes} pipes.` };
  const pipes: HcPipe[] = [];
  for (const s of parts) {
    const m = /^([a-z])\s*([a-z])\s+(\d*\.?\d+)\s+([-−]?\d*\.?\d+)$/i.exec(s);
    if (!m) return { error: `"${s.slice(0, 20)}" is not a pipe. Type two letters, K and the assumed flow, such as AB 2 60.` };
    const [from, to] = [m[1]!.toUpperCase(), m[2]!.toUpperCase()];
    const [k, q] = [Number(m[3]), Number(m[4]!.replace('−', '-'))];
    if (from === to) return { error: `The pipe ${from}${to} starts and ends at the same node.` };
    if (pipes.some((p) => (p.from === from && p.to === to) || (p.from === to && p.to === from))) return { error: `There are two pipes between ${from} and ${to}. Combine them into one first.` };
    if (!(k >= 0.0001 && k <= 1e6)) return { error: `K of the pipe ${from}${to} must be 0.0001 to 1000000.` };
    if (Math.abs(q) > 1e5) return { error: `The flow in the pipe ${from}${to} must be at most 100000.` };
    pipes.push({ from, to, k, q });
  }
  const seen = new Set([pipes[0]!.from]);
  for (let i = 0; i < pipes.length; i++) for (const p of pipes) if (seen.has(p.from) || seen.has(p.to)) seen.add(p.from).add(p.to);
  const nodes = new Set(pipes.flatMap((p) => [p.from, p.to]));
  if (nodes.size > HARDYCROSS_LIMITS.nodes) return { error: `Use at most ${HARDYCROSS_LIMITS.nodes} nodes.` };
  if (seen.size < nodes.size) return { error: `No pipe joins ${[...nodes].find((x) => !seen.has(x))} to ${pipes[0]!.from}. The network must hang together.` };
  if (pipes.length < nodes.size) return { error: 'There is no loop, so the assumed flows are the only possible ones.' };
  if (pipes.every((p) => p.q === 0)) return { error: 'At least one assumed flow must not be 0.' };
  return { values: { pipes, n } };
}
