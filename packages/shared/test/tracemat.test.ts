import { describe, expect, it } from 'vitest';
import { TRACEMAT_EXAMPLES, parseTrace, solveTrace, traceList } from '../src/tracemat';

const run = (...a: Parameters<typeof parseTrace>) => {
  const p = parseTrace(...a);
  if (!p.values) throw new Error(p.error);
  return solveTrace(p.values);
};
const example = (i: number) => {
  const e = TRACEMAT_EXAMPLES[i]!;
  return run(e.reqs, e.tests, e.failed, e.changed);
};

describe('Requirements traceability matrix', () => {
  it('finds the untested requirement, the orphan test, the state of each and the tests to run again', () => {
    const r = example(0);
    expect(r).toMatchObject({ covered: 5, uncovered: ['R5'], orphans: ['T6'], dangling: [], rerun: ['T1', 'T2'], smallest: ['T1', 'T3', 'T5'] });
    expect(r.reqs.map((x) => x.state)).toEqual(['passed', 'passed', 'passed', 'failed', 'untested', 'passed']);
    expect(r.verified).toBeCloseTo(200 / 3, 10);
    expect(r.answer).toBe('5 of 6 requirements have a test: 83.33% coverage. R5 has none. T6 traces to no listed requirement. After a change to R2, run T1 and T2 again.');
  });

  it('full coverage, and links left behind by a deleted requirement', () => {
    expect(example(1)).toMatchObject({ coverage: 100, uncovered: [], orphans: [], smallest: ['T1', 'T3'], rerun: ['T2', 'T3'] });
    const r = example(2);
    expect(r).toMatchObject({ orphans: ['T3'], dangling: ['T2 → R9', 'T3 → R9'], smallest: ['T1', 'T2'] });
    expect(r.answer).toBe('2 of 3 requirements have a test: 66.67% coverage. R3 has none. T3 traces to no listed requirement. After a change to R1 and R2, run T1 and T2 again.');
  });

  it('nothing covered, and a change nobody tests', () => {
    const r = run('R1', 'T1:', '', 'R1');
    expect(r).toMatchObject({ coverage: 0, verified: 0, smallest: [], rerun: [] });
    expect(r.answer).toBe('0 of 1 requirement has a test: 0% coverage. R1 has none. T1 traces to no listed requirement. No test checks R1, so the change would go untested.');
  });

  it('agrees with a plain count and a recursive set cover on random matrices', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const reqs = Array.from({ length: 1 + Math.floor(rnd() * 8) }, (_, i) => `R${i + 1}`);
      const tests = Array.from({ length: 1 + Math.floor(rnd() * 7) }, (_, i) => ({ name: `T${i + 1}`, links: reqs.filter(() => rnd() < 0.3) }));
      const r = solveTrace({ reqs, tests, failed: [], changed: [reqs[0]!] });
      const touched = new Set(tests.flatMap((x) => x.links));
      expect(r.covered).toBe(touched.size);
      expect(r.verified).toBe(r.coverage);
      expect(r.rerun).toEqual(r.reqs[0]!.tests);
      // Branch on the first requirement still missing: one of its tests must be chosen.
      const need = (left: string[]): number => (left.length ? 1 + Math.min(...tests.filter((x) => x.links.includes(left[0]!)).map((x) => need(left.filter((l) => !x.links.includes(l))))) : 0);
      expect(r.smallest.length).toBe(need([...touched]));
      expect(new Set(tests.filter((x) => r.smallest.includes(x.name)).flatMap((x) => x.links))).toEqual(touched);
    }
  });

  it('reads lower case, commas and semicolons', () => {
    expect(run('r1, r2', 't1: r1, r2; t2: r2 r2', 't2', '')).toMatchObject({ covered: 2, input: { failed: ['T2'], tests: [{ name: 'T1', links: ['R1', 'R2'] }, { name: 'T2', links: ['R2'] }] } });
    expect([traceList([]), traceList(['A']), traceList(['A', 'B', 'C'])]).toEqual(['', 'A', 'A, B and C']);
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseTrace>) => parseTrace(...a).error;
    expect(e('', 'T1: R1', '', '')).toBe('List the requirements, such as R1 R2 R3.');
    expect(e(Array.from({ length: 13 }, (_, i) => `R${i}`).join(' '), 'T1:', '', '')).toBe('Use at most 12 requirements.');
    expect(e('1R', 'T1:', '', '')).toBe('"1R" is not a requirement name. Use a letter first, then letters or digits, 4 characters at most, such as R1.');
    expect(e('R1 R1', 'T1:', '', '')).toBe('Requirement R1 is listed twice.');
    expect(e('R1', 'T1 R1', '', '')).toBe('"T1 R1" needs a colon after the test name, such as T1: R1 R2.');
    expect(e('R1', 'TEST1: R1', '', '')).toBe('"TEST1" is not a test name. Use a letter first, then letters or digits, 4 characters at most, such as T1.');
    expect(e('R1', 'T1: R1\nT1: R1', '', '')).toBe('Test T1 is listed twice.');
    expect(e('R1', 'T1: R-1', '', '')).toBe('"R-1" is not a requirement name. Use a letter first, then letters or digits, 4 characters at most, such as R1.');
    expect(e('R1', '', '', '')).toBe('List the tests, one on each line, such as T1: R1 R2.');
    expect(e('R1', Array.from({ length: 11 }, (_, i) => `T${i}: R1`).join('\n'), '', '')).toBe('Use at most 10 tests.');
    expect(e('R1', 'T1: R1', 'T2', '')).toBe('T2 is marked as failed, but it is not in the list of tests.');
    expect(e('R1', 'T1: R1', '', 'R2')).toBe('R2 is marked as changed, but it is not in the list of requirements.');
  });
});
