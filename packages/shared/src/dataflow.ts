/**
 * Data-flow testing (Rapps–Weyuker): in a small program's control-flow graph, every
 * definition of a variable and every use it can reach along a definition-clear path forms a
 * du-pair. A c-use (computation use) pairs with a node; a p-use (predicate use) pairs with
 * each outgoing edge of the decision. Test paths cover a pair when they run from the
 * definition to the use without redefining the variable in between. The lab measures
 * all-defs, all-c-uses, all-p-uses and all-uses coverage. Static analysis only: a pair can
 * be infeasible for every real input. Deterministic, no AI.
 */

export const DATAFLOW_LIMITS = { maxPaths: 6, maxLength: 40 } as const;

export interface DfNode {
  id: number;
  code: string;
  defs: string[];
  cuses: string[];
  puses: string[];
  /** Next node for a statement. */
  next?: number;
  /** Targets of a decision. */
  t?: number;
  f?: number;
  /** Grid position for the diagram. */
  col: number;
  row: number;
}

export interface DfProgram {
  id: string;
  name: string;
  nodes: DfNode[];
}

const nd = (id: number, code: string, defs: string[], cuses: string[], puses: string[], go: { next?: number; t?: number; f?: number }, col: number, row: number): DfNode => ({ id, code, defs, cuses, puses, ...go, col, row });

export const DATAFLOW_PROGRAMS: readonly DfProgram[] = [
  {
    id: 'sum',
    name: 'Sum 1 to n',
    nodes: [
      nd(1, 'read n', ['n'], [], [], { next: 2 }, 1, 0),
      nd(2, 's = 0; i = 1', ['s', 'i'], [], [], { next: 3 }, 1, 1),
      nd(3, 'while i <= n', [], [], ['i', 'n'], { t: 4, f: 6 }, 1, 2),
      nd(4, 's = s + i', ['s'], ['s', 'i'], [], { next: 5 }, 0, 3),
      nd(5, 'i = i + 1', ['i'], ['i'], [], { next: 3 }, 0, 4),
      nd(6, 'print s', [], ['s'], [], {}, 2, 3),
    ],
  },
  {
    id: 'max',
    name: 'Larger, made positive',
    nodes: [
      nd(1, 'read x, y', ['x', 'y'], [], [], { next: 2 }, 1, 0),
      nd(2, 'if x > y', [], [], ['x', 'y'], { t: 3, f: 4 }, 1, 1),
      nd(3, 'm = x', ['m'], ['x'], [], { next: 5 }, 0, 2),
      nd(4, 'm = y', ['m'], ['y'], [], { next: 5 }, 2, 2),
      nd(5, 'if m < 0', [], [], ['m'], { t: 6, f: 7 }, 1, 3),
      nd(6, 'm = −m', ['m'], ['m'], [], { next: 7 }, 2, 4),
      nd(7, 'print m', [], ['m'], [], {}, 1, 5),
    ],
  },
  {
    id: 'power',
    name: 'Fast power x^n',
    nodes: [
      nd(1, 'read x, n', ['x', 'n'], [], [], { next: 2 }, 1, 0),
      nd(2, 'p = 1', ['p'], [], [], { next: 3 }, 1, 1),
      nd(3, 'while n > 0', [], [], ['n'], { t: 4, f: 7 }, 1, 2),
      nd(4, 'if n is odd', [], [], ['n'], { t: 5, f: 6 }, 0, 3),
      nd(5, 'p = p * x', ['p'], ['p', 'x'], [], { next: 6 }, 1, 4),
      nd(6, 'x = x * x; n = n / 2', ['x', 'n'], ['x', 'n'], [], { next: 3 }, 0, 5),
      nd(7, 'print p', [], ['p'], [], {}, 2, 3),
    ],
  },
];

export interface DfInput {
  program: string;
  paths: number[][];
}

export interface DuPair {
  variable: string;
  def: number;
  /** The node of a c-use, or the decision node of a p-use. */
  use: number;
  /** For a p-use, the edge's target. */
  to?: number;
  kind: 'c' | 'p';
  label: string;
  /** 1-based numbers of the test paths that cover the pair. */
  coveredBy: number[];
}

export interface DfDef {
  variable: string;
  node: number;
  pairs: number;
  covered: boolean;
}

export interface DfRun {
  path: number[];
  covers: string[];
  note: string;
}

export interface DfMeasure {
  covered: number;
  total: number;
  pct: number;
}

export interface DfResult {
  input: DfInput;
  program: DfProgram;
  edges: [number, number, 'T' | 'F' | ''][];
  variables: string[];
  pairs: DuPair[];
  defs: DfDef[];
  /** Definitions that no use can reach. */
  deadDefs: string[];
  runs: DfRun[];
  allDefs: DfMeasure;
  allCUses: DfMeasure;
  allPUses: DfMeasure;
  allUses: DfMeasure;
  missing: string[];
  answer: string;
}

const fmt = (n: number) => {
  const s = Number(n.toPrecision(4)).toString();
  return s.startsWith('-') ? `−${s.slice(1)}` : s;
};

const exitOf = (p: DfProgram) => p.nodes.find((n) => n.next === undefined && n.t === undefined)!.id;

/** The edges of a program, labelled T or F for a decision. */
export function dataflowEdges(p: DfProgram): [number, number, 'T' | 'F' | ''][] {
  const out: [number, number, 'T' | 'F' | ''][] = [];
  for (const n of p.nodes) {
    if (n.next !== undefined) out.push([n.id, n.next, '']);
    if (n.t !== undefined) out.push([n.id, n.t, 'T'], [n.id, n.f!, 'F']);
  }
  return out;
}

export function parseDataflow(program: string, pathsText: string): { values?: DfInput; error?: string } {
  const p = DATAFLOW_PROGRAMS.find((x) => x.id === program);
  if (!p) return { error: 'Pick one of the programs.' };
  const parts = pathsText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type at least one test path as node numbers, such as 1 2 3 6.' };
  if (parts.length > DATAFLOW_LIMITS.maxPaths) return { error: `Use at most ${DATAFLOW_LIMITS.maxPaths} test paths.` };
  const ids = new Set(p.nodes.map((n) => n.id));
  const edges = new Set(dataflowEdges(p).map(([a, b]) => `${a}-${b}`));
  const exit = exitOf(p);
  const paths: number[][] = [];
  for (const [k, part] of parts.entries()) {
    const toks = part.split(/\s*(?:→|->|,|\s|-)\s*/).filter(Boolean);
    if (!toks.length || toks.some((t) => !/^\d+$/.test(t))) return { error: `"${part}" is not a path. Write node numbers separated by spaces, and separate paths with ";".` };
    const path = toks.map(Number);
    const no = k + 1;
    if (path.length > DATAFLOW_LIMITS.maxLength) return { error: `Path ${no} is too long: use at most ${DATAFLOW_LIMITS.maxLength} nodes.` };
    const bad = path.find((n) => !ids.has(n));
    if (bad !== undefined) return { error: `Path ${no} uses node ${bad}, which is not in this program.` };
    if (path[0] !== p.nodes[0]!.id) return { error: `Path ${no} must start at node ${p.nodes[0]!.id}, the entry.` };
    if (path[path.length - 1] !== exit) return { error: `Path ${no} must end at node ${exit}, the exit.` };
    for (let i = 0; i + 1 < path.length; i++) {
      if (!edges.has(`${path[i]}-${path[i + 1]}`)) return { error: `Path ${no} goes from ${path[i]} to ${path[i + 1]}, but there is no edge ${path[i]} → ${path[i + 1]}.` };
    }
    paths.push(path);
  }
  return { values: { program, paths } };
}

const pairLabel = (x: { variable: string; def: number; use: number; to?: number; kind: 'c' | 'p' }) => (x.kind === 'c' ? `${x.variable}: (${x.def}, ${x.use})` : `${x.variable}: (${x.def}, ${x.use}→${x.to})`);

/** Every du-pair of the program, found by searching def-clear paths from each definition. */
export function dataflowPairs(p: DfProgram): { variable: string; def: number; use: number; to?: number; kind: 'c' | 'p' }[] {
  const by = new Map(p.nodes.map((n) => [n.id, n]));
  const succ = (n: DfNode) => (n.next !== undefined ? [n.next] : n.t !== undefined ? [n.t, n.f!] : []);
  const out: { variable: string; def: number; use: number; to?: number; kind: 'c' | 'p' }[] = [];
  for (const v of dataflowVariables(p)) {
    for (const d of p.nodes.filter((n) => n.defs.includes(v))) {
      const seen = new Set<number>();
      const queue = [...succ(d)];
      const cs = new Set<number>();
      const ps = new Set<number>();
      while (queue.length) {
        const id = queue.shift()!;
        if (seen.has(id)) continue;
        seen.add(id);
        const n = by.get(id)!;
        if (n.cuses.includes(v)) cs.add(id);
        if (n.puses.includes(v)) ps.add(id);
        if (!n.defs.includes(v)) queue.push(...succ(n));
      }
      for (const u of [...cs].sort((a, b) => a - b)) out.push({ variable: v, def: d.id, use: u, kind: 'c' });
      for (const u of [...ps].sort((a, b) => a - b)) {
        const n = by.get(u)!;
        out.push({ variable: v, def: d.id, use: u, to: n.t, kind: 'p' }, { variable: v, def: d.id, use: u, to: n.f, kind: 'p' });
      }
    }
  }
  return out;
}

/** Variables in the order they are first defined. */
export function dataflowVariables(p: DfProgram): string[] {
  const out: string[] = [];
  for (const n of p.nodes) for (const v of [...n.defs, ...n.cuses, ...n.puses]) if (!out.includes(v)) out.push(v);
  return out;
}

/** Does this path run from the definition to the use with no redefinition in between? */
export function dataflowCovers(path: number[], p: DfProgram, pair: { variable: string; def: number; use: number; to?: number; kind: 'c' | 'p' }): boolean {
  const by = new Map(p.nodes.map((n) => [n.id, n]));
  for (let i = 0; i < path.length; i++) {
    if (path[i] !== pair.def) continue;
    for (let k = i + 1; k < path.length; k++) {
      if (path[k] === pair.use && (pair.kind === 'c' || path[k + 1] === pair.to)) return true;
      if (by.get(path[k]!)!.defs.includes(pair.variable)) break;
    }
  }
  return false;
}

const measure = (covered: number, total: number): DfMeasure => ({ covered, total, pct: total === 0 ? 100 : Math.round((1000 * covered) / total) / 10 });

export function solveDataflow(input: DfInput): DfResult {
  const program = DATAFLOW_PROGRAMS.find((p) => p.id === input.program)!;
  const variables = dataflowVariables(program);
  const pairs: DuPair[] = dataflowPairs(program).map((x) => ({
    ...x,
    label: pairLabel(x),
    coveredBy: input.paths.map((path, i) => (dataflowCovers(path, program, x) ? i + 1 : 0)).filter(Boolean),
  }));
  const defs: DfDef[] = [];
  const deadDefs: string[] = [];
  for (const v of variables) {
    for (const n of program.nodes.filter((x) => x.defs.includes(v))) {
      const mine = pairs.filter((x) => x.variable === v && x.def === n.id);
      if (!mine.length) deadDefs.push(`${v} at node ${n.id}`);
      else defs.push({ variable: v, node: n.id, pairs: mine.length, covered: mine.some((x) => x.coveredBy.length > 0) });
    }
  }
  const runs: DfRun[] = input.paths.map((path, i) => {
    const covers = pairs.filter((x) => x.coveredBy.includes(i + 1)).map((x) => x.label);
    return { path, covers, note: `Path ${i + 1}: ${path.join(' → ')} covers ${covers.length} du-pair${covers.length === 1 ? '' : 's'}${covers.length ? `: ${covers.join('; ')}` : ''}.` };
  });
  const cs = pairs.filter((x) => x.kind === 'c');
  const ps = pairs.filter((x) => x.kind === 'p');
  const allDefs = measure(defs.filter((d) => d.covered).length, defs.length);
  const allCUses = measure(cs.filter((x) => x.coveredBy.length).length, cs.length);
  const allPUses = measure(ps.filter((x) => x.coveredBy.length).length, ps.length);
  const allUses = measure(pairs.filter((x) => x.coveredBy.length).length, pairs.length);
  const missing = pairs.filter((x) => !x.coveredBy.length).map((x) => x.label);
  const n = input.paths.length;
  const answer =
    `${n} test path${n === 1 ? '' : 's'}: all-defs ${fmt(allDefs.pct)}% (${allDefs.covered} of ${allDefs.total} definitions), ` +
    `all-c-uses ${fmt(allCUses.pct)}% (${allCUses.covered} of ${allCUses.total}), all-p-uses ${fmt(allPUses.pct)}% (${allPUses.covered} of ${allPUses.total}) ` +
    `and all-uses ${fmt(allUses.pct)}% (${allUses.covered} of ${allUses.total} du-pairs).`;
  return { input, program, edges: dataflowEdges(program), variables, pairs, defs, deadDefs, runs, allDefs, allCUses, allPUses, allUses, missing, answer };
}
