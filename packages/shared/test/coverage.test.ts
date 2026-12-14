import { describe, expect, it } from 'vitest';
import { COVERAGE_PROGRAMS, coveragePaths, parseCoverage, solveCoverage } from '../src/coverage';

const run = (program: string, tests: string) => {
  const p = parseCoverage(program, tests);
  if (!p.values) throw new Error(p.error);
  return solveCoverage(p.values);
};

describe('Statement, branch, condition and path coverage', () => {
  it('one test can cover every statement but only half the branches', () => {
    const r = run('twoifs', '1, 1');
    expect(r.runs[0]).toMatchObject({ path: [1, 2, 3, 4, 5, 6], output: 2 });
    expect(r.answer).toBe('1 test: statement coverage 100% (6 of 6 nodes), branch coverage 50% (2 of 4 outcomes), condition coverage 50% (2 of 4) and path coverage 25% (1 of 4 paths).');
    expect(r.branches.missing).toEqual(['node 2 false', 'node 4 false']);
    expect(r.cyclomatic).toBe(3);
    expect(r.runs[0]!.note).toBe('Test (1, 1) runs 1 → 2 → 3 → 4 → 5 → 6 and returns 2. Decisions: node 2: x > 0 is true → true; node 4: y > 0 is true → true.');
  });

  it('full branch coverage can still leave paths untested', () => {
    const r = run('twoifs', '1, 1; −1, −1');
    expect(r.branches.pct).toBe(100);
    expect(r.pathCov).toEqual({ covered: 2, total: 4, pct: 50 });
    expect(run('twoifs', '1,1; -1,-1; 1,-1; -1,1').pathCov.pct).toBe(100);
  });

  it('short-circuit evaluation skips the second condition', () => {
    const r = run('compound', '1, 1; -1, 5');
    expect(r.runs.map((x) => x.output)).toEqual([2, 0]);
    expect(r.runs[1]!.note).toBe('Test (−1, 5) runs 1 → 2 → 4 → 6 and returns 0. Decisions: node 2: x > 0 is false, so y > 0 is skipped → false; node 4: x == y is false, y < 0 is false → false.');
    expect(r.branches.pct).toBe(100);
    expect(r.conditions).toEqual({ covered: 6, total: 8, pct: 75, missing: ['y > 0 false', 'y < 0 true'] });
    expect(r.answer).toBe('2 tests: statement coverage 100% (6 of 6 nodes), branch coverage 100% (4 of 4 outcomes), condition coverage 75% (6 of 8) and path coverage 50% (2 of 4 paths).');
  });

  it('the nested program has four paths and V = 4', () => {
    const r = run('nested', '5, 2');
    expect(r.paths).toHaveLength(4);
    expect(r.cyclomatic).toBe(4);
    expect(r.statements).toEqual({ covered: 5, total: 7, pct: 71.4 });
    expect(r.runs[0]!.output).toBe(5);
  });

  it('every path is feasible, V = decisions + 1, and coverage levels subsume each other on random tests', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (const p of COVERAGE_PROGRAMS) {
      const paths = coveragePaths(p).map((x) => x.join('-'));
      const seen = new Set<string>();
      for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) seen.add(run(p.id, `${x}, ${y}`).runs[0]!.path.join('-'));
      expect([...seen].sort()).toEqual([...paths].sort());
      const r0 = run(p.id, '0, 0');
      expect(r0.cyclomatic).toBe(p.nodes.filter((n) => n.kind === 'if').length + 1);
      for (let k = 0; k < 200; k++) {
        const n = 1 + Math.floor(rnd() * 5);
        const tests = Array.from({ length: n }, () => `${Math.floor(rnd() * 9) - 4}, ${Math.floor(rnd() * 9) - 4}`).join('; ');
        const r = run(p.id, tests);
        if (r.pathCov.pct === 100) expect(r.branches.pct).toBe(100);
        if (r.branches.pct === 100) expect(r.statements.pct).toBe(100);
        expect(r.coveredNodes.length).toBe(r.statements.covered);
      }
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseCoverage('loop', '1, 1').error).toBe('Pick one of the programs.');
    expect(parseCoverage('twoifs', '  ').error).toBe('Type at least one test as x, y, such as 3, 5.');
    expect(parseCoverage('twoifs', '1, 1; 2').error).toBe('"2" is not a test. Write each test as two whole numbers x, y and separate tests with ";".');
    expect(parseCoverage('twoifs', '1000, 1').error).toBe('Keep x and y between −999 and 999.');
    expect(parseCoverage('twoifs', Array.from({ length: 9 }, () => '1, 1').join('; ')).error).toBe('Use at most 8 tests.');
    expect(parseCoverage('twoifs', '(3, −4)\n0 0').values).toEqual({ program: 'twoifs', tests: [[3, -4], [0, 0]] });
  });
});
