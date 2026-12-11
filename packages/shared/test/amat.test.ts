import { describe, expect, it } from 'vitest';
import { parseAmat, solveAmat, type AmatMode } from '../src/amat';

const run = (levels: string, memory: string, mode: AmatMode = 'hierarchical') => {
  const p = parseAmat(levels, memory, mode);
  if (!p.values) throw new Error(p.error);
  return solveAmat(p.values);
};

describe('Memory hierarchy access time', () => {
  it('one cache: 10 ns, 80% hits, 100 ns memory', () => {
    const h = run('10 0.8', '100');
    expect(h.amat).toBeCloseTo(30, 10);
    expect(h.formula).toBe('10 + 0.2 × 100');
    expect(h.answer).toBe('Average access time 30 ns with hierarchical access: 3.333 times faster than main memory alone. 20% of accesses go all the way to main memory.');
    const s = run('10 80%', '100', 'simultaneous');
    expect(s.amat).toBeCloseTo(28, 10);
    expect(s.formula).toBe('0.8 × 10 + 0.2 × 100');
  });

  it('two levels: textbook values in both organisations', () => {
    const h = run('2 0.9, 10 0.8', '100');
    expect(h.amat).toBeCloseTo(5, 10);
    expect(h.formula).toBe('2 + 0.1 × (10 + 0.2 × 100)');
    expect(h.rows.map((r) => [r.name, Number(r.served.toFixed(4)), r.cost])).toEqual([
      ['L1', 0.9, 2],
      ['L2', 0.08, 12],
      ['Main memory', 0.02, 112],
    ]);
    const s = run('L1: 2 0.9\nL2: 10 0.8', '100', 'simultaneous');
    expect(s.amat).toBeCloseTo(4.6, 10);
    expect(s.globalMiss).toBeCloseTo(0.02, 12);
  });

  it('agrees with the nested miss-penalty formula and a direct sum on random hierarchies', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 4);
      const lv = Array.from({ length: n }, (_, i) => ({ time: Number((1 + rnd() * 5 * (i + 1) ** 2).toFixed(2)), hit: Number(rnd().toFixed(3)) }));
      const mem = Number((50 + rnd() * 200).toFixed(1));
      const text = lv.map((l) => `${l.time} ${l.hit}`).join(', ');
      const h = run(text, String(mem));
      let nested = mem;
      for (let i = n - 1; i >= 0; i--) nested = lv[i]!.time + (1 - lv[i]!.hit) * nested;
      expect(h.amat).toBeCloseTo(nested, 9);
      const s = run(text, String(mem), 'simultaneous');
      let reach = 1;
      let direct = 0;
      for (const l of [...lv, { time: mem, hit: 1 }]) {
        direct += reach * l.hit * l.time;
        reach *= 1 - l.hit;
      }
      expect(s.amat).toBeCloseTo(direct, 9);
      // Served fractions add up to 1, and searching in parallel is never slower.
      expect(h.rows.reduce((a, r) => a + r.served, 0)).toBeCloseTo(1, 12);
      expect(s.amat).toBeLessThanOrEqual(h.amat + 1e-9);
    }
  });

  it('edge cases: every hit in L1, and a level that never hits', () => {
    expect(run('1 1', '100').amat).toBe(1);
    expect(run('1 0', '100').amat).toBe(101);
    expect(run('1 0', '100', 'simultaneous').amat).toBe(100);
  });

  it('clear mistakes', () => {
    expect(parseAmat('', '100', 'hierarchical').error).toBe('Type each cache level as its access time and hit ratio, such as 2 0.9, 10 0.8.');
    expect(parseAmat('1 0.9, 2 0.9, 3 0.9, 4 0.9, 5 0.9', '100', 'hierarchical').error).toBe('Use at most 4 cache levels.');
    expect(parseAmat('2', '100', 'hierarchical').error).toBe('Level L1: give two numbers, the access time and the hit ratio, such as 2 0.9.');
    expect(parseAmat('2 0.9, -1 0.5', '100', 'hierarchical').error).toBe('Level L2: the access time must be a positive number of nanoseconds.');
    expect(parseAmat('2 1.2', '100', 'hierarchical').error).toBe('Level L1: the hit ratio must be between 0 and 1 (or 0% to 100%).');
    expect(parseAmat('2 0.9', 'x', 'hierarchical').error).toBe('The main memory access time must be a positive number of nanoseconds.');
  });
});
