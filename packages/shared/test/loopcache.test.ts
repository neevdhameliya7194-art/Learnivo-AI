import { describe, expect, it } from 'vitest';
import { LOOP_PROGRAMS, loopAnswer, parseLoops, runLoop, solveLoops, walkLoop, type LoopProgram } from '../src/loopcache';

const base = { n: '16', line: '4', lines: '8', ways: '8', block: '4' };
const input = (o: Partial<typeof base> = {}) => {
  const p = parseLoops({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return p.values;
};
const misses = (id: LoopProgram, o: Partial<typeof base> = {}) => runLoop(id, input(o)).misses;

describe('loops and the cache', () => {
  it('textbook counts', () => {
    expect(misses('rows')).toBe(64); // n²/L
    expect(misses('columns')).toBe(256); // 16 lines per column do not fit in 8
    expect(misses('columns', { lines: '16', ways: '16' })).toBe(64); // now they fit
    expect(misses('columns', { line: '1' })).toBe(256);
    // Blocks of 4 × 4 with 4 numbers in a line: 4 lines of A and 4 of B fit in 8 lines.
    expect(misses('transposeB')).toBe(128);
    expect(misses('transpose')).toBe(64 + 256);
    const r = solveLoops(input());
    expect(loopAnswer(r.runs[1]!, r)).toBe('Sum by columns: 256 misses in 256 accesses (100 %). Sum by rows: 64.');
  });

  it('every program touches the right elements the right number of times', () => {
    for (const { id } of LOOP_PROGRAMS)
      for (const [n, b] of [[4, 2], [5, 2], [6, 4], [3, 3], [7, 1]] as const) {
        const seen = [0, 1, 2].map(() => Array(n * n).fill(0) as number[]);
        walkLoop(id, n, b, (m, i, j) => void seen[m]![i * n + j]!++);
        const blocks = Math.ceil(n / b);
        const want = { rows: [1, 0, 0], columns: [1, 0, 0], transpose: [1, 1, 0], transposeB: [1, 1, 0], ijk: [n, n, 1], ikj: [1, n, n], blocked: [n, n, blocks] }[id];
        seen.forEach((s, m) => expect(s).toEqual(Array(n * n).fill(want[m])));
      }
  });

  it('the multiply orders really compute the product', () => {
    const n = 5;
    const A = Array.from({ length: 25 }, (_, i) => (i * 7) % 11);
    const B = Array.from({ length: 25 }, (_, i) => (i * 5) % 13);
    const want = Array.from({ length: 25 }, (_, x) => [0, 1, 2, 3, 4].reduce((s, k) => s + A[Math.floor(x / 5) * 5 + k]! * B[k * 5 + (x % 5)]!, 0));
    for (const id of ['ijk', 'ikj', 'blocked'] as const) {
      const C = Array(25).fill(0) as number[];
      let a: [number, number] = [0, 0];
      walkLoop(id, n, 2, (m, i, j) => {
        if (id === 'ikj') {
          if (m === 0) a = [i, j];
          if (m === 1) C[a[0] * n + j]! += A[a[0] * n + a[1]]! * B[i * n + j]!;
        } else {
          if (m === 0) a = [i, j];
          if (m === 1) C[a[0] * n + j]! += A[a[0] * n + a[1]]! * B[i * n + j]!;
        }
      });
      expect(C).toEqual(want);
    }
  });

  it('misses agree with stack distances (random caches)', () => {
    let seed = 17;
    const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let t = 0; t < 60; t++) {
      const n = 2 + int(8);
      const line = 2 ** int(4);
      const lines = 2 ** int(6);
      const ways = 2 ** int(Math.log2(lines) + 1);
      const block = 1 + int(n);
      const id = LOOP_PROGRAMS[int(7)]!.id;
      const trace: number[] = [];
      const room = Math.ceil((n * n) / line);
      walkLoop(id, n, block, (m, i, j) => void trace.push(m * room + Math.floor((i * n + j) / line)));
      const sets = lines / ways;
      // A miss: first use, or `ways` or more other lines of the same set since the last use.
      let count = 0;
      trace.forEach((x, k) => {
        const before = trace.lastIndexOf(x, k - 1);
        if (k === 0 || before < 0 || new Set(trace.slice(before + 1, k).filter((v) => v % sets === x % sets)).size >= ways) count++;
      });
      const r = runLoop(id, { n, line, lines, ways, block });
      expect(r.misses).toBe(count);
      expect(r.accesses).toBe(trace.length);
      expect(r.map.reduce((a, v) => a + v, 0)).toBe(r.by[r.mapOf === 'A' ? 0 : 1]);
    }
  });

  it('mistakes and limits', () => {
    const e = (o: Partial<typeof base>) => parseLoops({ ...base, ...o }).error;
    expect(e({ n: '33' })).toBe('The matrix size n must be 2 to 32.');
    expect(e({ line: '3' })).toBe('Numbers in one line must be 1, 2, 4, 8 or 16.');
    expect(e({ lines: '12' })).toBe('The number of lines must be a power of 2, at most 256.');
    expect(e({ ways: '16' })).toBe('The ways must be a power of 2, at most the 8 lines of the cache.');
    expect(e({ ways: '0' })).toBe('The ways must be a power of 2, at most the 8 lines of the cache.');
    expect(e({ block: '17' })).toBe('The block size b must be 1 to 16.');
    expect(solveLoops(input({ n: '32' })).runs.map((r) => r.id)).toEqual(['rows', 'columns', 'transpose', 'transposeB']);
  });
});
