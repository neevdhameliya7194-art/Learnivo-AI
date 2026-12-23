/**
 * Cache misses of loops over n × n matrices that are stored row by row (as in C).
 * The cache has `lines` lines of `line` numbers each, `ways` lines in a set, LRU, and brings the line
 * in on a write miss too. Matrices A, B and C follow each other in memory, each from a new line on.
 * Loop variables and the running sum stay in registers. Every access is simulated. Deterministic, no AI.
 */

export const LOOP_LIMITS = { n: 32, multiply: 24, lines: 256, line: 16 } as const;

export type LoopProgram = 'rows' | 'columns' | 'transpose' | 'transposeB' | 'ijk' | 'ikj' | 'blocked';

export const LOOP_PROGRAMS: { id: LoopProgram; name: string; code: string; note: string }[] = [
  { id: 'rows', name: 'Sum by rows', code: 'for i\n  for j\n    s += A[i][j]', note: 'Neighbours in a row lie next to each other in memory, so one miss brings in the next numbers too.' },
  { id: 'columns', name: 'Sum by columns', code: 'for j\n  for i\n    s += A[i][j]', note: 'Each step jumps a whole row further. The line that was fetched helps only if it is still there one column later.' },
  { id: 'transpose', name: 'Transpose', code: 'for i\n  for j\n    B[j][i] = A[i][j]', note: 'A is read by rows, but B is written by columns.' },
  { id: 'transposeB', name: 'Transpose in blocks', code: 'for each b × b block\n  for i in the block\n    for j in the block\n      B[j][i] = A[i][j]', note: 'Inside a small block the lines of A and of B can all stay in the cache until they are used up.' },
  { id: 'ijk', name: 'Multiply, order ijk', code: 'for i\n  for j\n    for k\n      s += A[i][k]·B[k][j]\n    C[i][j] = s', note: 'The inner loop walks down a column of B, the slow direction.' },
  { id: 'ikj', name: 'Multiply, order ikj', code: 'for i\n  for k\n    a = A[i][k]\n    for j\n      C[i][j] += a·B[k][j]', note: 'The same sums in another order: now the inner loop walks along rows of B and C.' },
  { id: 'blocked', name: 'Multiply in blocks', code: 'for each b × b block of B (j, k)\n  for i\n    for j in the block\n      s = C[i][j]\n      for k in the block\n        s += A[i][k]·B[k][j]\n      C[i][j] = s', note: 'One block of B is used for all rows of A before the next block is fetched.' },
];

export interface LoopInput {
  n: number;
  /** Numbers in one line. */
  line: number;
  lines: number;
  ways: number;
  block: number;
}

export interface LoopRun {
  id: LoopProgram;
  accesses: number;
  misses: number;
  /** Misses by matrix, in the order A, B, C (0 when it is not used). */
  by: [number, number, number];
  /** Misses at every element of the matrix that the program walks in the hard direction. */
  map: number[];
  mapOf: 'A' | 'B';
}

export interface LoopResult {
  input: LoopInput;
  runs: LoopRun[];
}

type Visit = (matrix: 0 | 1 | 2, i: number, j: number) => void;

/** Calls visit for every memory access of a program, in order. */
export function walkLoop(id: LoopProgram, n: number, b: number, visit: Visit): void {
  const all = Array.from({ length: n }, (_, i) => i);
  const starts = all.filter((i) => i % b === 0);
  const part = (from: number) => all.slice(from, from + b);
  if (id === 'rows') for (const i of all) for (const j of all) visit(0, i, j);
  else if (id === 'columns') for (const j of all) for (const i of all) visit(0, i, j);
  else if (id === 'transpose')
    for (const i of all)
      for (const j of all) {
        visit(0, i, j);
        visit(1, j, i);
      }
  else if (id === 'transposeB') {
    for (const ii of starts)
      for (const jj of starts)
        for (const i of part(ii))
          for (const j of part(jj)) {
            visit(0, i, j);
            visit(1, j, i);
          }
  } else if (id === 'ijk') {
    for (const i of all)
      for (const j of all) {
        for (const k of all) {
          visit(0, i, k);
          visit(1, k, j);
        }
        visit(2, i, j);
      }
  } else if (id === 'ikj') {
    for (const i of all)
      for (const k of all) {
        visit(0, i, k);
        for (const j of all) {
          visit(1, k, j);
          visit(2, i, j);
        }
      }
  } else {
    for (const jj of starts)
      for (const kk of starts)
        for (const i of all)
          for (const j of part(jj)) {
            visit(2, i, j);
            for (const k of part(kk)) {
              visit(0, i, k);
              visit(1, k, j);
            }
          }
  }
}

export function runLoop(id: LoopProgram, input: LoopInput): LoopRun {
  const { n, line, lines, ways, block } = input;
  const sets = lines / ways;
  // The newest line of a set is last.
  const cache: number[][] = Array.from({ length: sets }, () => []);
  // Lines of one matrix; each matrix starts on a new line.
  const room = Math.ceil((n * n) / line);
  const by: [number, number, number] = [0, 0, 0];
  const map = Array(n * n).fill(0) as number[];
  const of = id === 'rows' || id === 'columns' ? 0 : 1;
  let accesses = 0;
  walkLoop(id, n, block, (m, i, j) => {
    accesses++;
    const address = m * room + Math.floor((i * n + j) / line);
    const set = cache[address % sets]!;
    const at = set.indexOf(address);
    if (at >= 0) set.splice(at, 1);
    else {
      by[m]++;
      if (m === of) map[i * n + j]!++;
      if (set.length === ways) set.shift();
    }
    set.push(address);
  });
  return { id, accesses, misses: by[0] + by[1] + by[2], by, map, mapOf: of ? 'B' : 'A' };
}

export function solveLoops(input: LoopInput): LoopResult {
  return { input, runs: LOOP_PROGRAMS.filter((p) => input.n <= LOOP_LIMITS.multiply || !['ijk', 'ikj', 'blocked'].includes(p.id)).map((p) => runLoop(p.id, input)) };
}

const percent = (r: LoopRun) => Number(((100 * r.misses) / r.accesses).toFixed(1));
export const loopPercent = percent;

export function loopAnswer(r: LoopRun, result: LoopResult): string {
  const name = LOOP_PROGRAMS.find((p) => p.id === r.id)!.name;
  const group = { rows: ['columns'], columns: ['rows'], transpose: ['transposeB'], transposeB: ['transpose'], ijk: ['ikj', 'blocked'], ikj: ['ijk', 'blocked'], blocked: ['ijk', 'ikj'] }[r.id];
  const others = group.map((id) => result.runs.find((x) => x.id === id)!).map((x) => `${LOOP_PROGRAMS.find((p) => p.id === x.id)!.name}: ${x.misses}`);
  return `${name}: ${r.misses} misses in ${r.accesses} accesses (${percent(r)} %). ${others.join('. ')}.`;
}

export function parseLoops(t: Record<keyof LoopInput, string>): { values?: LoopInput; error?: string } {
  const num = (s: string) => (/^\d{1,5}$/.test(s.trim()) ? Number(s) : NaN);
  const power = (v: number) => v > 0 && (v & (v - 1)) === 0;
  const L = LOOP_LIMITS;
  const n = num(t.n);
  if (!(n >= 2 && n <= L.n)) return { error: `The matrix size n must be 2 to ${L.n}.` };
  const line = num(t.line);
  if (!(power(line) && line <= L.line)) return { error: `Numbers in one line must be 1, 2, 4, 8 or ${L.line}.` };
  const lines = num(t.lines);
  if (!(power(lines) && lines <= L.lines)) return { error: `The number of lines must be a power of 2, at most ${L.lines}.` };
  const ways = num(t.ways);
  if (!(power(ways) && ways <= lines)) return { error: `The ways must be a power of 2, at most the ${lines} lines of the cache.` };
  const block = num(t.block);
  if (!(block >= 1 && block <= n)) return { error: `The block size b must be 1 to ${n}.` };
  return { values: { n, line, lines, ways, block } };
}
