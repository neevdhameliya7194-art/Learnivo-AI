/**
 * Static interconnection networks of a parallel computer: ring, k×k mesh, k×k torus and
 * d-dimensional hypercube. For each: nodes, links, degree, diameter, bisection width (fewest links
 * cut to split the nodes into halves that differ by at most one node), and the average distance
 * between two different nodes. A message follows dimension-order routing: along the row and then the
 * column on a mesh or torus (the shorter way round), and e-cube routing on a hypercube (fix the
 * differing address bits from the lowest to the highest). Deterministic, no AI.
 */

export type IcnetKind = 'ring' | 'mesh' | 'torus' | 'cube';

export const ICNET_KINDS: { id: IcnetKind; name: string; size: string; min: number; max: number }[] = [
  { id: 'ring', name: 'Ring', size: 'number of nodes', min: 3, max: 24 },
  { id: 'mesh', name: 'Mesh', size: 'nodes along one side', min: 2, max: 6 },
  { id: 'torus', name: 'Torus', size: 'nodes along one side', min: 3, max: 6 },
  { id: 'cube', name: 'Hypercube', size: 'number of dimensions', min: 1, max: 5 },
];

export interface IcnetInput {
  kind: IcnetKind;
  size: number;
  from: number;
  to: number;
}

export interface IcnetStats {
  nodes: number;
  links: number;
  minDegree: number;
  maxDegree: number;
  diameter: number;
  bisection: number;
  average: number;
}

export interface IcnetResult {
  input: IcnetInput;
  stats: IcnetStats;
  edges: [number, number][];
  /** Every node visited, from source to destination. */
  route: number[];
  /** One line per stop on the route; the first describes the start. */
  notes: string[];
  answer: string;
}

export function icnetShow(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function icnetNodes(kind: IcnetKind, size: number): number {
  return kind === 'ring' ? size : kind === 'cube' ? 2 ** size : size * size;
}

/** Node label: binary address on a hypercube, (row, column) on a grid, plain number on a ring. */
export function icnetLabel(kind: IcnetKind, size: number, v: number): string {
  if (kind === 'cube') return v.toString(2).padStart(size, '0');
  if (kind === 'ring') return String(v);
  return `(${Math.floor(v / size)}, ${v % size})`;
}

export function parseIcnet(kind: IcnetKind, sizeText: string, fromText: string, toText: string): { values?: IcnetInput; error?: string } {
  const k = ICNET_KINDS.find((x) => x.id === kind)!;
  const whole = (t: string) => (/^\d{1,4}$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const size = whole(sizeText);
  if (!(size >= k.min && size <= k.max)) return { error: `${k.name}: the ${k.size} must be a whole number from ${k.min} to ${k.max}.` };
  const last = icnetNodes(kind, size) - 1;
  const from = whole(fromText);
  if (!(from <= last)) return { error: `The source must be a node number from 0 to ${last}.` };
  const to = whole(toText);
  if (!(to <= last)) return { error: `The destination must be a node number from 0 to ${last}.` };
  return { values: { kind, size, from, to } };
}

export function icnetEdges(kind: IcnetKind, size: number): [number, number][] {
  const e: [number, number][] = [];
  const n = icnetNodes(kind, size);
  if (kind === 'ring') for (let i = 0; i < n; i++) e.push([i, (i + 1) % n]);
  else if (kind === 'cube') {
    for (let v = 0; v < n; v++) for (let b = 0; b < size; b++) if (!(v & (1 << b))) e.push([v, v | (1 << b)]);
  } else {
    const wrap = kind === 'torus';
    for (let r = 0; r < size; r++)
      for (let c = 0; c < size; c++) {
        if (c + 1 < size || wrap) e.push([r * size + c, r * size + ((c + 1) % size)]);
        if (r + 1 < size || wrap) e.push([r * size + c, ((r + 1) % size) * size + c]);
      }
  }
  return e;
}

/** Steps along a cycle of n from a to b: signed, the shorter way (forwards on a tie). */
function around(a: number, b: number, n: number): number {
  const f = (b - a + n) % n;
  return f <= n / 2 ? f : f - n;
}

export function icnetDistance(kind: IcnetKind, size: number, a: number, b: number): number {
  if (kind === 'ring') return Math.abs(around(a, b, size));
  if (kind === 'cube') return [...(a ^ b).toString(2)].filter((x) => x === '1').length;
  const [ar, ac, br, bc] = [Math.floor(a / size), a % size, Math.floor(b / size), b % size];
  return kind === 'mesh' ? Math.abs(ar - br) + Math.abs(ac - bc) : Math.abs(around(ar, br, size)) + Math.abs(around(ac, bc, size));
}

export function icnetStats(kind: IcnetKind, size: number): IcnetStats {
  const nodes = icnetNodes(kind, size);
  const k = size;
  const odd = k % 2 === 1;
  // Every node of a ring, torus or hypercube looks the same, but a mesh has corners: add up all pairs.
  let sum = 0;
  for (let a = 0; a < nodes; a++) for (let b = 0; b < nodes; b++) sum += icnetDistance(kind, size, a, b);
  const average = sum / (nodes * (nodes - 1));
  if (kind === 'ring') return { nodes, links: k, minDegree: 2, maxDegree: 2, diameter: Math.floor(k / 2), bisection: 2, average };
  if (kind === 'cube') return { nodes, links: (k * nodes) / 2, minDegree: k, maxDegree: k, diameter: k, bisection: nodes / 2, average };
  if (kind === 'mesh') return { nodes, links: 2 * k * (k - 1), minDegree: 2, maxDegree: Math.min(4, 2 * (k - 1)), diameter: 2 * (k - 1), bisection: odd ? k + 1 : k, average };
  return { nodes, links: 2 * k * k, minDegree: 4, maxDegree: 4, diameter: 2 * Math.floor(k / 2), bisection: odd ? 2 * k + 2 : 2 * k, average };
}

export function solveIcnet(input: IcnetInput): IcnetResult {
  const { kind, size, from, to } = input;
  const stats = icnetStats(kind, size);
  const label = (v: number) => icnetLabel(kind, size, v);
  const route = [from];
  const total = icnetDistance(kind, size, from, to);
  const notes = [
    from === to
      ? `Source and destination are the same node, ${label(from)}: no link is used.`
      : kind === 'cube'
        ? `Start at ${label(from)}. ${label(from)} XOR ${label(to)} = ${label(from ^ to)}: ${total} bit${total === 1 ? '' : 's'} differ${total === 1 ? 's' : ''}, so the route has ${total} hop${total === 1 ? '' : 's'}.`
        : `Start at ${label(from)}. The shortest way to ${label(to)} is ${total} hop${total === 1 ? '' : 's'}${kind === 'ring' ? '' : ': along the row first, then the column'}.`,
  ];
  const go = (v: number, how: string) => {
    route.push(v);
    notes.push(`Hop ${route.length - 1}: ${how} to ${label(v)}.${v === to ? ' Arrived.' : ''}`);
  };
  let at = from;
  if (kind === 'cube') {
    for (let b = 0; b < size; b++)
      if ((at ^ to) & (1 << b)) {
        at ^= 1 << b;
        go(at, `flip bit ${b}`);
      }
  } else if (kind === 'ring') {
    const d = around(from, to, size);
    for (let i = 0; i < Math.abs(d); i++) {
      at = (at + Math.sign(d) + size) % size;
      go(at, d > 0 ? 'forwards' : 'backwards');
    }
  } else {
    const wrap = kind === 'torus';
    const step = (x: number, y: number) => (wrap ? around(x, y, size) : y - x);
    let r = Math.floor(from / size);
    let c = from % size;
    const dc = step(c, to % size);
    const dr = step(r, Math.floor(to / size));
    for (let i = 0; i < Math.abs(dc); i++) {
      const next = (c + Math.sign(dc) + size) % size;
      const jump = Math.abs(next - c) > 1;
      c = next;
      go(r * size + c, `${dc > 0 ? 'right' : 'left'}${jump ? ' over the wrap-around link' : ''}`);
    }
    for (let i = 0; i < Math.abs(dr); i++) {
      const next = (r + Math.sign(dr) + size) % size;
      const jump = Math.abs(next - r) > 1;
      r = next;
      go(r * size + c, `${dr > 0 ? 'down' : 'up'}${jump ? ' over the wrap-around link' : ''}`);
    }
  }
  const name = kind === 'ring' ? `Ring of ${size}` : kind === 'cube' ? `${size}-dimensional hypercube` : `${size} × ${size} ${kind}`;
  const s = stats;
  const answer = `${name}: ${s.nodes} nodes, ${s.links} link${s.links === 1 ? '' : 's'}, diameter ${s.diameter}, bisection width ${s.bisection}. From ${label(from)} to ${label(to)} takes ${total} hop${total === 1 ? '' : 's'}.`;
  return { input, stats, edges: icnetEdges(kind, size), route, notes, answer };
}
