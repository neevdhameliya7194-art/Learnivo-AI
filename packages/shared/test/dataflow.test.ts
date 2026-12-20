import { describe, expect, it } from 'vitest';
import { DATAFLOW_PROGRAMS, dataflowCovers, dataflowEdges, dataflowPairs, parseDataflow, solveDataflow } from '../src/dataflow';

const run = (...a: Parameters<typeof parseDataflow>) => {
  const p = parseDataflow(...a);
  if (!p.values) throw new Error(p.error);
  return solveDataflow(p.values);
};

/** Every entry-to-exit path that visits no node more than three times. */
function allPaths(id: string) {
  const p = DATAFLOW_PROGRAMS.find((x) => x.id === id)!;
  const edges = dataflowEdges(p);
  const exit = p.nodes.find((n) => n.next === undefined && n.t === undefined)!.id;
  const out: number[][] = [];
  const walk = (path: number[]) => {
    const last = path[path.length - 1]!;
    if (last === exit) return void out.push(path);
    for (const [a, b] of edges) if (a === last && path.filter((x) => x === b).length < 3) walk([...path, b]);
  };
  walk([p.nodes[0]!.id]);
  return { p, out };
}

describe('Data-flow testing: du-pairs and coverage', () => {
  it('finds the du-pairs of the summing loop', () => {
    const r = run('sum', '1 2 3 6');
    expect(r.variables).toEqual(['n', 's', 'i']);
    expect(r.pairs.map((x) => x.label)).toEqual([
      'n: (1, 3→4)',
      'n: (1, 3→6)',
      's: (2, 4)',
      's: (2, 6)',
      's: (4, 4)',
      's: (4, 6)',
      'i: (2, 4)',
      'i: (2, 5)',
      'i: (2, 3→4)',
      'i: (2, 3→6)',
      'i: (5, 4)',
      'i: (5, 5)',
      'i: (5, 3→4)',
      'i: (5, 3→6)',
    ]);
    expect(r.runs[0]!.note).toBe('Path 1: 1 → 2 → 3 → 6 covers 3 du-pairs: n: (1, 3→6); s: (2, 6); i: (2, 3→6).');
  });

  it('measures all-defs, all-c-uses, all-p-uses and all-uses', () => {
    const r = run('sum', '1 2 3 6; 1 2 3 4 5 3 6');
    expect(r.answer).toBe('2 test paths: all-defs 100% (5 of 5 definitions), all-c-uses 62.5% (5 of 8), all-p-uses 83.3% (5 of 6) and all-uses 71.4% (10 of 14 du-pairs).');
    expect(r.missing).toEqual(['s: (4, 4)', 'i: (5, 4)', 'i: (5, 5)', 'i: (5, 3→4)']);
    const two = run('sum', '1 2 3 6; 1 2 3 4 5 3 4 5 3 6');
    expect(two.allUses).toEqual({ covered: 14, total: 14, pct: 100 });
  });

  it('a redefinition in between stops a pair being covered', () => {
    const r = run('max', '1 2 3 5 6 7');
    // m defined at 3 is redefined at 6 before node 7 uses it.
    expect(r.pairs.find((x) => x.label === 'm: (3, 7)')!.coveredBy).toEqual([]);
    expect(r.pairs.find((x) => x.label === 'm: (6, 7)')!.coveredBy).toEqual([1]);
    expect(r.pairs.find((x) => x.label === 'm: (3, 6)')!.coveredBy).toEqual([1]);
  });

  it('the fast power program', () => {
    const r = run('power', '1 2 3 4 5 6 3 4 6 3 7');
    expect(r.variables).toEqual(['x', 'n', 'p']);
    expect(r.answer).toBe('1 test path: all-defs 100% (6 of 6 definitions), all-c-uses 70% (7 of 10), all-p-uses 62.5% (5 of 8) and all-uses 66.7% (12 of 18 du-pairs).');
    expect(r.missing).toEqual(['x: (6, 5)', 'n: (1, 3→7)', 'n: (1, 4→6)', 'n: (6, 4→5)', 'p: (2, 7)', 'p: (5, 5)']);
    expect(r.deadDefs).toEqual([]);
  });

  it('agrees with brute force over every path with a few loop turns', () => {
    for (const p of DATAFLOW_PROGRAMS) {
      const { out } = allPaths(p.id);
      const pairs = dataflowPairs(p);
      // Every pair found statically is covered by some real path...
      for (const x of pairs) expect(out.some((path) => dataflowCovers(path, p, x)), `${p.id} ${JSON.stringify(x)}`).toBe(true);
      // ...and every def → use a path covers is one of the pairs.
      const keys = new Set(pairs.map((x) => `${x.variable}${x.def}-${x.use}-${x.to ?? ''}`));
      for (const path of out) {
        for (let i = 0; i < path.length; i++) {
          const d = p.nodes.find((n) => n.id === path[i])!;
          for (const v of d.defs) {
            for (let k = i + 1; k < path.length; k++) {
              const n = p.nodes.find((x) => x.id === path[k])!;
              if (n.cuses.includes(v)) expect(keys.has(`${v}${d.id}-${n.id}-`)).toBe(true);
              if (n.puses.includes(v)) expect(keys.has(`${v}${d.id}-${n.id}-${path[k + 1]}`)).toBe(true);
              if (n.defs.includes(v)) break;
            }
          }
        }
      }
      // With all those paths, all-uses is complete.
      const r = solveDataflow({ program: p.id, paths: out.slice(0, 6) });
      expect(r.allUses.total).toBe(pairs.length);
    }
  });

  it('accepts arrows and commas', () => {
    expect(parseDataflow('sum', '1 → 2 → 3 → 6').values!.paths).toEqual([[1, 2, 3, 6]]);
    expect(parseDataflow('sum', '1-2-3-6\n1,2,3,4,5,3,6').values!.paths).toEqual([
      [1, 2, 3, 6],
      [1, 2, 3, 4, 5, 3, 6],
    ]);
  });

  it('explains every mistake', () => {
    expect(parseDataflow('nope', '1').error).toBe('Pick one of the programs.');
    expect(parseDataflow('sum', ' ; ').error).toBe('Type at least one test path as node numbers, such as 1 2 3 6.');
    expect(parseDataflow('sum', Array(7).fill('1 2 3 6').join(';')).error).toBe('Use at most 6 test paths.');
    expect(parseDataflow('sum', '1 2 x').error).toBe('"1 2 x" is not a path. Write node numbers separated by spaces, and separate paths with ";".');
    expect(parseDataflow('sum', `1 2 ${'3 4 5 '.repeat(13)}3 6`).error).toBe('Path 1 is too long: use at most 40 nodes.');
    expect(parseDataflow('sum', '1 2 3 6; 1 2 9 6').error).toBe('Path 2 uses node 9, which is not in this program.');
    expect(parseDataflow('sum', '2 3 6').error).toBe('Path 1 must start at node 1, the entry.');
    expect(parseDataflow('sum', '1 2 3 4').error).toBe('Path 1 must end at node 6, the exit.');
    expect(parseDataflow('sum', '1 2 4 5 3 6').error).toBe('Path 1 goes from 2 to 4, but there is no edge 2 → 4.');
  });
});
