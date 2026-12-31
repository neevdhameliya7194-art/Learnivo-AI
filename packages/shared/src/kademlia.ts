/**
 * Kademlia, the distributed hash table behind BitTorrent: distance = XOR of two IDs. A node keeps
 * up to k contacts for each distance range 2^i … 2^(i+1) − 1 (a k-bucket). A lookup keeps moving to
 * the known contact closest to the key. Deterministic, no AI.
 */

export const KAD_LIMITS = { minBits: 3, maxBits: 8, maxNodes: 12, maxK: 4 } as const;

export interface KadInput {
  bits: number;
  k: number;
  nodes: number[];
  from: number;
  key: number;
}

export interface KadBucket {
  /** Bucket i holds distances from 2^i to 2^(i+1) − 1. */
  i: number;
  contacts: number[];
  /** Nodes in this range that did not fit. */
  left: number[];
}

export interface KadHop {
  at: number;
  distance: number;
  buckets: KadBucket[];
  /** Closest known contact, or null when no contact is closer than this node. */
  next: number | null;
  note: string;
}

export interface KadResult {
  input: KadInput;
  hops: KadHop[];
  owner: number;
  /** All nodes, closest to the key first. */
  ranking: { node: number; distance: number }[];
  answer: string;
}

export const KAD_EXAMPLES: { label: string; bits: string; k: string; nodes: string; from: string; key: string }[] = [
  { label: 'Ten nodes', bits: '5', k: '1', nodes: '1 4 7 10 13 18 21 24 28 30', from: '1', key: '29' },
  { label: 'More contacts', bits: '5', k: '3', nodes: '1 4 7 10 13 18 21 24 28 30', from: '1', key: '29' },
  { label: 'Near in number, far in XOR', bits: '4', k: '1', nodes: '1 3 7 9 14', from: '3', key: '8' },
];

export const kadBin = (v: number, bits: number): string => v.toString(2).padStart(bits, '0');

export function parseKad(t: { bits: string; k: string; nodes: string; from: string; key: string }): { values?: KadInput; error?: string } {
  const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const [bits, k] = [whole(t.bits), whole(t.k)];
  if (!(bits >= KAD_LIMITS.minBits && bits <= KAD_LIMITS.maxBits)) return { error: `The ID length is ${KAD_LIMITS.minBits} to ${KAD_LIMITS.maxBits} bits.` };
  if (!(k >= 1 && k <= KAD_LIMITS.maxK)) return { error: `Contacts in a bucket: a whole number from 1 to ${KAD_LIMITS.maxK}.` };
  const top = 2 ** bits - 1;
  const words = t.nodes.split(/[\s,]+/).filter(Boolean);
  const nodes = words.map(whole);
  const bad = nodes.findIndex((v) => !(v <= top));
  if (bad >= 0) return { error: `“${words[bad]}” is not an ID. With ${bits} bits, IDs run from 0 to ${top}.` };
  if (nodes.length < 2 || nodes.length > KAD_LIMITS.maxNodes) return { error: `Give 2 to ${KAD_LIMITS.maxNodes} nodes.` };
  const twice = nodes.find((v, i) => nodes.indexOf(v) !== i);
  if (twice !== undefined) return { error: `Node ${twice} is listed twice.` };
  const [from, key] = [whole(t.from), whole(t.key)];
  if (!nodes.includes(from)) return { error: 'The lookup must start at one of the nodes.' };
  if (!(key <= top)) return { error: `The key is a whole number from 0 to ${top}.` };
  return { values: { bits, k, nodes: nodes.sort((a, b) => a - b), from, key } };
}

/** The buckets of one node. When more than k nodes fit a range, the lowest IDs are kept. */
export function kadBuckets(node: number, nodes: number[], bits: number, k: number): KadBucket[] {
  return Array.from({ length: bits }, (_, i) => {
    const range = nodes.filter((v) => v !== node && Math.floor(Math.log2(v ^ node)) === i).sort((a, b) => a - b);
    return { i, contacts: range.slice(0, k), left: range.slice(k) };
  });
}

export function solveKad(input: KadInput): KadResult {
  const { bits, k, nodes, key } = input;
  const ranking = nodes.map((node) => ({ node, distance: node ^ key })).sort((a, b) => a.distance - b.distance);
  const hops: KadHop[] = [];
  let at: number | null = input.from;
  while (at !== null) {
    const here: number = at;
    const buckets = kadBuckets(here, nodes, bits, k);
    const known = buckets.flatMap((b) => b.contacts).sort((a, b) => (a ^ key) - (b ^ key));
    const best = known[0]!;
    const distance = here ^ key;
    const next = (best ^ key) < distance ? best : null;
    const d = `Node ${here} is ${here} XOR ${key} = ${distance} from the key.`;
    hops.push({ at: here, distance, buckets, next, note: next === null ? `${d} No contact is closer, so node ${here} keeps the key.` : `${d} Its closest contact is node ${next}, at distance ${next ^ key}. Ask node ${next}.` });
    at = next;
  }
  const owner = hops.at(-1)!.at;
  const n = hops.length - 1;
  return { input, hops, owner, ranking, answer: `Key ${key} belongs to node ${owner}, at distance ${owner ^ key}. The lookup from node ${input.from} takes ${n} hop${n === 1 ? '' : 's'}.` };
}
