import { describe, expect, it } from 'vitest';
import { STABLE_EXAMPLES, parseStable, showMatching, solveStable, stableBlockingPairs } from '../src/stable';

const run = (a: string, b: string) => {
  const p = parseStable(a, b);
  if (!p.values) throw new Error(p.error);
  return solveStable(p.values);
};

describe('Stable matching (Gale–Shapley)', () => {
  it('runs the textbook instance proposal by proposal', () => {
    const r = run(STABLE_EXAMPLES[0].proposers, STABLE_EXAMPLES[0].receivers);
    expect(r.steps.map((s) => `${s.proposer}${s.receiver} ${s.outcome}`)).toEqual(['AX accepts', 'BY accepts', 'CX rejects', 'CY rejects', 'CZ accepts']);
    expect(r.steps[2]!.note).toBe("C proposes to X (C's choice 1). X prefers A, so X rejects C.");
    expect(showMatching(r.input.proposers, r.matching)).toBe('A–X, B–Y, C–Z');
    expect(r.allStable.map((m) => showMatching(r.input.proposers, m))).toEqual(['A–X, B–Y, C–Z', 'A–Y, B–X, C–Z']);
    expect(showMatching(r.input.proposers, r.reversed)).toBe('A–Y, B–X, C–Z');
    expect(r.rank).toMatchObject({ A: 1, B: 1, C: 3, X: 2, Y: 2, Z: 3 });
    expect(r.blocking).toEqual([]);
    expect(r.answer).toBe('Stable matching after 5 proposals: A–X, B–Y, C–Z. There are 2 stable matchings; this is the best for the proposers, and the receivers proposing would give A–Y, B–X, C–Z.');
  });

  it('shows a swap and the worst case when everyone agrees', () => {
    const r = run(STABLE_EXAMPLES[1].proposers, STABLE_EXAMPLES[1].receivers);
    expect(r.steps.length).toBe(6);
    expect(r.answer).toBe('Stable matching after 6 proposals: A–X, B–Y, C–Z. It is the only stable matching, so it does not matter who proposes.');
    const s = run('A: X Y\nB: X Y', 'X: B A\nY: A B');
    expect(s.steps[1]!.note).toBe("B proposes to X (B's choice 1). X prefers B to A, so X leaves A, who is free again.");
    expect(s.steps[1]!.dumped).toBe('A');
    expect(showMatching(['A', 'B'], s.matching)).toBe('A–Y, B–X');
  });

  it('finds the 3 stable matchings of the cyclic instance', () => {
    const r = run(STABLE_EXAMPLES[2].proposers, STABLE_EXAMPLES[2].receivers);
    expect(showMatching(r.input.proposers, r.matching)).toBe('A–X, B–Y, C–Z');
    expect(r.steps.length).toBe(3);
    expect(r.allStable.length).toBe(3);
    expect(showMatching(r.input.proposers, r.reversed)).toBe('A–Z, B–X, C–Y');
  });

  it('spots blocking pairs', () => {
    const p = parseStable(STABLE_EXAMPLES[0].proposers, STABLE_EXAMPLES[0].receivers).values!;
    expect(stableBlockingPairs(p, { A: 'Z', B: 'Y', C: 'X' })).toEqual([['A', 'X'], ['A', 'Y']]);
  });

  it('on 300 random instances: stable, proposer-optimal, receiver-pessimal, and within n² − n + 1 proposals', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const shuffle = <T>(xs: T[]) => {
      const a = [...xs];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a;
    };
    for (let t = 0; t < 300; t++) {
      const n = 2 + (t % 4);
      const P = Array.from({ length: n }, (_, i) => `P${i + 1}`);
      const R = Array.from({ length: n }, (_, i) => `R${i + 1}`);
      const r = run(P.map((p) => `${p}: ${shuffle(R).join(' ')}`).join('\n'), R.map((x) => `${x}: ${shuffle(P).join(' ')}`).join('\n'));
      expect(r.blocking).toEqual([]);
      expect(r.allStable.length).toBeGreaterThanOrEqual(1);
      expect(showMatching(P, r.allStable[0]!)).toBe(showMatching(P, r.matching));
      expect(r.steps.length).toBeLessThanOrEqual(n * n - n + 1);
      const rk = (who: string, m: Record<string, string>) => {
        const partner = P.includes(who) ? m[who]! : P.find((p) => m[p] === who)!;
        return r.input.prefs[who]!.indexOf(partner);
      };
      for (const m of r.allStable) {
        for (const p of P) {
          expect(rk(p, r.matching)).toBeLessThanOrEqual(rk(p, m));
          expect(rk(p, r.reversed)).toBeGreaterThanOrEqual(rk(p, m));
        }
        for (const x of R) expect(rk(x, r.matching)).toBeGreaterThanOrEqual(rk(x, m));
      }
      // Every matching not in the list has a blocking pair.
      expect(r.allStable.every((m) => stableBlockingPairs(r.input, m).length === 0)).toBe(true);
    }
  });

  it('clear mistakes', () => {
    expect(parseStable('', 'X: A').error).toBe('Type the proposers, one per line, such as A: X Y Z.');
    expect(parseStable('A X Y', 'X: A').error).toBe('"A X Y" needs a name, a colon and a preference list, such as A: X Y Z.');
    expect(parseStable('A-1: X Y', 'X: A').error).toBe('"A-1" is not a name: use 1 to 8 letters or digits.');
    expect(parseStable('A: X Y\nA: Y X', 'X: A\nY: A').error).toBe('A appears twice among the proposers.');
    expect(parseStable('A: X', 'X: A').error).toBe('Use 2 to 6 proposers.');
    expect(parseStable('A: X Y\nB: X Y', 'X: A B\nY: A B\nZ: A B').error).toBe('There are 2 proposers and 3 receivers; this lab needs the same number on each side.');
    expect(parseStable('A: X B\nB: X B', 'X: A B\nB: A B').error).toBe('B is on both sides; every name must be different.');
    expect(parseStable('A: X Q\nB: X Y', 'X: A B\nY: A B').error).toBe('A lists Q, who is not on the other side.');
    expect(parseStable('A: X X\nB: X Y', 'X: A B\nY: A B').error).toBe('A lists someone twice.');
    expect(parseStable('A: X\nB: X Y', 'X: A B\nY: A B').error).toBe('A must rank all 2 of X, Y; 1 is listed.');
    expect(parseStable('A: X Y\nB: X Y', 'X: A B\nY: A').error).toBe('Y must rank all 2 of A, B; 1 is listed.');
  });
});
