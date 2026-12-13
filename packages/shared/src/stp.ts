/**
 * Spanning Tree Protocol (IEEE 802.1D) on switches joined by point-to-point links.
 *   1. The root bridge is the one with the lowest bridge ID.
 *   2. Every other bridge finds its root path cost (the cheapest total link cost to the root) and its
 *      root port: the port on a cheapest path, ties broken by the lower neighbour bridge ID.
 *   3. On every link the designated port belongs to the end with the lower root path cost, ties broken
 *      by the lower bridge ID. All ports of the root bridge are designated.
 *   4. A port that is neither a root port nor designated is blocked, so loops are cut and the active
 *      links form a spanning tree.
 * Deterministic, no AI.
 */

export const STP_LIMITS = { maxBridges: 10, maxLinks: 16, maxCost: 65535, maxId: 65535, maxName: 4 } as const;

export interface StpLink {
  a: string;
  b: string;
  cost: number;
}

export interface StpInput {
  /** Bridge names with their IDs (priority and MAC folded into one number). */
  bridges: { name: string; id: number }[];
  links: StpLink[];
}

export type StpRole = 'root' | 'designated' | 'blocked';

export interface StpPort {
  bridge: string;
  /** The link this port is on (index into links). */
  link: number;
  role: StpRole;
}

export interface StpLinkResult extends StpLink {
  /** Role of the port at end a and at end b. */
  roleA: StpRole;
  roleB: StpRole;
  active: boolean;
}

export interface StpBridgeResult {
  name: string;
  id: number;
  /** Root path cost. */
  cost: number;
  /** Index of the link holding the root port (null on the root bridge). */
  rootLink: number | null;
  /** Neighbour through the root port. */
  via: string | null;
}

export interface StpResult {
  input: StpInput;
  root: string;
  bridges: StpBridgeResult[];
  links: StpLinkResult[];
  blocked: number;
  steps: string[];
  answer: string;
}

export function parseStp(bridgesText: string, linksText: string): { values?: StpInput; error?: string } {
  const L = STP_LIMITS;
  const bparts = bridgesText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s !== '');
  if (bparts.length < 2 || bparts.length > L.maxBridges) return { error: 'List 2 to 10 bridges with their IDs, like "A 4096, B 32768".' };
  const bridges: { name: string; id: number }[] = [];
  for (const part of bparts) {
    const m = /^([A-Za-z][A-Za-z0-9]*)\s*[:=]?\s+(\S+)$|^([A-Za-z][A-Za-z0-9]*)\s*[:=]\s*(\S+)$/.exec(part);
    if (!m) return { error: `"${part}" needs a bridge name and its ID, like "A 4096".` };
    const name = (m[1] ?? m[3])!;
    const idText = (m[2] ?? m[4])!;
    if (name.length > L.maxName) return { error: `The bridge name "${name}" is too long: use at most 4 letters or digits.` };
    const id = Number(idText);
    if (!/^\d+$/.test(idText) || id > L.maxId) return { error: `The ID of ${name} must be a whole number from 0 to 65535.` };
    if (bridges.some((b) => b.name === name)) return { error: `Bridge ${name} is listed twice.` };
    if (bridges.some((b) => b.id === id)) return { error: `Bridges ${bridges.find((b) => b.id === id)!.name} and ${name} have the same ID ${id}: bridge IDs must be unique.` };
    bridges.push({ name, id });
  }
  const lparts = linksText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s !== '');
  if (lparts.length < 1 || lparts.length > L.maxLinks) return { error: 'List 1 to 16 links with their costs, like "A-B 19".' };
  const links: StpLink[] = [];
  for (const part of lparts) {
    const m = /^([A-Za-z][A-Za-z0-9]*)\s*[-–]\s*([A-Za-z][A-Za-z0-9]*)\s+(\S+)$/.exec(part);
    if (!m) return { error: `"${part}" needs two bridges and a cost, like "A-B 19".` };
    const [, a, b, costText] = m as unknown as [string, string, string, string];
    for (const x of [a, b]) if (!bridges.some((br) => br.name === x)) return { error: `The link ${a}-${b} uses bridge ${x}, which is not in the bridge list.` };
    if (a === b) return { error: `The link ${a}-${b} joins a bridge to itself.` };
    const cost = Number(costText);
    if (!/^\d+$/.test(costText) || cost < 1 || cost > L.maxCost) return { error: `The cost of ${a}-${b} must be a whole number from 1 to 65535.` };
    if (links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return { error: `${a} and ${b} are joined twice: use one link between two bridges.` };
    links.push({ a, b, cost });
  }
  // Connected?
  const seen = new Set([bridges[0]!.name]);
  const queue = [bridges[0]!.name];
  while (queue.length) {
    const x = queue.shift()!;
    for (const l of links) {
      const y = l.a === x ? l.b : l.b === x ? l.a : null;
      if (y && !seen.has(y)) {
        seen.add(y);
        queue.push(y);
      }
    }
  }
  const lost = bridges.filter((b) => !seen.has(b.name));
  if (lost.length) return { error: `${lost.map((b) => b.name).join(', ')} ${lost.length === 1 ? 'is' : 'are'} not connected to ${bridges[0]!.name}: every bridge must be reachable.` };
  return { values: { bridges, links } };
}

export function solveStp(input: StpInput): StpResult {
  const { bridges, links } = input;
  const idOf = new Map(bridges.map((b) => [b.name, b.id]));
  const root = [...bridges].sort((x, y) => x.id - y.id)[0]!;
  // Dijkstra from the root.
  const dist = new Map<string, number>(bridges.map((b) => [b.name, Infinity]));
  dist.set(root.name, 0);
  const done = new Set<string>();
  while (done.size < bridges.length) {
    let u: string | null = null;
    for (const b of bridges) if (!done.has(b.name) && (u === null || dist.get(b.name)! < dist.get(u)!)) u = b.name;
    done.add(u!);
    for (const l of links) {
      const v = l.a === u ? l.b : l.b === u ? l.a : null;
      if (v && dist.get(u!)! + l.cost < dist.get(v)!) dist.set(v, dist.get(u!)! + l.cost);
    }
  }
  const results: StpBridgeResult[] = bridges.map((b) => {
    if (b.name === root.name) return { name: b.name, id: b.id, cost: 0, rootLink: null, via: null };
    let best: { link: number; via: string; cost: number; vid: number } | null = null;
    links.forEach((l, i) => {
      const v = l.a === b.name ? l.b : l.b === b.name ? l.a : null;
      if (!v) return;
      const cost = dist.get(v)! + l.cost;
      const vid = idOf.get(v)!;
      if (!best || cost < best.cost || (cost === best.cost && vid < best.vid)) best = { link: i, via: v, cost, vid };
    });
    const bb = best as unknown as { link: number; via: string; cost: number };
    return { name: b.name, id: b.id, cost: bb.cost, rootLink: bb.link, via: bb.via };
  });
  const res = new Map(results.map((r) => [r.name, r]));
  const linkResults: StpLinkResult[] = links.map((l, i) => {
    const ra = res.get(l.a)!;
    const rb = res.get(l.b)!;
    const aWins = ra.cost < rb.cost || (ra.cost === rb.cost && ra.id < rb.id);
    const other = aWins ? rb : ra;
    const otherRole: StpRole = other.rootLink === i ? 'root' : 'blocked';
    const roleA: StpRole = aWins ? 'designated' : otherRole;
    const roleB: StpRole = aWins ? otherRole : 'designated';
    return { ...l, roleA, roleB, active: otherRole === 'root' };
  });
  const blocked = linkResults.filter((l) => !l.active).length;
  const nonRoot = results.filter((r) => r.name !== root.name);
  const steps = [
    `Root bridge: ${root.name}, with the lowest ID (${root.id}). All its ports are designated.`,
    `Root path costs (cheapest total cost to ${root.name}): ${results.map((r) => `${r.name} ${r.cost}`).join(', ')}.`,
    ...nonRoot.map((r) => `${r.name}: root port towards ${r.via} (cost ${links[r.rootLink!]!.cost} + ${r.via}'s ${res.get(r.via!)!.cost} = ${r.cost}).`),
    ...linkResults.map((l) => {
      const des = l.roleA === 'designated' ? l.a : l.b;
      const oth = des === l.a ? l.b : l.a;
      const role = des === l.a ? l.roleB : l.roleA;
      return `Link ${l.a}-${l.b}: designated port on ${des} (root path cost ${res.get(des)!.cost}${res.get(des)!.cost === res.get(oth)!.cost ? `, tie broken by the lower ID ${res.get(des)!.id}` : ''}); ${oth}'s port is ${role === 'root' ? 'its root port' : 'blocked'}.`;
    }),
    `${links.length} links − (${bridges.length} − 1) = ${blocked} link${blocked === 1 ? '' : 's'} blocked, so the active links form a spanning tree with no loops.`,
  ];
  const blockedText = linkResults
    .filter((l) => !l.active)
    .map((l) => `${l.a}-${l.b} (at ${l.roleA === 'blocked' ? l.a : l.b})`)
    .join(', ');
  const answer = `Root bridge ${root.name}. ${blocked === 0 ? 'No port is blocked: the links already form a tree.' : `Blocked: ${blockedText}.`} Root ports: ${nonRoot.map((r) => `${r.name}→${r.via}`).join(', ')}.`;
  return { input, root: root.name, bridges: results, links: linkResults, blocked, steps, answer };
}
