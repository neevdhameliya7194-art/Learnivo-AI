import { describe, expect, it } from 'vitest';
import { MUTATION_EXAMPLES, MUTATION_PROGRAMS, parseMutation, solveMutation } from '../src/mutation';

const run = (...a: Parameters<typeof parseMutation>) => {
  const p = parseMutation(...a);
  if (!p.values) throw new Error(p.error);
  return solveMutation(p.values);
};

/** A tiny seeded random number generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Mutation testing', () => {
  it('scores weak tests on the pass rule and names the live mutants', () => {
    const r = run('pass', '50, 80; 20, 90');
    expect(r.answer).toBe('Mutation score 50%: 4 of 8 mutants killed, 4 live (M1, M4, M7, M8). 1 equivalent (M9) left out.');
    expect(r.expected).toEqual(['true', 'false']);
    expect(r.killsPerTest).toEqual([3, 2]);
    expect(r.rows.find((x) => x.id === 'M1')!.witness).toEqual([40, 75]);
    expect(r.rows.find((x) => x.id === 'M7')!.witness).toEqual([39, 75]);
    expect(r.steps.at(-1)).toBe('Mutation score = killed ÷ (mutants − equivalent) = 4 ÷ (9 − 1) = 50%.');
  });

  it('boundary values kill every mutant that can be killed', () => {
    const r = run('pass', '40, 75; 39, 75; 40, 74; 41, 80');
    expect(r.answer).toBe('Mutation score 100%: all 8 mutants that can be killed are killed. 1 equivalent (M9) left out.');
    expect(r.rows.find((x) => x.id === 'M2')!.killers).toEqual([1, 3]);
    expect(r.steps).toContain('M2 (ROR, m >= 40 → m <= 40) is killed by (39, 75), (41, 80): with (39, 75) it gives true instead of false.');
  });

  it('finds the equivalent mutants by trying the whole domain', () => {
    for (const p of MUTATION_PROGRAMS) {
      const r = run(p.id, '0, 0');
      expect(r.rows.filter((x) => x.status === 'equivalent').map((x) => x.change)).toEqual(p.id === 'pass' ? ['m >= 40 → m > 39'] : ['a > b → a >= b']);
    }
  });

  it('handles the larger-of-two and absolute-difference programs', () => {
    expect(run('max', '5, 3; 3, 5').answer).toBe('Mutation score 100%: all 7 mutants that can be killed are killed. 1 equivalent (M1) left out.');
    const r = run('absdiff', '7, 2; 2, 2');
    expect(r.answer).toBe('Mutation score 83.33%: 5 of 6 mutants killed, 1 live (M3). 1 equivalent (M1) left out.');
    expect(r.rows.find((x) => x.id === 'M2')!.outputs).toEqual(['−5', '0']);
    expect(r.rows.find((x) => x.id === 'M3')!.witness).toEqual([0, 1]);
  });

  it('a test equal on both inputs kills almost nothing', () => {
    const r = run('max', '4, 4');
    expect(r.killed).toBe(0);
    expect(r.score).toBe(0);
    expect(r.answer).toBe('Mutation score 0%: 0 of 7 mutants killed, 7 live (M2, M3, M4, M5, M6, M7, M8). 1 equivalent (M1) left out.');
  });

  it('accepts brackets, new lines and spaces', () => {
    expect(parseMutation('max', '(5, 3)\n(3 5)').values!.tests).toEqual([
      [5, 3],
      [3, 5],
    ]);
  });

  it('agrees with a direct comparison on random test sets', () => {
    const r = rng(42);
    for (let k = 0; k < 300; k++) {
      const p = MUTATION_PROGRAMS[Math.floor(r() * MUTATION_PROGRAMS.length)]!;
      const tests: [number, number][] = Array.from({ length: 1 + Math.floor(r() * 10) }, () => [Math.floor(r() * 101), Math.floor(r() * 101)]);
      const out = solveMutation({ program: p.id, tests });
      p.mutants.forEach((m, i) => {
        const row = out.rows[i]!;
        const differs = tests.map(([a, b]) => m.run(a, b) !== p.run(a, b));
        if (row.status === 'equivalent') expect(differs.some(Boolean)).toBe(false);
        else {
          expect(row.status).toBe(differs.some(Boolean) ? 'killed' : 'live');
          expect(m.run(...row.witness!)).not.toBe(p.run(...row.witness!));
        }
      });
      expect(out.killed + out.live + out.equivalent).toBe(p.mutants.length);
      expect(out.score).toBeCloseTo((100 * out.killed) / out.killable, 9);
      expect(out.killsPerTest.reduce((a, b) => a + b, 0)).toBe(out.rows.reduce((a, x) => a + x.killers.length, 0));
      // Adding tests never lowers the score.
      const more = solveMutation({ program: p.id, tests: [...tests, [Math.floor(r() * 101), Math.floor(r() * 101)]].slice(0, 10) as [number, number][] });
      if (tests.length < 10) expect(more.score).toBeGreaterThanOrEqual(out.score);
    }
  });

  it('every example parses', () => {
    for (const e of MUTATION_EXAMPLES) expect(parseMutation(e.program, e.tests).error).toBeUndefined();
  });

  it('explains every mistake', () => {
    expect(parseMutation('sort', '1, 2').error).toBe('Choose one of the three programs.');
    expect(parseMutation('pass', ' ; ').error).toBe('Enter at least one test as "m, att", separated by semicolons.');
    expect(parseMutation('pass', Array.from({ length: 11 }, () => '1, 2').join('; ')).error).toBe('Use at most 10 tests.');
    expect(parseMutation('max', '1, 2, 3').error).toBe('"1, 2, 3" should be two numbers: a, b.');
    expect(parseMutation('max', '1').error).toBe('"1" should be two numbers: a, b.');
    expect(parseMutation('max', '1.5, 2').error).toBe('In "1.5, 2", each input must be a whole number from 0 to 100.');
    expect(parseMutation('max', '−1, 2').error).toBe('In "−1, 2", each input must be a whole number from 0 to 100.');
    expect(parseMutation('max', '1, 101').error).toBe('In "1, 101", each input must be a whole number from 0 to 100.');
    expect(parseMutation('max', 'x, 2').error).toBe('In "x, 2", each input must be a whole number from 0 to 100.');
  });
});
