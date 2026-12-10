/**
 * Consistent hashing on a ring of 0…359 (degrees, so it can be drawn). Servers, each with a few
 * virtual nodes, and keys are placed by a fixed hash (FNV-1a, then mixed); a key belongs to the first server point
 * clockwise from it. Then one server is removed or added, and the lab shows which keys move —
 * compared with plain "hash mod N". Deterministic, no AI.
 */

export const RING = 360;
export const CONSISTENT_LIMITS = { maxServers: 8, maxKeys: 40, maxVirtual: 8 } as const;

export interface ConsistentInput {
  servers: string[];
  keys: string[];
  /** Points per server on the ring. */
  virtual: number;
  /** Change to compare: remove one server, or add a new one. */
  change: { kind: 'remove' | 'add'; server: string };
}

export interface RingPoint {
  pos: number;
  server: string;
  label: string;
}

export interface KeyPlace {
  key: string;
  pos: number;
  before: string;
  after: string;
  modBefore: string;
  modAfter: string;
}

export interface ConsistentResult {
  input: ConsistentInput;
  before: RingPoint[];
  after: RingPoint[];
  keys: KeyPlace[];
  moved: number;
  modMoved: number;
  /** Keys per server before the change. */
  load: { server: string; keys: number }[];
  answer: string;
}

/** FNV-1a, 32-bit. */
export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** FNV-1a followed by the MurmurHash3 finaliser, so similar names (A#0, A#1) spread round the ring. */
export function ringHash(text: string): number {
  let h = fnv1a(text);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export const ringPos = (text: string) => ringHash(text) % RING;

function points(servers: string[], virtual: number): RingPoint[] {
  const pts: RingPoint[] = [];
  for (const s of servers)
    for (let v = 0; v < virtual; v++) {
      const label = virtual === 1 ? s : `${s}#${v}`;
      pts.push({ pos: ringPos(label), server: s, label });
    }
  // Same position: the label that sorts first wins, so the result never depends on input order.
  return pts.sort((a, b) => a.pos - b.pos || (a.label < b.label ? -1 : 1));
}

export function ownerOf(pts: RingPoint[], pos: number): string {
  return (pts.find((p) => p.pos >= pos) ?? pts[0]!).server;
}

const words = (t: string) =>
  t
    .split(/[\s,]+/)
    .map((w) => w.trim())
    .filter(Boolean);

export function parseConsistent(serversText: string, keysText: string, virtualText: string, kind: 'remove' | 'add', changeText: string): { values?: ConsistentInput; error?: string } {
  const servers = [...new Set(words(serversText))];
  if (servers.length < 2) return { error: 'Name at least two servers, such as A B C.' };
  if (servers.length > CONSISTENT_LIMITS.maxServers) return { error: `Use at most ${CONSISTENT_LIMITS.maxServers} servers.` };
  const keys = [...new Set(words(keysText))];
  if (!keys.length) return { error: 'Type some keys to place, such as user1 user2 cart9.' };
  if (keys.length > CONSISTENT_LIMITS.maxKeys) return { error: `Use at most ${CONSISTENT_LIMITS.maxKeys} keys.` };
  const virtual = Number(virtualText.trim());
  if (!Number.isInteger(virtual) || virtual < 1 || virtual > CONSISTENT_LIMITS.maxVirtual) return { error: `Give each server 1 to ${CONSISTENT_LIMITS.maxVirtual} points on the ring.` };
  const server = changeText.trim();
  if (!server) return { error: kind === 'remove' ? 'Name the server to remove.' : 'Name the new server to add.' };
  if (kind === 'remove' && !servers.includes(server)) return { error: `There is no server "${server}" to remove. The servers are ${servers.join(', ')}.` };
  if (kind === 'add' && servers.includes(server)) return { error: `Server "${server}" is already on the ring. Add one with a new name.` };
  if (kind === 'add' && servers.length >= CONSISTENT_LIMITS.maxServers) return { error: `There are already ${CONSISTENT_LIMITS.maxServers} servers, the most allowed.` };
  return { values: { servers, keys, virtual, change: { kind, server } } };
}

export function solveConsistent(input: ConsistentInput): ConsistentResult {
  const { servers, keys, virtual, change } = input;
  const afterServers = change.kind === 'remove' ? servers.filter((s) => s !== change.server) : [...servers, change.server];
  const before = points(servers, virtual);
  const after = points(afterServers, virtual);
  const places: KeyPlace[] = keys.map((key) => {
    const pos = ringPos(key);
    const h = ringHash(key);
    return { key, pos, before: ownerOf(before, pos), after: ownerOf(after, pos), modBefore: servers[h % servers.length]!, modAfter: afterServers[h % afterServers.length]! };
  });
  const moved = places.filter((p) => p.before !== p.after).length;
  const modMoved = places.filter((p) => p.modBefore !== p.modAfter).length;
  const load = servers.map((s) => ({ server: s, keys: places.filter((p) => p.before === s).length }));
  const verb = change.kind === 'remove' ? `Removing ${change.server}` : `Adding ${change.server}`;
  const answer = `${verb} moves ${moved} of ${keys.length} keys on the ring; hash mod N would move ${modMoved}.`;
  return { input, before, after, keys: places, moved, modMoved, load, answer };
}
