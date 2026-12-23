/**
 * Chord distributed hash table: nodes and keys on a ring of 2^m numbers, finger tables, and a
 * lookup that jumps from node to node. Deterministic, no AI.
 */
export interface ChordInput {
  /** The ring has 2^bits places. */
  bits: number;
  nodes: number[];
  start: number;
  key: number;
}

export interface ChordFinger {
  /** Row i of the table, from 0: it looks 2^i places ahead. */
  i: number;
  from: number;
  node: number;
}

export interface ChordFrame {
  node: number;
  fingers: ChordFinger[];
  /** The row used for the next jump, if a finger was used. */
  used?: number;
  next?: number;
  note: string;
}

export interface ChordResult {
  input: ChordInput;
  owner: number;
  /** Nodes that handle the lookup, from the start to the owner. */
  path: number[];
  hops: number;
  /** Hops when every node knows only the next node on the ring. */
  slowHops: number;
  frames: ChordFrame[];
  lines: string[];
  answer: string;
}

const hopText = (n: number) => `${n} hop${n === 1 ? '' : 's'}`;
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** The first node at or after a place, going round the ring. The nodes are sorted. */
export function chordSuccessor(nodes: number[], place: number): number {
  return nodes.find((n) => n >= place) ?? nodes[0]!;
}

/** The finger table of a node: row i points to the first node at least 2^i places ahead. */
export function chordFingers(nodes: number[], bits: number, node: number): ChordFinger[] {
  return Array.from({ length: bits }, (_, i) => {
    const from = (node + 2 ** i) % 2 ** bits;
    return { i, from, node: chordSuccessor(nodes, from) };
  });
}

export function parseChord(f: { bits: string; nodes: string; start: string; key: string }): { values?: ChordInput; error?: string } {
  const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const bits = whole(f.bits);
  if (!(bits >= 3 && bits <= 8)) return { error: 'The ring needs 3 to 8 bits (a whole number).' };
  const top = 2 ** bits - 1;
  const parts = f.nodes.split(/[\s,]+/).filter(Boolean).map(whole);
  if (!parts.length || parts.length > 16) return { error: 'Give 1 to 16 nodes, such as 1, 8, 14.' };
  if (!parts.every((n) => n <= top)) return { error: `With ${bits} bits, every node must be a whole number from 0 to ${top}.` };
  if (new Set(parts).size < parts.length) return { error: 'Two nodes have the same number. Each place on the ring holds one node.' };
  const nodes = [...parts].sort((a, b) => a - b);
  const start = whole(f.start);
  if (!nodes.includes(start)) return { error: 'The lookup must start at one of the nodes.' };
  const key = whole(f.key);
  if (!(key <= top)) return { error: `With ${bits} bits, the key must be a whole number from 0 to ${top}.` };
  return { values: { bits, nodes, start, key } };
}

export function solveChord(input: ChordInput): ChordResult {
  const { bits, nodes, start, key } = input;
  const size = 2 ** bits;
  /** Steps clockwise from a to b. */
  const ahead = (a: number, b: number) => (b - a + size) % size;
  const owner = chordSuccessor(nodes, key);
  const after = (n: number) => nodes[(nodes.indexOf(n) + 1) % nodes.length]!;
  const path = [start];
  const frames: ChordFrame[] = [];
  let at = start;
  while (at !== owner) {
    const fingers = chordFingers(nodes, bits, at);
    const next = fingers[0]!.node;
    if (ahead(at, key) <= ahead(at, next)) {
      frames.push({ node: at, fingers, used: 0, next, note: `Node ${at}: key ${key} lies after ${at} and not beyond the next node, ${next}. So node ${next} holds the key.` });
      at = next;
    } else {
      // The last row whose node comes before the key is the longest safe jump.
      const row = [...fingers].reverse().find((x) => x.node !== at && ahead(at, x.node) < ahead(at, key))!;
      frames.push({
        node: at,
        fingers,
        used: row.i,
        next: row.node,
        note: `Node ${at}: key ${key} lies beyond the next node, ${next}. The farthest finger that still comes before the key is row ${row.i}, node ${row.node}. Jump there.`,
      });
      at = row.node;
    }
    path.push(at);
  }
  frames.push({ node: owner, fingers: chordFingers(nodes, bits, owner), note: start === owner ? `Node ${owner} holds key ${key} itself. No message is needed.` : `Node ${owner} holds key ${key}. The lookup is over after ${hopText(path.length - 1)}.` });
  const hops = path.length - 1;
  let slowHops = 0;
  for (let n = start; n !== owner; n = after(n)) slowHops++;
  const before = nodes[(nodes.indexOf(owner) - 1 + nodes.length) % nodes.length]!;
  const first = chordFingers(nodes, bits, start);
  const lines = [
    `The ring has 2${SUP[bits]} = ${size} places, 0 to ${size - 1}, and ${nodes.length} node${nodes.length === 1 ? '' : 's'}.`,
    nodes.length === 1 ? `Node ${owner} is alone, so it holds every key.` : `Node ${owner} holds ${(before + 1) % size === owner ? `only key ${owner}` : `the keys from ${(before + 1) % size} to ${owner}`}: everything after node ${before}, up to its own number.${before > owner ? ' That stretch passes the end of the ring.' : ''}`,
    `Fingers of node ${start}: ${first.map((x) => `${start} + 2${SUP[x.i]}${start + 2 ** x.i >= size ? ' (round the ring)' : ''} = ${x.from} → ${x.node}`).join('; ')}.`,
    hops ? `Path: ${path.join(' → ')}, ${hopText(hops)}.` : 'The start already holds the key, so there are no hops.',
    `Going from each node only to the next one would take ${hopText(slowHops)}.`,
    `Each node remembers ${bits} fingers, which name ${new Set(first.map((x) => x.node)).size} different node${new Set(first.map((x) => x.node)).size === 1 ? '' : 's'} here, instead of all ${nodes.length}.`,
  ];
  return { input, owner, path, hops, slowHops, frames, lines, answer: hops ? `Node ${owner} holds key ${key}, found in ${hopText(hops)}: ${path.join(' → ')}.` : `Node ${owner} holds key ${key} itself, so no message is sent.` };
}
