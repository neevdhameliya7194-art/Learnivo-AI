import { describe, expect, it } from 'vitest';
import { hcLoss, parseHc, showHc, solveHc } from '../src/hardycross';

const run = (t: string, n = 2) => {
  const p = parseHc(t, n);
  if (!p.values) throw new Error(p.error);
  return solveHc(p.values);
};

describe('Hardy Cross method', () => {
  it('first round of one loop by hand', () => {
    const r = run('AB 2 60, BC 1 60, CD 3 -40, DA 1 -40');
    // Σh = 7200 + 3600 − 4800 − 1600 = 4400; Σ2KQ = 240 + 120 + 240 + 80 = 680.
    expect(r.loops.map((l) => l.nodes.join(''))).toEqual(['ABCD']);
    expect(r.rounds[0]!.loops[0]).toMatchObject({ sumH: 4400, sumD: 680 });
    expect(r.rounds[1]!.q[0]).toBeCloseTo(60 - 4400 / 680, 9);
    // Exact: 3·x² = 4·(100 − x)², so x = 200 / (2 + √3).
    expect(r.final[0]!).toBeCloseTo(200 / (2 + Math.sqrt(3)), 2);
    expect(r.supply).toEqual([100, 0, -100, 0]);
  });

  it('a pipe shared by two loops gets both corrections', () => {
    const r = run('AB 1 50, BE 2 20, EF 1 -30, FA 2 -50, BC 1 30, CD 2 30, DE 1 10');
    expect(r.loops.map((l) => l.nodes.join(''))).toEqual(['ABEF', 'BCDE']);
    const [a, b] = r.rounds[0]!.loops;
    expect(r.rounds[1]!.q[1]).toBeCloseTo(20 + a!.dq - b!.dq, 9);
  });

  it('random networks: heads balance, supplies stay, and an independent solver agrees', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let settled = 0;
    for (let t = 0; t < 300; t++) {
      const size = 3 + Math.floor(rnd() * 6);
      const name = (i: number) => 'ABCDEFGHI'[i]!;
      const list: string[] = [];
      const has = new Set<string>();
      const add = (a: number, b: number) => {
        const key = [a, b].sort().join('-');
        if (a === b || has.has(key) || list.length >= 12) return;
        has.add(key);
        list.push(`${name(a)}${name(b)} ${(0.5 + rnd() * 9).toFixed(2)} ${(rnd() * 100 - 40).toFixed(1)}`);
      };
      for (let i = 0; i < size; i++) add(i, (i + 1) % size);
      for (let i = 0; i < Math.floor(rnd() * 4); i++) add(Math.floor(rnd() * size), Math.floor(rnd() * size));
      const n = rnd() < 0.5 ? 2 : 1.85;
      const r = run(list.join(', '), n);
      expect(r.loops.length).toBe(list.length - size + 1);
      if (!r.settled) continue;
      settled++;
      const pipes = r.input.pipes;
      r.nodes.forEach((x, i) => expect(pipes.reduce((s, p, j) => s + (p.from === x ? r.final[j]! : p.to === x ? -r.final[j]! : 0), 0)).toBeCloseTo(r.supply[i]!, 6));
      // Independent: close one loop at a time by bisection until nothing moves.
      const q = pipes.map((p) => p.q);
      for (let k = 0; k < 400; k++)
        for (const l of r.loops) {
          let [lo, hi] = [-1000, 1000];
          for (let b = 0; b < 45; b++) {
            const m = (lo + hi) / 2;
            if (l.pipes.reduce((s, e) => s + e.sign * hcLoss(pipes[e.i]!.k, q[e.i]! + e.sign * m, n), 0) > 0) hi = m;
            else lo = m;
          }
          l.pipes.forEach((e) => (q[e.i]! += e.sign * lo));
          if (k > 3 && Math.abs(lo) < 1e-7 && r.loops.length === 1) k = 400;
        }
      r.final.forEach((v, i) => expect(Math.abs(v - q[i]!)).toBeLessThan(0.3));
    }
    expect(settled).toBeGreaterThan(285);
  }, 60_000);

  it('names the largest flow and shows a real minus', () => {
    expect(run('AB 1 50, AC 1 50, BC 1 0').answer).toBe('The assumed flows are already right. The largest is 50, from A to B.');
    expect(showHc(-2.5)).toBe('−2.5');
  });

  it('clear mistakes', () => {
    const e = (t: string) => parseHc(t, 2).error;
    expect(e('AB 1 1')).toBe('Type at least three pipes, such as AB 2 60 (from A to B, K = 2, assumed flow 60).');
    expect(e('AB 1 1, BC 1 1, C 1 1')).toBe('"C 1 1" is not a pipe. Type two letters, K and the assumed flow, such as AB 2 60.');
    expect(e('AB 1 1, BB 1 1, CA 1 1')).toBe('The pipe BB starts and ends at the same node.');
    expect(e('AB 1 1, BA 1 1, CA 1 1')).toBe('There are two pipes between B and A. Combine them into one first.');
    expect(e('AB 0 1, BC 1 1, CA 1 1')).toBe('K of the pipe AB must be 0.0001 to 1000000.');
    expect(e('AB 1 200000, BC 1 1, CA 1 1')).toBe('The flow in the pipe AB must be at most 100000.');
    expect(e('AB 1 1, BC 1 1, CA 1 1, DE 1 1')).toBe('No pipe joins D to A. The network must hang together.');
    expect(e('AB 1 1, BC 1 1, CD 1 1')).toBe('There is no loop, so the assumed flows are the only possible ones.');
    expect(e('AB 1 0, BC 1 0, CA 1 0')).toBe('At least one assumed flow must not be 0.');
    expect(e(Array(13).fill('AB 1 1').join(','))).toBe('Use at most 12 pipes.');
    expect(e('AB 1 1, BC 1 1, CD 1 1, DE 1 1, EF 1 1, FG 1 1, GH 1 1, HI 1 1, IJ 1 1, JA 1 1')).toBe('Use at most 9 nodes.');
  });
});
