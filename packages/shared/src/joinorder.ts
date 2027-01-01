/**
 * Choosing a join order by dynamic programming (System R / Selinger style). Each relation has a
 * size T(R) and, for each attribute, the number of distinct values V(R, a); relations sharing an
 * attribute name are joined on it (natural join). The size of a join of any set of relations is
 * estimated as ΠT(R) divided, for each attribute shared by k of them, by the product of all but the
 * smallest of its k V values — so the size depends only on the set, not the order. The cost of a plan
 * is the total size of its intermediate results (not the base relations or the final answer). The
 * best plan for every subset is built from the best plans of smaller subsets: left-deep (one
 * relation added at a time) or bushy (any split). Deterministic, no AI.
 */

export const JO_LIMITS = { min: 2, max: 6, maxAttrs: 6, maxSize: 1e9 } as const;
export const JO_SHAPES = ['left', 'bushy'] as const;
export type JoShape = (typeof JO_SHAPES)[number];

export interface JoRelation {
  name: string;
  size: number;
  /** attribute name → V(R, a) */
  v: Record<string, number>;
}

export interface JoInput {
  relations: JoRelation[];
  shape: JoShape;
}

export type JoPlan = { k: 'leaf'; i: number } | { k: 'join'; l: JoPlan; r: JoPlan };

export interface JoEntry {
  /** Bit mask of the relations in the subset. */
  mask: number;
  names: string[];
  size: number;
  cost: number;
  plan: JoPlan;
  text: string;
  /** True when some join in the best plan has no shared attribute (a cross product). */
  cross: boolean;
}

export interface JoResult {
  input: JoInput;
  /** Best plans by subset, ordered by subset size and then by the relations' order. */
  table: JoEntry[];
  best: JoEntry;
  /** Cost of joining the relations in the order typed, left-deep, for comparison. */
  typedCost: number;
  typedText: string;
  /** The worst left-deep order, for comparison. */
  worstCost: number;
  worstText: string;
  lines: string[];
  answer: string;
}

export const showJo = (x: number): string => {
  if (Math.abs(x) >= 1e7) return x.toExponential(3).replace(/\.?0+e/, 'e').replace('e+', ' × 10^');
  const v = String(Number(x.toPrecision(4)));
  const [int, frac] = v.split('.');
  return `${int!.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${frac ? `.${frac}` : ''}`;
};

/** One relation per line: name, number of tuples, then attribute=V pairs, e.g. "R 1000 a=100 b=200". */
export function parseJoinOrder(text: string, shape: JoShape): { values?: JoInput; error?: string } {
  const lines = text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < JO_LIMITS.min) return { error: 'Type at least 2 relations, one per line, like R 1000 a=100 b=200.' };
  if (lines.length > JO_LIMITS.max) return { error: `Use ${JO_LIMITS.max} relations or fewer.` };
  const relations: JoRelation[] = [];
  for (const line of lines) {
    const w = line.split(/[\s,]+/).filter(Boolean);
    const name = w[0]!;
    if (!/^[A-Za-z][A-Za-z0-9_]{0,7}$/.test(name)) return { error: `"${name}" is not a relation name. Start with a letter and use up to 8 letters or digits.` };
    if (relations.some((r) => r.name === name)) return { error: `${name} appears twice. Give every relation its own name.` };
    if (w.length < 2 || !/^\d+$/.test(w[1]!) || Number(w[1]) < 1) return { error: `${name}: after the name, type the number of tuples (a whole number of at least 1).` };
    const size = Number(w[1]);
    if (size > JO_LIMITS.maxSize) return { error: `${name}: use at most 1,000,000,000 tuples.` };
    const v: Record<string, number> = {};
    const pairs = w.slice(2);
    if (!pairs.length) return { error: `${name}: list its attributes with their distinct values, like a=100.` };
    if (pairs.length > JO_LIMITS.maxAttrs) return { error: `${name}: use at most ${JO_LIMITS.maxAttrs} attributes.` };
    for (const p of pairs) {
      const m = /^([A-Za-z][A-Za-z0-9_]*)=(\d+)$/.exec(p);
      if (!m) return { error: `${name}: "${p}" should look like a=100 (an attribute and its number of distinct values).` };
      const [, attr, val] = m;
      if (attr! in v) return { error: `${name}: attribute ${attr} appears twice.` };
      const n = Number(val);
      if (n < 1 || n > size) return { error: `${name}: V(${attr}) = ${val} must be between 1 and the number of tuples, ${size}.` };
      v[attr!] = n;
    }
    relations.push({ name, size, v });
  }
  return { values: { relations, shape } };
}

/** Estimated size of the join of the relations in the mask. */
export function joinSize(rels: readonly JoRelation[], mask: number): number {
  let s = 1;
  const vs = new Map<string, number[]>();
  rels.forEach((r, i) => {
    if (!(mask & (1 << i))) return;
    s *= r.size;
    for (const [a, n] of Object.entries(r.v)) vs.set(a, [...(vs.get(a) ?? []), n]);
  });
  for (const list of vs.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((x, y) => x - y);
    for (const n of sorted.slice(1)) s /= n;
  }
  return s;
}

const bits = (m: number) => {
  let c = 0;
  for (let x = m; x; x &= x - 1) c++;
  return c;
};

function show(rels: readonly JoRelation[], p: JoPlan, top = true): string {
  if (p.k === 'leaf') return rels[p.i]!.name;
  const s = `${show(rels, p.l, false)} ⋈ ${show(rels, p.r, false)}`;
  return top ? s : `(${s})`;
}

function maskOf(p: JoPlan): number {
  return p.k === 'leaf' ? 1 << p.i : maskOf(p.l) | maskOf(p.r);
}

const shares = (rels: readonly JoRelation[], a: number, b: number) => {
  const attrs = (m: number) => new Set(rels.flatMap((r, i) => (m & (1 << i) ? Object.keys(r.v) : [])));
  const A = attrs(a);
  return [...attrs(b)].some((x) => A.has(x));
};

function hasCross(rels: readonly JoRelation[], p: JoPlan): boolean {
  if (p.k === 'leaf') return false;
  return !shares(rels, maskOf(p.l), maskOf(p.r)) || hasCross(rels, p.l) || hasCross(rels, p.r);
}

/** Cost of a plan: the total size of its intermediate results. */
export function planCost(rels: readonly JoRelation[], p: JoPlan): number {
  if (p.k === 'leaf') return 0;
  const inter = (q: JoPlan) => (q.k === 'join' ? joinSize(rels, maskOf(q)) : 0);
  return planCost(rels, p.l) + planCost(rels, p.r) + inter(p.l) + inter(p.r);
}

export function solveJoinOrder(input: JoInput): JoResult {
  const rels = input.relations;
  const n = rels.length;
  const full = (1 << n) - 1;
  const best = new Map<number, { cost: number; plan: JoPlan; text: string }>();
  for (let i = 0; i < n; i++) best.set(1 << i, { cost: 0, plan: { k: 'leaf', i }, text: rels[i]!.name });
  const masks = Array.from({ length: full }, (_, k) => k + 1)
    .filter((m) => bits(m) >= 2)
    .sort((a, b) => bits(a) - bits(b) || a - b);
  const inter = (m: number) => (bits(m) >= 2 ? joinSize(rels, m) : 0);
  for (const m of masks) {
    let pick: { cost: number; plan: JoPlan; text: string } | null = null;
    const consider = (l: number, r: number) => {
      const L = best.get(l)!;
      const R = best.get(r)!;
      const cost = L.cost + R.cost + inter(l) + inter(r);
      const plan: JoPlan = { k: 'join', l: L.plan, r: R.plan };
      const text = show(rels, plan);
      // Ties go to the plan written first in alphabetical order, so the answer never depends on loop order.
      if (!pick || cost < pick.cost - 1e-9 * Math.max(1, cost) || (Math.abs(cost - pick.cost) <= 1e-9 * Math.max(1, cost) && text < pick.text)) pick = { cost, plan, text };
    };
    if (input.shape === 'left') {
      for (let i = 0; i < n; i++) if (m & (1 << i)) consider(m & ~(1 << i), 1 << i);
    } else {
      for (let l = (m - 1) & m; l > 0; l = (l - 1) & m) consider(l, m & ~l);
    }
    best.set(m, pick!);
  }
  const entry = (m: number): JoEntry => {
    const b = best.get(m)!;
    return { mask: m, names: rels.filter((_, i) => m & (1 << i)).map((r) => r.name), size: bits(m) === 1 ? rels[Math.log2(m)]!.size : joinSize(rels, m), cost: b.cost, plan: b.plan, text: b.text, cross: hasCross(rels, b.plan) };
  };
  const table = [...rels.map((_, i) => entry(1 << i)), ...masks.map(entry)];
  const top = table[table.length - 1]!;

  // Every left-deep order, for the typed order and the worst one.
  const leftDeep = (order: number[]): JoPlan => order.slice(1).reduce<JoPlan>((acc, i) => ({ k: 'join', l: acc, r: { k: 'leaf', i } }), { k: 'leaf', i: order[0]! });
  const typed = leftDeep(rels.map((_, i) => i));
  let worst = typed;
  let worstCost = planCost(rels, typed);
  const perm = (prefix: number[], left: number[]) => {
    if (!left.length) {
      const p = leftDeep(prefix);
      const c = planCost(rels, p);
      if (c > worstCost + 1e-9 * Math.max(1, c)) {
        worstCost = c;
        worst = p;
      }
      return;
    }
    left.forEach((x, k) => perm([...prefix, x], [...left.slice(0, k), ...left.slice(k + 1)]));
  };
  perm([], rels.map((_, i) => i));
  const typedCost = planCost(rels, typed);

  const shapeName = input.shape === 'left' ? 'left-deep' : 'bushy';
  const lines = [
    `Size of a join: multiply the T(R) values, then for each shared attribute divide by every V value except the smallest. The whole join: ${showJo(top.size)} tuples.`,
    `Cost of a plan = total size of its intermediate results (not the inputs or the final answer). Searching ${shapeName} plans, building each subset's best plan from smaller ones.`,
    `Best plan: ${top.text}, cost ${showJo(top.cost)}${top.cross ? ' (it uses a cross product)' : ''}.`,
    `For comparison: the order typed (${show(rels, typed)}) costs ${showJo(typedCost)}, and the worst left-deep order (${show(rels, worst)}) costs ${showJo(worstCost)}.`,
  ];
  const answer = `Best ${shapeName} plan: ${top.text}, with intermediate results totalling ${showJo(top.cost)} tuples.`;
  return { input, table, best: top, typedCost, typedText: show(rels, typed), worstCost, worstText: show(rels, worst), lines, answer };
}

export const JO_EXAMPLES = [
  { label: 'Four relations in a ring', text: 'R 1000 a=100 b=200\nS 1000 b=100 c=500\nT 1000 c=20 d=50\nU 1000 d=1000 a=50', shape: 'left' },
  { label: 'Where bushy wins', text: 'R 100 a=10\nS 10000 a=1000 b=1000\nT 10000 b=1000 c=1000\nU 100 c=10', shape: 'bushy' },
  { label: 'Student, enrols, course', text: 'student 5000 sid=5000 dept=20\nenrols 40000 sid=4000 cid=600\ncourse 800 cid=800 dept=20', shape: 'left' },
  { label: 'A chain of five', text: 'A 100 x=100\nB 2000 x=50 y=100\nC 500 y=500 z=10\nD 10000 z=10 w=1000\nE 50 w=50', shape: 'left' },
] as const;
