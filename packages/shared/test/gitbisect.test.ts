import { describe, expect, it } from 'vitest';
import { bisectPick, parseBisect, solveBisect } from '../src/gitbisect';

const run = (...a: Parameters<typeof parseBisect>) => {
  const p = parseBisect(...a);
  if (!p.values) throw new Error(p.error);
  return solveBisect(p.values);
};
const name = (r: ReturnType<typeof run>, i: number) => r.input.names[i];

describe('git bisect', () => {
  it('halves a straight history: 8 suspects need 3 tests', () => {
    const r = run('c0 c1 c2 c3 c4 c5 c6 c7 c8', 'c0', 'c8', 'c6');
    expect(r.steps.map((s) => [name(r, s.test), s.isBad])).toEqual([['c4', false], ['c6', true], ['c5', false]]);
    expect(r.answer).toBe('c6 is the first bad commit, found among 8 suspects with 3 tests. The most this history can need is 3 tests.');
    expect(r.steps[0]!.note).toBe('8 suspects. Test c4: it is good, so it and the 3 suspects inside it are cleared. 4 suspects are left.');
    expect(r.steps[2]!.note).toBe('2 suspects. Test c5: it is good, so it is cleared. Only c6 is left, so it is the first bad commit.');
  });

  it('needs ⌈log₂ n⌉ tests at worst on a straight history of n suspects', () => {
    for (let n = 1; n <= 19; n++) {
      const names = Array.from({ length: n + 1 }, (_, i) => `v${i}`);
      expect(run(names.join(' '), 'v0', `v${n}`, `v${n}`).worst).toBe(Math.ceil(Math.log2(n)));
    }
  });

  it('counts through merges', () => {
    const r = run('A B C D G H\nB E F G', 'A', 'H', 'F');
    expect(r.suspects).toBe(7);
    // Weights: B 1, C 2, D 3, E 2, F 3, G 6, H 7.
    expect(Object.fromEntries(r.steps[0]!.suspects.map((s, k) => [name(r, s), r.steps[0]!.weights[k]]))).toEqual({ B: 1, C: 2, D: 3, E: 2, F: 3, G: 6, H: 7 });
    expect(r.answer).toContain('F is the first bad commit');
  });

  it('finds every culprit in random graphs, with weights checked by plain closure', () => {
    let seed = 11;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 200; t++) {
      const n = 4 + rnd(12);
      const parents: number[][] = Array.from({ length: n }, (_, i) => (i === 0 ? [] : [...new Set([i - 1 - rnd(Math.min(i, 3)), rnd(i)])]));
      const has = (a: number, b: number): boolean => a === b || parents[a]!.some((p) => has(p, b));
      const names = parents.map((_, i) => `k${i}`);
      const suspects = names.map((_, i) => i).filter((i) => i > 0 && has(n - 1, i));
      const p = bisectPick(parents, suspects);
      expect(p.weights).toEqual(suspects.map((s) => suspects.filter((x) => has(s, x)).length));
      for (const culprit of suspects) {
        const r = solveBisect({ names, parents, good: 0, bad: n - 1, culprit });
        const last = r.steps.at(-1);
        expect(last ? last.after : suspects).toEqual([culprit]);
        for (const s of r.steps) {
          expect(s.isBad).toBe(has(s.test, culprit));
          expect(s.after.length).toBeLessThan(s.suspects.length);
        }
        expect(r.steps.length).toBeLessThanOrEqual(r.worst);
        expect(r.worst).toBeGreaterThanOrEqual(Math.ceil(Math.log2(suspects.length)));
      }
    }
  });

  it('one suspect, and clear mistakes', () => {
    expect(run('A B', 'A', 'B', 'B').answer).toBe('B is the only suspect, so it is the first bad commit without any test.');
    const e = (...a: Parameters<typeof parseBisect>) => parseBisect(...a).error;
    expect(e('', 'A', 'B', 'B')).toBe('Type the history as paths from old to new, such as A B C D.');
    expect(e('A B\nA C\nA D\nA E\nA F\nA G\nA H', 'A', 'B', 'B')).toBe('Use at most 6 paths.');
    expect(e('A B!', 'A', 'B', 'B')).toBe('"B!" is not a commit name. Use 1 to 4 letters or digits.');
    expect(e('A A', 'A', 'A', 'A')).toBe('A cannot follow itself.');
    expect(e(Array.from({ length: 21 }, (_, i) => `c${i}`).join(' '), 'c0', 'c1', 'c1')).toBe('Use at most 20 commits.');
    expect(e('A B C A', 'A', 'C', 'C')).toBe('The paths go round in a circle. A commit can only follow older ones.');
    expect(e('A B C', 'Z', 'C', 'C')).toBe('The good commit must be one from the history.');
    expect(e('A B C', 'A', 'Z', 'C')).toBe('The bad commit must be one from the history.');
    expect(e('A B C', 'A', 'C', 'Z')).toBe('The first bad commit must be one from the history.');
    expect(e('A B C', 'C', 'A', 'B')).toBe('The good commit must be older than the bad one: A does not contain C.');
    expect(e('A B C D', 'B', 'D', 'A')).toBe('The first bad commit must be in D but not in B.');
  });
});
