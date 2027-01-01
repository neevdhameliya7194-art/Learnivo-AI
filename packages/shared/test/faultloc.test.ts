import { describe, expect, it } from 'vitest';
import { FAULTLOC_EXAMPLES, parseFaultLoc, solveFaultLoc, type FaultLocFields, type FaultLocFormula } from '../src/faultloc';

const base = FAULTLOC_EXAMPLES[0]!.fields;
const run = (f: Partial<FaultLocFields>) => {
  const p = parseFaultLoc({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveFaultLoc(p.values);
};
const err = (f: Partial<FaultLocFields>) => parseFaultLoc({ ...base, ...f }).error;
let seed = 31;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);

describe('Fault localisation', () => {
  it('counts and scores by hand', () => {
    const r = run({});
    expect([r.failed, r.passed]).toEqual([1, 5]);
    // Line 4: the failed test and 1 of 5 passed tests. 1 / (1 + 1/5) = 5/6.
    expect(r.lines[3]).toMatchObject({ ef: 1, ep: 1, place: 1 });
    expect(r.lines[3]!.score).toBeCloseTo(5 / 6, 12);
    expect(r.lines[0]!.score).toBeCloseTo(0.5, 12);
    expect(r.lines[4]!.score).toBe(0);
    expect(run({ formula: 'ochiai' }).lines[3]!.score).toBeCloseTo(1 / Math.sqrt(2), 12);
    expect(run({ formula: 'jaccard' }).lines[3]!.score).toBeCloseTo(1 / 2, 12);
  });

  it('Ochiai prefers a line that every failure ran', () => {
    const f = FAULTLOC_EXAMPLES[1]!.fields;
    expect([run(f).best, run({ ...f, formula: 'ochiai' }).best]).toEqual([3, 1]);
    expect(run({ ...f, formula: 'ochiai' }).lines[2]!.score).toBeCloseTo(3 / Math.sqrt(3 * 4), 12);
  });

  it('lines that always run together tie', () => {
    const r = run(FAULTLOC_EXAMPLES[2]!.fields);
    expect([r.top, r.best, r.worst]).toEqual([[2, 3], 1, 2]);
  });

  it('random programs: bounds, symmetry and ranks agree with plain definitions', () => {
    for (let t = 0; t < 400; t++) {
      const lines = 3 + rnd(8);
      const bug = 1 + rnd(lines);
      const rows = Array.from({ length: 3 + rnd(7) }, (_, i) => {
        const fail = i === 0 || (i > 1 && rnd(2) === 0);
        const ran = Array.from({ length: lines }, (_, k) => k + 1).filter((k) => rnd(2) || (fail && k === bug));
        return { fail, ran: ran.length ? ran : [1] };
      });
      const text = (q: typeof rows) => q.map((x) => `${x.fail ? 'fail' : 'pass'} ${x.ran.join(' ')}`).join('\n');
      for (const formula of ['tarantula', 'ochiai', 'jaccard'] as FaultLocFormula[]) {
        const r = run({ lines: String(lines), tests: text(rows), formula, bug: String(bug) });
        const F = rows.filter((x) => x.fail).length;
        const P = rows.length - F;
        for (const q of r.lines) {
          const ef = rows.filter((x) => x.fail && x.ran.includes(q.line)).length;
          const ep = rows.filter((x) => !x.fail && x.ran.includes(q.line)).length;
          const want = !ef ? 0 : formula === 'tarantula' ? ef / F / (ef / F + ep / P) : formula === 'ochiai' ? ef / Math.sqrt(F * (ef + ep)) : ef / (F + ep);
          expect(q.score).toBeCloseTo(want, 12);
          expect(q.score).toBeGreaterThanOrEqual(0);
          expect(q.score).toBeLessThanOrEqual(1);
        }
        // Read the lines in order of score, the bug first or last among equals.
        const read = (late: boolean) => [...r.lines].sort((a, b) => (Math.abs(a.score - b.score) > 1e-9 ? b.score - a.score : (Number(b.line === bug) - Number(a.line === bug)) * (late ? -1 : 1))).findIndex((q) => q.line === bug) + 1;
        expect([r.best, r.worst]).toEqual([read(false), read(true)]);
        // With one bug that every failure ran, no line beats it in both counts under Ochiai or Jaccard unless it ran in fewer passed tests.
        if (formula !== 'tarantula') for (const q of r.lines) if (q.score > r.lines[bug - 1]!.score + 1e-9) expect(q.ep).toBeLessThan(r.lines[bug - 1]!.ep);
        expect(solveFaultLoc({ ...r.input, tests: [...r.input.tests].reverse() }).lines).toEqual(r.lines);
      }
    }
  });

  it('clear mistakes', () => {
    expect(err({ lines: '13' })).toBe('The program has 2 to 12 lines (a whole number).');
    expect(err({ tests: 'fail 1' })).toBe('Type 2 to 10 tests, one on each line, such as fail 1 2 5.');
    expect(err({ tests: 'bad 1\npass 1' })).toBe('Test 1 must start with pass or fail, not "bad".');
    expect(err({ tests: 'fail 1\npass' })).toBe('Test 2: type the lines that it ran.');
    expect(err({ tests: 'fail 1 9\npass 1' })).toBe('Test 1: "9" is not a line from 1 to 8.');
    expect(err({ tests: 'pass 1\npass 2' })).toBe('At least one test must fail. Without a failure there is nothing to look for.');
    expect(err({ tests: 'fail 1\nfail 2' })).toBe('At least one test must pass. Otherwise no line looks better than another.');
    expect(err({ bug: '0' })).toBe('The line with the bug must be from 1 to 8.');
    expect(err({ bug: '5' })).toBe('Line 5 did not run in every failed test, so it cannot be the only bug.');
  });
});
