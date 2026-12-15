/**
 * Mason's gain formula for a signal flow graph:
 *   T = Σ Pk·Δk / Δ,   Δ = 1 − Σ(loop gains) + Σ(products of 2 non-touching loops) − Σ(3 …) + …
 * Branch gains may be numbers (−0.5, 2) or symbols made of one letter and optional digits (G1, H2, K),
 * multiplied together (2G1, −G1H1, G1*H2). Every gain is a monomial, so Δ and the numerator are
 * polynomials in those symbols, kept with like terms collected. Deterministic, no AI.
 */

export const MASON_LIMITS = { maxNodes: 10, maxBranches: 20 } as const;

export interface MasonMono {
  coef: number;
  /** Sorted symbol names, repeated for powers, e.g. ['G1', 'G1', 'H2']. */
  vars: string[];
}

export interface MasonBranch {
  from: string;
  to: string;
  gain: MasonMono;
  text: string;
}

export interface MasonInput {
  branches: MasonBranch[];
  input: string;
  output: string;
}

export interface MasonPath {
  nodes: string[];
  /** Indices into input.branches, in order along the path or loop. */
  branches: number[];
  gain: MasonMono;
  /** For forward paths: Δk, the Δ of the loops that do not touch the path. */
  delta?: MasonMono[];
}

export interface MasonResult {
  input: MasonInput;
  nodes: string[];
  paths: MasonPath[];
  loops: MasonPath[];
  /** groups[k − 2]: every set of k mutually non-touching loops (indices into loops), k ≥ 2. */
  groups: number[][][];
  delta: MasonMono[];
  numerator: MasonMono[];
  /** The gain when it is a plain number (no symbols left), otherwise null. */
  value: number | null;
  transfer: string;
  lines: string[];
  answer: string;
}

const MINUS = '−';
const SYMBOL = /[A-Za-z][0-9]*/g;

/** 4 significant figures, "−" for negatives, no "-0". */
export function showMasonNum(x: number): string {
  if (Math.abs(x) < 1e-12) return '0';
  const s = String(Number(x.toPrecision(4)));
  return s.startsWith('-') ? MINUS + s.slice(1) : s;
}

const symKey = (s: string) => {
  const letter = s[0]!;
  const num = s.length > 1 ? Number(s.slice(1)) : -1;
  return { letter, num };
};
const symCompare = (a: string, b: string) => {
  const x = symKey(a);
  const y = symKey(b);
  return x.letter === y.letter ? x.num - y.num : x.letter < y.letter ? -1 : 1;
};

const SUP: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

/** Symbols written side by side (G1G2H1), powers as superscripts. */
function showVars(vars: string[]): string {
  let out = '';
  for (let i = 0; i < vars.length; ) {
    let j = i;
    while (j < vars.length && vars[j] === vars[i]) j++;
    const p = j - i;
    out += vars[i] + (p > 1 ? String(p).split('').map((d) => SUP[d]).join('') : '');
    i = j;
  }
  return out;
}

/** One monomial, e.g. "−G1H1", "2G1", "0.5", "1". */
export function showMasonMono(m: MasonMono): string {
  if (!m.vars.length) return showMasonNum(m.coef);
  const v = showVars(m.vars);
  if (Math.abs(m.coef - 1) < 1e-12) return v;
  if (Math.abs(m.coef + 1) < 1e-12) return MINUS + v;
  return showMasonNum(m.coef) + v;
}

/** A polynomial as a sum, e.g. "1 + G1H1 − G2". */
export function showMasonPoly(p: MasonMono[]): string {
  if (!p.length) return '0';
  return p
    .map((m, i) => {
      const s = showMasonMono(m);
      if (i === 0) return s;
      return s.startsWith(MINUS) ? `${MINUS} ${s.slice(1)}` : `+ ${s}`;
    })
    .join(' ');
}

const mul = (a: MasonMono, b: MasonMono): MasonMono => ({ coef: a.coef * b.coef, vars: [...a.vars, ...b.vars].sort(symCompare) });

/** Collects like terms; orders by degree, then symbols; drops zero terms. */
function collect(terms: MasonMono[]): MasonMono[] {
  const map = new Map<string, MasonMono>();
  for (const t of terms) {
    const key = t.vars.join(' ');
    const old = map.get(key);
    if (old) old.coef += t.coef;
    else map.set(key, { coef: t.coef, vars: [...t.vars] });
  }
  return [...map.values()]
    .filter((m) => Math.abs(m.coef) > 1e-12)
    .map((m) => ({ coef: Number(m.coef.toPrecision(12)), vars: m.vars }))
    .sort((a, b) => a.vars.length - b.vars.length || a.vars.join(' ').localeCompare(b.vars.join(' '), 'en', { numeric: true }));
}

/** Parses one gain such as "G1", "-H2", "2G1H1", "G1*H2", "0.5". */
export function parseMasonGain(text: string): MasonMono | null {
  let t = text.trim().replace(/[−–]/g, '-').replace(/[·×]/g, '*');
  let sign = 1;
  while (t.startsWith('-') || t.startsWith('+')) {
    if (t[0] === '-') sign = -sign;
    t = t.slice(1).trim();
  }
  const m = /^(\d+\.?\d*|\.\d+)?\*?((?:[A-Za-z][0-9]*\*?)*)$/.exec(t);
  if (!m || (!m[1] && !m[2])) return null;
  const coef = m[1] ? Number(m[1]) : 1;
  if (!Number.isFinite(coef)) return null;
  const symPart = (m[2] ?? '').replace(/\*/g, '');
  if ((m[2] ?? '').endsWith('*')) return null;
  const vars = (symPart.match(SYMBOL) ?? []).sort(symCompare);
  if (vars.join('').length !== symPart.length) return null;
  return { coef: sign * coef, vars };
}

export function parseMason(branchesText: string, inputText: string, outputText: string): { values?: MasonInput; error?: string } {
  const lines = branchesText
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one branch per line: from-node, to-node and gain, such as "R x1 1" or "x2 x1 -H1".' };
  if (lines.length > MASON_LIMITS.maxBranches) return { error: `Use at most ${MASON_LIMITS.maxBranches} branches.` };
  const branches: MasonBranch[] = [];
  const nodes = new Set<string>();
  for (const line of lines) {
    const parts = line
      .replace(/->|→/g, ' ')
      .split(/[\s,:]+/)
      .filter(Boolean);
    if (parts.length !== 3) return { error: `"${line}" should have three parts: from-node, to-node and gain.` };
    const [from, to, g] = parts as [string, string, string];
    for (const n of [from, to]) if (!/^[A-Za-z0-9_]{1,6}$/.test(n)) return { error: `"${n}" is not a node name. Use letters and digits, such as R, x1, C.` };
    const gain = parseMasonGain(g);
    if (!gain) return { error: `"${g}" is not a gain. Use a number (-0.5) or symbols such as G1, -H2, 2K or G1*H1.` };
    if (gain.coef === 0) return { error: `The branch ${from} → ${to} has gain 0; leave it out instead.` };
    if (Math.abs(gain.coef) > 1e6) return { error: 'Keep numeric gains between −1000000 and 1000000.' };
    if (gain.vars.length > 4) return { error: `"${g}" multiplies too many symbols; use at most 4 in one branch.` };
    nodes.add(from);
    nodes.add(to);
    branches.push({ from, to, gain, text: showMasonMono(gain) });
  }
  if (nodes.size > MASON_LIMITS.maxNodes) return { error: `Use at most ${MASON_LIMITS.maxNodes} nodes.` };
  const input = inputText.trim();
  const output = outputText.trim();
  if (!nodes.has(input)) return { error: `The input node "${input}" is not in any branch.` };
  if (!nodes.has(output)) return { error: `The output node "${output}" is not in any branch.` };
  if (input === output) return { error: 'The input and output must be different nodes.' };
  if (branches.some((b) => b.to === input)) return { error: `A branch comes into the input node ${input}. Mason's formula needs a source node: add a new input node with a branch of gain 1.` };
  return { values: { branches, input, output } };
}

/** Node order: the input first, then nodes as they first appear, the output last. */
function nodeOrder(inp: MasonInput): string[] {
  const seen: string[] = [inp.input];
  for (const b of inp.branches) for (const n of [b.from, b.to]) if (!seen.includes(n)) seen.push(n);
  const rest = seen.filter((n) => n !== inp.input && n !== inp.output);
  return [inp.input, ...rest, inp.output];
}

function gainOf(edges: MasonBranch[]): MasonMono {
  return edges.reduce<MasonMono>((acc, e) => mul(acc, e.gain), { coef: 1, vars: [] });
}

/** Δ for a set of loops: 1 − Σ L + Σ (pairs) − Σ (triples) …, with the groups found on the way. */
function deltaOf(loops: MasonPath[], allowed: number[]): { delta: MasonMono[]; groups: number[][][] } {
  const terms: MasonMono[] = [{ coef: 1, vars: [] }];
  const groups: number[][][] = [];
  const touches = (a: number, b: number) => loops[a]!.nodes.some((n) => loops[b]!.nodes.includes(n));
  const grow = (set: number[], start: number) => {
    const k = set.length;
    if (k) {
      const sign = k % 2 ? -1 : 1;
      const g = set.reduce<MasonMono>((acc, i) => mul(acc, loops[i]!.gain), { coef: 1, vars: [] });
      terms.push({ coef: sign * g.coef, vars: g.vars });
      if (k >= 2) (groups[k - 2] ??= []).push([...set]);
    }
    for (let j = start; j < allowed.length; j++) {
      const c = allowed[j]!;
      if (set.every((i) => !touches(i, c))) grow([...set, c], j + 1);
    }
  };
  grow([], 0);
  return { delta: collect(terms), groups };
}

export function solveMason(inp: MasonInput): MasonResult {
  const nodes = nodeOrder(inp);
  const idx = new Map(nodes.map((n, i) => [n, i]));
  const out = new Map<string, MasonBranch[]>();
  for (const b of inp.branches) out.set(b.from, [...(out.get(b.from) ?? []), b]);

  // Forward paths: every simple path from the input to the output, branch by branch.
  const paths: MasonPath[] = [];
  const walk = (node: string, visited: string[], edges: MasonBranch[]) => {
    if (node === inp.output) {
      paths.push({ nodes: visited, branches: edges.map((e) => inp.branches.indexOf(e)), gain: gainOf(edges) });
      return;
    }
    for (const e of out.get(node) ?? []) if (!visited.includes(e.to)) walk(e.to, [...visited, e.to], [...edges, e]);
  };
  walk(inp.input, [inp.input], []);

  // Loops: each simple cycle once, started at its lowest-ordered node.
  const loops: MasonPath[] = [];
  for (const start of nodes) {
    const s = idx.get(start)!;
    const cyc = (node: string, visited: string[], edges: MasonBranch[]) => {
      for (const e of out.get(node) ?? []) {
        if (e.to === start) loops.push({ nodes: visited, branches: [...edges, e].map((x) => inp.branches.indexOf(x)), gain: gainOf([...edges, e]) });
        else if (idx.get(e.to)! > s && !visited.includes(e.to)) cyc(e.to, [...visited, e.to], [...edges, e]);
      }
    };
    cyc(start, [start], []);
  }

  const all = loops.map((_, i) => i);
  const { delta, groups } = deltaOf(loops, all);
  for (const p of paths) {
    const free = all.filter((i) => !loops[i]!.nodes.some((n) => p.nodes.includes(n)));
    p.delta = deltaOf(loops, free).delta;
  }
  const numerator = collect(paths.flatMap((p) => p.delta!.map((d) => mul(p.gain, d))));

  // Gain: a number when nothing symbolic is left; a constant Δ divides through.
  const isConst = (p: MasonMono[]) => p.every((m) => !m.vars.length);
  const cval = (p: MasonMono[]) => p.reduce((a, m) => a + m.coef, 0);
  let value: number | null = null;
  let transfer: string;
  const ratio = `${inp.output}/${inp.input}`;
  if (isConst(delta) && Math.abs(cval(delta)) < 1e-12) {
    transfer = 'undefined (Δ = 0)';
  } else if (isConst(numerator) && isConst(delta)) {
    value = cval(numerator) / cval(delta);
    transfer = showMasonNum(value);
  } else if (isConst(delta)) {
    const d = cval(delta);
    transfer = showMasonPoly(collect(numerator.map((m) => ({ coef: m.coef / d, vars: m.vars }))));
  } else {
    const num = numerator.length > 1 ? `(${showMasonPoly(numerator)})` : showMasonPoly(numerator);
    transfer = `${num} / (${showMasonPoly(delta)})`;
  }

  const route = (p: MasonPath) => p.nodes.join(' → ');
  const loopRoute = (p: MasonPath) => [...p.nodes, p.nodes[0]].join(' → ');
  const lines: string[] = [];
  lines.push(
    paths.length
      ? `Forward paths: ${paths.map((p, k) => `P${k + 1} = ${showMasonMono(p.gain)} (${route(p)})`).join('; ')}`
      : `Forward paths: none, so ${inp.output} cannot be reached from ${inp.input}`,
  );
  lines.push(loops.length ? `Loops: ${loops.map((l, k) => `L${k + 1} = ${showMasonMono(l.gain)} (${loopRoute(l)})`).join('; ')}` : 'Loops: none, so Δ = 1');
  const word = ['pairs', 'triples', 'sets of four', 'sets of five'];
  if (loops.length > 1) {
    if (!groups.length) lines.push('Non-touching loops: none; every pair of loops shares a node');
    groups.forEach((g, k) => lines.push(`Non-touching ${word[k] ?? `sets of ${k + 2}`}: ${g.map((set) => set.map((i) => `L${i + 1}`).join('')).join(', ')}`));
  }
  lines.push(`Δ = 1 − ΣL${groups.length ? ' + Σ(pairs)' : ''}${groups.length > 1 ? ' − Σ(triples)' : ''}${groups.length > 2 ? ' + …' : ''} = ${showMasonPoly(delta)}`);
  paths.forEach((p, k) => {
    const free = loops.map((l, i) => (l.nodes.some((n) => p.nodes.includes(n)) ? -1 : i)).filter((i) => i >= 0);
    lines.push(
      free.length
        ? `Δ${k + 1} = ${showMasonPoly(p.delta!)} (loops not touching P${k + 1}: ${free.map((i) => `L${i + 1}`).join(', ')})`
        : `Δ${k + 1} = 1 (every loop touches P${k + 1})`,
    );
  });
  if (paths.length) lines.push(`T = ${ratio} = ΣPkΔk / Δ = ${transfer}`);

  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const answer = paths.length
    ? `${ratio} = ${transfer}, from ${n(paths.length, 'forward path', 'forward paths')} and ${n(loops.length, 'loop', 'loops')}${groups.length ? ` (${n(groups[0]!.length, 'non-touching pair', 'non-touching pairs')})` : ''}.`
    : `${ratio} = 0: there is no forward path from ${inp.input} to ${inp.output}.`;
  return { input: inp, nodes, paths, loops, groups, delta, numerator, value, transfer, lines, answer };
}

/** Evaluates a polynomial with numbers for the symbols (used by the tests and practice). */
export function evalMasonPoly(p: MasonMono[], values: Record<string, number>): number {
  return p.reduce((acc, m) => acc + m.vars.reduce((t, v) => t * (values[v] ?? NaN), m.coef), 0);
}
