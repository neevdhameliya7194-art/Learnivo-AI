/**
 * White-box test coverage of small loop-free programs: run test inputs (x, y) through a
 * control-flow graph and measure statement, branch (decision), condition and path coverage,
 * with the cyclomatic number V = E − N + 2. Conditions use short-circuit evaluation like C,
 * Java and Python: a simple condition that is never evaluated is not covered by that test.
 * Deterministic, no AI.
 */

export const COVERAGE_LIMITS = { maxTests: 8, maxAbs: 999 } as const;

type Env = { x: number; y: number; v: Record<string, number> };

export interface CovAtom {
  text: string;
  test: (e: Env) => boolean;
}

export interface CovNode {
  id: number;
  code: string;
  kind: 'stmt' | 'if' | 'return';
  /** Next node for a statement. */
  next?: number;
  /** Targets of a decision. */
  t?: number;
  f?: number;
  atoms?: CovAtom[];
  op?: '&&' | '||';
  run?: (e: Env) => void;
  ret?: (e: Env) => number;
  /** Grid position for the diagram. */
  col: number;
  row: number;
}

export interface CovProgram {
  id: string;
  name: string;
  nodes: CovNode[];
}

const at = (text: string, test: (e: Env) => boolean): CovAtom => ({ text, test });

export const COVERAGE_PROGRAMS: readonly CovProgram[] = [
  {
    id: 'twoifs',
    name: 'Two ifs in a row',
    nodes: [
      { id: 1, code: 's = 0', kind: 'stmt', next: 2, run: (e) => (e.v.s = 0), col: 1, row: 0 },
      { id: 2, code: 'if x > 0', kind: 'if', atoms: [at('x > 0', (e) => e.x > 0)], t: 3, f: 4, col: 1, row: 1 },
      { id: 3, code: 's = s + x', kind: 'stmt', next: 4, run: (e) => (e.v.s! += e.x), col: 2, row: 2 },
      { id: 4, code: 'if y > 0', kind: 'if', atoms: [at('y > 0', (e) => e.y > 0)], t: 5, f: 6, col: 1, row: 3 },
      { id: 5, code: 's = s + y', kind: 'stmt', next: 6, run: (e) => (e.v.s! += e.y), col: 2, row: 4 },
      { id: 6, code: 'return s', kind: 'return', ret: (e) => e.v.s!, col: 1, row: 5 },
    ],
  },
  {
    id: 'nested',
    name: 'Nested decisions',
    nodes: [
      { id: 1, code: 'm = 0', kind: 'stmt', next: 2, run: (e) => (e.v.m = 0), col: 1, row: 0 },
      { id: 2, code: 'if x > y', kind: 'if', atoms: [at('x > y', (e) => e.x > e.y)], t: 3, f: 5, col: 1, row: 1 },
      { id: 3, code: 'if x > 0', kind: 'if', atoms: [at('x > 0', (e) => e.x > 0)], t: 4, f: 7, col: 0, row: 2 },
      { id: 4, code: 'm = x', kind: 'stmt', next: 7, run: (e) => (e.v.m = e.x), col: 0, row: 3 },
      { id: 5, code: 'if y > 0', kind: 'if', atoms: [at('y > 0', (e) => e.y > 0)], t: 6, f: 7, col: 2, row: 2 },
      { id: 6, code: 'm = y', kind: 'stmt', next: 7, run: (e) => (e.v.m = e.y), col: 2, row: 3 },
      { id: 7, code: 'return m', kind: 'return', ret: (e) => e.v.m!, col: 1, row: 4 },
    ],
  },
  {
    id: 'compound',
    name: 'Compound condition',
    nodes: [
      { id: 1, code: 'd = 0', kind: 'stmt', next: 2, run: (e) => (e.v.d = 0), col: 1, row: 0 },
      { id: 2, code: 'if x > 0 && y > 0', kind: 'if', op: '&&', atoms: [at('x > 0', (e) => e.x > 0), at('y > 0', (e) => e.y > 0)], t: 3, f: 4, col: 1, row: 1 },
      { id: 3, code: 'd = x * y', kind: 'stmt', next: 4, run: (e) => (e.v.d = e.x * e.y), col: 2, row: 2 },
      { id: 4, code: 'if x == y || y < 0', kind: 'if', op: '||', atoms: [at('x == y', (e) => e.x === e.y), at('y < 0', (e) => e.y < 0)], t: 5, f: 6, col: 1, row: 3 },
      { id: 5, code: 'd = d + 1', kind: 'stmt', next: 6, run: (e) => (e.v.d! += 1), col: 2, row: 4 },
      { id: 6, code: 'return d', kind: 'return', ret: (e) => e.v.d!, col: 1, row: 5 },
    ],
  },
];

export interface CovInput {
  program: string;
  tests: [number, number][];
}

export interface CovRun {
  x: number;
  y: number;
  path: number[];
  /** Decision outcomes taken, such as "2T". */
  outcomes: string[];
  /** Simple-condition outcomes evaluated, such as "2a:T" (a = first condition of node 2). */
  conds: string[];
  output: number;
  note: string;
}

export interface CovResult {
  input: CovInput;
  program: CovProgram;
  runs: CovRun[];
  edges: [number, number, 'T' | 'F' | ''][];
  paths: number[][];
  cyclomatic: number;
  statements: { covered: number; total: number; pct: number };
  branches: { covered: number; total: number; pct: number; missing: string[] };
  conditions: { covered: number; total: number; pct: number; missing: string[] };
  pathCov: { covered: number; total: number; pct: number };
  coveredNodes: number[];
  coveredEdges: string[];
  answer: string;
}

const fmt = (n: number) => {
  const s = Number(n.toPrecision(4)).toString();
  return s.startsWith('-') ? `−${s.slice(1)}` : s;
};

export function parseCoverage(program: string, testsText: string): { values?: CovInput; error?: string } {
  if (!COVERAGE_PROGRAMS.some((p) => p.id === program)) return { error: 'Pick one of the programs.' };
  const parts = testsText
    .replace(/−/g, '-')
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type at least one test as x, y, such as 3, 5.' };
  if (parts.length > COVERAGE_LIMITS.maxTests) return { error: `Use at most ${COVERAGE_LIMITS.maxTests} tests.` };
  const tests: [number, number][] = [];
  for (const p of parts) {
    const m = /^\(?\s*(-?\d+)\s*[, ]\s*(-?\d+)\s*\)?$/.exec(p);
    if (!m) return { error: `"${p}" is not a test. Write each test as two whole numbers x, y and separate tests with ";".` };
    const x = Number(m[1]);
    const y = Number(m[2]);
    if (Math.abs(x) > COVERAGE_LIMITS.maxAbs || Math.abs(y) > COVERAGE_LIMITS.maxAbs) return { error: `Keep x and y between −${COVERAGE_LIMITS.maxAbs} and ${COVERAGE_LIMITS.maxAbs}.` };
    tests.push([x, y]);
  }
  return { values: { program, tests } };
}

const letter = (i: number) => String.fromCharCode(97 + i);

/** All entry-to-exit paths of a loop-free graph. */
export function coveragePaths(p: CovProgram): number[][] {
  const by = new Map(p.nodes.map((n) => [n.id, n]));
  const out: number[][] = [];
  const walk = (id: number, acc: number[]) => {
    const n = by.get(id)!;
    const next = [...acc, id];
    if (n.kind === 'return') out.push(next);
    else if (n.kind === 'stmt') walk(n.next!, next);
    else {
      walk(n.t!, next);
      walk(n.f!, next);
    }
  };
  walk(p.nodes[0]!.id, []);
  return out;
}

function execute(p: CovProgram, x: number, y: number): CovRun {
  const by = new Map(p.nodes.map((n) => [n.id, n]));
  const e: Env = { x, y, v: {} };
  const path: number[] = [];
  const outcomes: string[] = [];
  const conds: string[] = [];
  const said: string[] = [];
  let id = p.nodes[0]!.id;
  for (;;) {
    const n = by.get(id)!;
    path.push(id);
    if (n.kind === 'stmt') {
      n.run!(e);
      id = n.next!;
    } else if (n.kind === 'if') {
      const atoms = n.atoms!;
      let value = n.op === '||' ? false : true;
      const parts: string[] = [];
      for (const [i, a] of atoms.entries()) {
        const v = a.test(e);
        conds.push(`${n.id}${letter(i)}:${v ? 'T' : 'F'}`);
        parts.push(`${a.text} is ${v ? 'true' : 'false'}`);
        if (atoms.length === 1) value = v;
        else if (n.op === '&&') value = value && v;
        else value = value || v;
        if (atoms.length > 1 && ((n.op === '&&' && !v) || (n.op === '||' && v))) {
          if (i < atoms.length - 1) parts.push(`so ${atoms.slice(i + 1).map((b) => b.text).join(' and ')} is skipped`);
          break;
        }
      }
      outcomes.push(`${n.id}${value ? 'T' : 'F'}`);
      said.push(`node ${n.id}: ${parts.join(', ')} → ${value ? 'true' : 'false'}`);
      id = value ? n.t! : n.f!;
    } else {
      const output = n.ret!(e);
      const note = `Test (${fmt(x)}, ${fmt(y)}) runs ${path.join(' → ')} and returns ${fmt(output)}.${said.length ? ` Decisions: ${said.join('; ')}.` : ''}`;
      return { x, y, path, outcomes, conds, output, note };
    }
  }
}

const pct = (a: number, b: number) => (b === 0 ? 100 : Math.round((1000 * a) / b) / 10);

export function solveCoverage(input: CovInput): CovResult {
  const program = COVERAGE_PROGRAMS.find((p) => p.id === input.program)!;
  const runs = input.tests.map(([x, y]) => execute(program, x, y));
  const edges: [number, number, 'T' | 'F' | ''][] = [];
  for (const n of program.nodes) {
    if (n.kind === 'stmt') edges.push([n.id, n.next!, '']);
    if (n.kind === 'if') edges.push([n.id, n.t!, 'T'], [n.id, n.f!, 'F']);
  }
  const paths = coveragePaths(program);
  const cyclomatic = edges.length - program.nodes.length + 2;

  const nodes = new Set(runs.flatMap((r) => r.path));
  const outs = new Set(runs.flatMap((r) => r.outcomes));
  const conds = new Set(runs.flatMap((r) => r.conds));
  const coveredEdges = new Set<string>();
  for (const r of runs) for (let i = 0; i + 1 < r.path.length; i++) coveredEdges.add(`${r.path[i]}-${r.path[i + 1]}`);
  const runPaths = new Set(runs.map((r) => r.path.join('-')));

  const decisions = program.nodes.filter((n) => n.kind === 'if');
  const allOutcomes = decisions.flatMap((n) => [`${n.id}T`, `${n.id}F`]);
  const missingB = allOutcomes.filter((o) => !outs.has(o)).map((o) => `node ${o.slice(0, -1)} ${o.endsWith('T') ? 'true' : 'false'}`);
  const allConds = decisions.flatMap((n) => n.atoms!.flatMap((a, i) => [`${n.id}${letter(i)}:T`, `${n.id}${letter(i)}:F`]));
  const atomText = (k: string) => {
    const n = decisions.find((d) => d.id === Number(k.slice(0, -3)))!;
    return `${n.atoms![k.charCodeAt(k.length - 3) - 97]!.text} ${k.endsWith('T') ? 'true' : 'false'}`;
  };
  const missingC = allConds.filter((k) => !conds.has(k)).map(atomText);

  const statements = { covered: nodes.size, total: program.nodes.length, pct: pct(nodes.size, program.nodes.length) };
  const branches = { covered: allOutcomes.length - missingB.length, total: allOutcomes.length, pct: pct(allOutcomes.length - missingB.length, allOutcomes.length), missing: missingB };
  const conditions = { covered: allConds.length - missingC.length, total: allConds.length, pct: pct(allConds.length - missingC.length, allConds.length), missing: missingC };
  const pathCov = { covered: runPaths.size, total: paths.length, pct: pct(runPaths.size, paths.length) };
  const n = runs.length;
  const answer =
    `${n} test${n === 1 ? '' : 's'}: statement coverage ${fmt(statements.pct)}% (${statements.covered} of ${statements.total} nodes), ` +
    `branch coverage ${fmt(branches.pct)}% (${branches.covered} of ${branches.total} outcomes), ` +
    `condition coverage ${fmt(conditions.pct)}% (${conditions.covered} of ${conditions.total}) and path coverage ${fmt(pathCov.pct)}% (${pathCov.covered} of ${pathCov.total} paths).`;
  return {
    input,
    program,
    runs,
    edges,
    paths,
    cyclomatic,
    statements,
    branches,
    conditions,
    pathCov,
    coveredNodes: [...nodes].sort((a, b) => a - b),
    coveredEdges: [...coveredEdges],
    answer,
  };
}
