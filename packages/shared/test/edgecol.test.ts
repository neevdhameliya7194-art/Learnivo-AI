import { describe, expect, it } from 'vitest';
import { EDGECOL_EXAMPLES, parseEdgeCol, solveEdgeCol } from '../src/edgecol';

const run = (meetings: string) => {
  const p = parseEdgeCol({ meetings });
  if (!p.values) throw new Error(p.error);
  return solveEdgeCol(p.values);
};
const err = (meetings: string) => parseEdgeCol({ meetings }).error;
let seed = 77;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const all = (n: number) => Array.from({ length: n }, (_, a) => Array.from({ length: n - a - 1 }, (_, k) => `${a}-${a + k + 1}`)).flat();
const valid = (r: ReturnType<typeof run>) => {
  const m = r.input.meetings;
  for (let i = 0; i < m.length; i++) {
    expect(r.round[i]).toBeGreaterThanOrEqual(0);
    expect(r.round[i]).toBeLessThan(r.rounds);
    for (let j = 0; j < i; j++) if (r.round[i] === r.round[j]) expect(m[i]!.some((v) => m[j]!.includes(v))).toBe(false);
  }
};

describe('Edge colouring', () => {
  it('a league of n teams needs n − 1 rounds for even n and n for odd n', () => {
    for (let n = 2; n <= 7; n++) {
      const r = run(all(n).join(' '));
      expect(r.rounds).toBe(n === 2 ? 1 : n % 2 ? n : n - 1);
      valid(r);
    }
  });

  it('odd rings need 3 rounds, even rings 2', () => {
    for (let n = 3; n <= 10; n++) expect(run(Array.from({ length: n }, (_, i) => `${i}-${(i + 1) % n}`).join(' ')).rounds).toBe(n % 2 ? 3 : 2);
  });

  it('the Petersen graph needs 4 rounds although counting allows 3', () => {
    const r = run(EDGECOL_EXAMPLES[2]!.fields.meetings);
    expect([r.degree, r.rounds, r.why]).toEqual([3, 4, 'search']);
    valid(r);
  });

  it('two groups always need exactly the largest count (König)', () => {
    for (let t = 0; t < 300; t++) {
      const edges = Array.from({ length: 5 }, (_, a) => Array.from({ length: 5 }, (_, b) => `T${a}-C${b}`)).flat().filter(() => rnd(10) < 6).slice(0, 21);
      if (!edges.length) continue;
      const r = run(edges.join(' '));
      expect([r.rounds, r.why]).toEqual([r.degree, 'bipartite']);
      valid(r);
    }
  });

  it('agrees with covering the meetings by the fewest matchings', () => {
    for (let t = 0; t < 150; t++) {
      const edges = all(4 + rnd(3)).filter(() => rnd(10) < 7).slice(0, 10);
      if (!edges.length) continue;
      const r = run(edges.join(' '));
      valid(r);
      const m = r.input.meetings;
      const size = 1 << m.length;
      const match = Array.from({ length: size }, (_, s) => {
        const seen = m.filter((_, i) => s & (1 << i)).flat();
        return new Set(seen).size === seen.length;
      });
      const best = Array<number>(size).fill(99);
      best[0] = 0;
      for (let s = 1; s < size; s++) for (let q = s; q; q = (q - 1) & s) if (match[q]) best[s] = Math.min(best[s]!, best[s ^ q]! + 1);
      expect(r.rounds).toBe(best[size - 1]);
      expect(r.greedy).toBeGreaterThanOrEqual(r.rounds);
      expect(r.greedy).toBeLessThanOrEqual(Math.max(1, 2 * r.degree - 1));
    }
  });

  it('larger random graphs stay within one round of the largest count (Vizing)', () => {
    for (let t = 0; t < 150; t++) {
      const edges = all(10).map((e) => [rnd(1e6), e] as const).sort((a, b) => a[0] - b[0]).slice(0, 21).map((e) => e[1]);
      const r = run(edges.join(' '));
      valid(r);
      expect(r.rounds - r.degree === 0 || r.rounds - r.degree === 1).toBe(true);
    }
  });

  it('clear mistakes', () => {
    expect(err(' ')).toBe('Type at least one meeting, such as A-B.');
    expect(err('A-B AB')).toBe('"AB" is not a meeting. Write two short names with a hyphen, such as A-B.');
    expect(err('A-A')).toBe('A cannot meet A. A meeting needs two different people.');
    expect(err('A-B, b - a')).toBe('B-A is typed twice. Each pair can meet once.');
    expect(err(all(8).join(' '))).toBe('Use at most 21 meetings. You typed 28.');
    expect(err('A-B C-D E-F G-H I-J K-L')).toBe('Use at most 10 people. You typed 12.');
  });
});
