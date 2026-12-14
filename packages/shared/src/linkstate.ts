/**
 * Link-state routing (as in OSPF): one router runs Dijkstra's algorithm on the whole topology it has
 * learnt from link-state packets, and turns the shortest-path tree into its forwarding table.
 * The textbook table: N′ (routers whose least cost is final), then D(v), p(v) for every other router.
 * Ties are broken by the router's name (alphabetical), so the run is deterministic. Costs are positive
 * whole numbers and links work both ways with the same cost. Deterministic, no AI.
 */

export const LINK_STATE_LIMITS = { maxRouters: 10, maxLinks: 20, maxCost: 999 } as const;

export interface LsLink {
  a: string;
  b: string;
  cost: number;
}

export interface LsInput {
  links: LsLink[];
  source: string;
}

export interface LsStep {
  step: number;
  /** The router that joined N′ in this step (null for the initialisation). */
  added: string | null;
  nPrime: string[];
  /** D(v) and p(v) after this step for every router but the source (Infinity = no path yet). */
  dist: Record<string, number>;
  prev: Record<string, string | null>;
  note: string;
}

export interface LsRoute {
  dest: string;
  cost: number;
  nextHop: string;
  path: string[];
}

export interface LsResult {
  input: LsInput;
  routers: string[];
  steps: LsStep[];
  routes: LsRoute[];
  unreachable: string[];
  answer: string;
}

const showD = (d: number) => (Number.isFinite(d) ? String(d) : '∞');

export function parseLinkState(linksText: string, sourceText: string): { values?: LsInput; error?: string } {
  const parts = linksText
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type the links, such as u-v 2, u-w 5.' };
  if (parts.length > LINK_STATE_LIMITS.maxLinks) return { error: `Use at most ${LINK_STATE_LIMITS.maxLinks} links.` };
  const links: LsLink[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const m = p.match(/^([A-Za-z][A-Za-z0-9]{0,2})\s*(?:-|–|\s)\s*([A-Za-z][A-Za-z0-9]{0,2})\s*[:=]?\s*(\S+)$/);
    if (!m) return { error: `"${p}" is not a link. Write two router names and a cost, such as u-v 2.` };
    const [, a, b, c] = m as unknown as [string, string, string, string];
    if (a === b) return { error: `A link joins two different routers (${a}-${b}).` };
    const cost = Number(c);
    if (!Number.isInteger(cost) || cost < 1 || cost > LINK_STATE_LIMITS.maxCost) return { error: `The cost of ${a}-${b} must be a whole number from 1 to ${LINK_STATE_LIMITS.maxCost}.` };
    const key = [a, b].sort().join('-');
    if (seen.has(key)) return { error: `The link ${a}-${b} is given twice.` };
    seen.add(key);
    links.push({ a, b, cost });
  }
  const routers = new Set(links.flatMap((l) => [l.a, l.b]));
  if (routers.size > LINK_STATE_LIMITS.maxRouters) return { error: `Use at most ${LINK_STATE_LIMITS.maxRouters} routers.` };
  const source = sourceText.trim();
  if (!source) return { error: 'Type the router that runs the algorithm (the source).' };
  if (!routers.has(source)) return { error: `Router "${source}" is not in any link.` };
  return { values: { links, source } };
}

const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function solveLinkState(input: LsInput): LsResult {
  const { links, source } = input;
  const routers = [...new Set(links.flatMap((l) => [l.a, l.b]))].sort(byName);
  const others = routers.filter((r) => r !== source);
  const adj = new Map<string, { to: string; cost: number }[]>(routers.map((r) => [r, []]));
  for (const l of links) {
    adj.get(l.a)!.push({ to: l.b, cost: l.cost });
    adj.get(l.b)!.push({ to: l.a, cost: l.cost });
  }
  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  for (const r of others) {
    const e = adj.get(source)!.find((x) => x.to === r);
    dist[r] = e ? e.cost : Infinity;
    prev[r] = e ? source : null;
  }
  const nPrime = [source];
  const steps: LsStep[] = [];
  const near = adj
    .get(source)!
    .map((e) => e.to)
    .sort(byName);
  steps.push({
    step: 0,
    added: null,
    nPrime: [...nPrime],
    dist: { ...dist },
    prev: { ...prev },
    note: `Start: N′ = {${source}}. Neighbours of ${source} get the link cost (${near.map((v) => `D(${v}) = ${dist[v]}`).join(', ')}); ${near.length === others.length ? 'every other router is a neighbour' : 'every other router starts at ∞'}.`,
  });
  for (;;) {
    const open = others.filter((r) => !nPrime.includes(r));
    if (!open.length) break;
    let w = open[0]!;
    for (const r of open) if (dist[r]! < dist[w]!) w = r;
    if (!Number.isFinite(dist[w]!)) break;
    const tied = open.filter((r) => r !== w && dist[r] === dist[w]);
    nPrime.push(w);
    const changes: string[] = [];
    for (const e of [...adj.get(w)!].sort((x, y) => byName(x.to, y.to))) {
      if (e.to === source || nPrime.includes(e.to)) continue;
      const via = dist[w]! + e.cost;
      if (via < dist[e.to]!) {
        changes.push(`D(${e.to}) ${showD(dist[e.to]!)} → ${via} via ${w}`);
        dist[e.to] = via;
        prev[e.to] = w;
      } else changes.push(`D(${e.to}) stays ${showD(dist[e.to]!)}${via === dist[e.to] ? ` (a tie through ${w} is ignored)` : ''}`);
    }
    steps.push({
      step: steps.length,
      added: w,
      nPrime: [...nPrime],
      dist: { ...dist },
      prev: { ...prev },
      note: `${w} has the least cost outside N′, D(${w}) = ${dist[w]}${tied.length ? ` (tied with ${tied.join(', ')}; the first name is taken)` : ''}, so ${w} joins N′. ${changes.length ? `Through ${w}: ${changes.join('; ')}.` : `${w} has no neighbours left outside N′.`}`,
    });
  }
  const routes: LsRoute[] = [];
  for (const r of others) {
    if (!Number.isFinite(dist[r]!)) continue;
    const path = [r];
    while (path[0] !== source) path.unshift(prev[path[0]!]!);
    routes.push({ dest: r, cost: dist[r]!, nextHop: path[1]!, path });
  }
  const unreachable = others.filter((r) => !Number.isFinite(dist[r]!));
  if (unreachable.length) steps.at(-1)!.note += ` Every router left outside N′ (${unreachable.join(', ')}) is still at ∞: no path reaches ${unreachable.length === 1 ? 'it' : 'them'}, so the algorithm stops.`;
  const groups = new Map<string, string[]>();
  for (const x of routes) groups.set(x.nextHop, [...(groups.get(x.nextHop) ?? []), x.dest]);
  const table = [...groups.entries()]
    .sort((a, b) => byName(a[0], b[0]))
    .map(([hop, ds]) => `${ds.join(', ')} → ${hop}`)
    .join('; ');
  const costs = [...routes]
    .sort((a, b) => a.cost - b.cost || byName(a.dest, b.dest))
    .map((x) => `${x.dest} ${x.cost}`)
    .join(', ');
  const answer = routes.length
    ? `Least costs from ${source}: ${costs}. Forwarding table of ${source}: ${table}.${unreachable.length ? ` Not reachable: ${unreachable.join(', ')}.` : ''}`
    : `${source} has no route to any other router.`;
  return { input, routers, steps, routes, unreachable, answer };
}
