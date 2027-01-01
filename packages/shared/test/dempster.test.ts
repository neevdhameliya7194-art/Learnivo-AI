import { describe, expect, it } from 'vitest';
import { DEMPSTER_EXAMPLES, dsCombine, dsInterval, dsName, fmtMass, parseDempster, solveDempster, type DsMass } from '../src/dempster';

const run = (frame: string, one: string, two: string) => {
  const v = parseDempster(frame, one, two);
  if (!v.values) throw new Error(v.error);
  return solveDempster(v.values);
};
const total = (m: readonly DsMass[]) => m.reduce((s, x) => s + x.m, 0);

let seed = 5;
const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const randomSource = (n: number): DsMass[] => {
  const sets = new Set([2 ** n - 1, ...Array.from({ length: 1 + rnd(3) }, () => 1 + rnd(2 ** n - 1))]);
  const raw = [...sets].map((set) => ({ set, m: 1 + rnd(9) }));
  const sum = total(raw);
  return raw.map((x) => ({ set: x.set, m: x.m / sum }));
};

describe('Dempster–Shafer evidence', () => {
  it('two doctors by hand', () => {
    const r = run(DEMPSTER_EXAMPLES[0].frame, DEMPSTER_EXAMPLES[0].one, DEMPSTER_EXAMPLES[0].two);
    // Only {F} against {C, M} clashes: 0.6 × 0.2.
    expect(r.conflict).toBeCloseTo(0.12, 12);
    expect(r.masses.map((m) => [dsName(m.set, r.input.frame), fmtMass(m.m)])).toEqual([['{F}', '0.7727'], ['{F, C}', '0.1023'], ['{C}', '0.06818'], ['Θ', '0.03409'], ['{C, M}', '0.02273']]);
    // {F}: 0.6 × 0.5 + 0.6 × 0.3 + 0.3 × 0.5 + 0.1 × 0.5 = 0.68, divided by 0.88.
    expect(r.single[0]!.belief).toBeCloseTo(0.68 / 0.88, 12);
    expect(r.answer).toBe('F has the most support: belief 0.7727, plausibility 0.9091. Conflict K = 0.12.');
  });

  it('Zadeh’s example gives all the belief to the answer both thought unlikely', () => {
    const r = run(DEMPSTER_EXAMPLES[2].frame, DEMPSTER_EXAMPLES[2].one, DEMPSTER_EXAMPLES[2].two);
    expect(r.conflict).toBeCloseTo(0.9999, 12);
    expect(r.single[2]).toMatchObject({ name: 'T', belief: 1, plausibility: 1 });
  });

  it('order does not matter, masses add to 1, and Pl(S) = 1 − Bel(not S)', () => {
    for (let i = 0; i < 200; i++) {
      const n = 2 + rnd(3);
      const [p, q, s] = [randomSource(n), randomSource(n), randomSource(n)];
      const [pq, qp] = [dsCombine(p, q), dsCombine(q, p)];
      expect(total(pq.masses)).toBeCloseTo(1, 10);
      const at = (m: readonly DsMass[], set: number) => m.find((x) => x.set === set)?.m ?? 0;
      const left = dsCombine(pq.masses, s).masses;
      const right = dsCombine(p, dsCombine(q, s).masses).masses;
      const theta = 2 ** n - 1;
      for (let set = 1; set <= theta; set++) {
        expect(at(pq.masses, set)).toBeCloseTo(at(qp.masses, set), 10);
        expect(at(left, set)).toBeCloseTo(at(right, set), 10);
        const [bel, pl] = dsInterval(set, pq.masses);
        expect(bel).toBeLessThanOrEqual(pl + 1e-12);
        expect(pl).toBeCloseTo(1 - (set === theta ? 0 : dsInterval(theta & ~set, pq.masses)[0]), 10);
      }
    }
  });

  it('with single answers only it is Bayes’ rule with equal priors', () => {
    const r = run('A B C', 'A 0.5\nB 0.3\nC 0.2', 'A 0.1\nB 0.6\nC 0.3');
    const sum = 0.05 + 0.18 + 0.06;
    expect(r.single.map((s) => s.belief)).toEqual([0.05 / sum, 0.18 / sum, 0.06 / sum].map((v) => expect.closeTo(v, 10)));
  });

  it('uncommitted mass goes to the whole frame; an empty source changes nothing', () => {
    expect(parseDempster('A B', 'A 0.4\nAB 0.1', 'B 0.2').values!.one).toEqual([{ set: 1, m: 0.4 }, { set: 3, m: expect.closeTo(0.6, 12) }]);
    const r = run('A B', 'A 0.4', '');
    expect(r.masses).toEqual([{ set: 3, m: 0.6 }, { set: 1, m: 0.4 }]);
    expect(run('A B', '', '').answer).toBe('No single answer has any belief yet. Conflict K = 0.');
    expect(run('A B', 'A 0.5\nB 0.5', '').answer).toBe('A and B tie with belief 0.5. Conflict K = 0.');
  });

  it('clear mistakes', () => {
    expect(parseDempster('A', '', '').error).toBe('Give 2 to 4 possible answers, one letter each.');
    expect(parseDempster('A FLU', '', '').error).toBe('“FLU” should be a single letter.');
    expect(parseDempster('A A', '', '').error).toBe('Each letter can stand for only one answer.');
    expect(parseDempster('A B', 'A', '').error).toBe('Source 1: “A” should be letters and a mass, such as AB 0.3.');
    expect(parseDempster('A B', 'A 0.4', 'C 0.1').error).toBe('Source 2: C is not one of the possible answers.');
    expect(parseDempster('A B', 'A 1.4', '').error).toBe('Source 1: every mass is above 0 and at most 1.');
    expect(parseDempster('A B', 'A 0.4\nA 0.1', '').error).toBe('Source 1: {A} is listed twice.');
    expect(parseDempster('A B', 'A 0.7\nB 0.5', '').error).toBe('Source 1: the masses add up to 1.2, more than 1.');
    expect(parseDempster('A B C', 'A .1\nB .1\nC .1\nAB .1\nBC .1\nAC .1', '').error).toBe('Source 1: use at most 5 sets.');
    expect(parseDempster('A B', 'A 1', 'B 1').error).toBe('The sources contradict each other completely (K = 1), so the rule cannot combine them.');
  });
});
