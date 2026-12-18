import { describe, expect, it } from 'vitest';
import { parsePhilosophers, philOrder, solvePhilosophers, type PhilStrategy } from '../src/philosophers';

const run = (...a: Parameters<typeof parsePhilosophers>) => {
  const p = parsePhilosophers(...a);
  if (!p.values) throw new Error(p.error);
  return solvePhilosophers(p.values);
};

describe('Dining philosophers', () => {
  it('everyone takes the left fork at once: the classic deadlock', () => {
    const r = run('5', 'naive', 'P1 P2 P3 P4 P5 P1');
    expect(r.deadlockStep).toBe(5);
    expect(r.cycle).toEqual([1, 2, 3, 4, 5, 1]);
    expect(r.rows[4]!.holder).toEqual([1, 2, 3, 4, 5]);
    expect(r.rows[4]!.note).toBe('P5 picks up F5, its left fork. Deadlock: no philosopher can do anything now.');
    expect(r.rows[5]!.note).toBe('P1 wants F2, but P2 holds it, so P1 waits, still holding F1.');
    expect(r.answer).toBe('Deadlock after step 5: P1, P2, P3, P4, P5 each hold one fork and wait for the next one\'s, a cycle P1 → P2 → P3 → P4 → P5 → P1. 0 meals eaten before it.');
  });

  it('resource ordering breaks the cycle: the last philosopher reaches for F1 first', () => {
    expect(philOrder(5, 'ordered', 5)).toEqual([1, 5]);
    const r = run('5', 'ordered', 'P1 P2 P3 P4 P5 P4 P4');
    expect(r.deadlockStep).toBeNull();
    expect(r.rows[4]!.note).toBe('P5 wants F1, but P1 holds it, so P5 waits.');
    expect(r.rows[5]!.note).toBe('P4 picks up F5, its second fork, and eats.');
    expect(r.rows[6]!.note).toBe('P4 finishes eating and puts down F4 and F5 (meal 1).');
    expect(r.answer).toBe('No deadlock in these 7 steps; 1 meal eaten (P1 0, P2 0, P3 0, P4 1, P5 0).');
  });

  it('odd–even and the waiter also avoid it', () => {
    expect(philOrder(4, 'oddeven', 2)).toEqual([3, 2]);
    const w = run('5', 'waiter', 'P1 P2 P3 P4 P5');
    expect(w.rows[4]!.note).toBe('P5 asks for a seat, but 4 philosophers already hold forks, so the waiter says wait.');
    expect(w.deadlockStep).toBeNull();
  });

  it('two philosophers can deadlock too', () => {
    const r = run('2', 'naive', '1 2');
    expect(r.cycle).toEqual([1, 2, 1]);
  });

  it('random schedules: only the naive strategy ever deadlocks, and forks are never shared', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let naiveDeadlocks = 0;
    for (const strategy of ['naive', 'ordered', 'oddeven', 'waiter'] as PhilStrategy[]) {
      for (let t = 0; t < 300; t++) {
        const n = 2 + Math.floor(rnd() * 5);
        const steps = Array.from({ length: 40 }, () => 1 + Math.floor(rnd() * n));
        const r = solvePhilosophers({ n, strategy, steps });
        if (strategy === 'naive') naiveDeadlocks += r.deadlockStep ? 1 : 0;
        else expect(r.deadlockStep).toBeNull();
        for (const row of r.rows) {
          // A fork's holder is one of the two philosophers beside it.
          row.holder.forEach((h, f) => {
            if (h) expect([f + 1, f === 0 ? n : f]).toContain(h);
          });
          if (strategy === 'waiter') expect(new Set(row.holder.filter(Boolean)).size).toBeLessThanOrEqual(n - 1);
        }
        // Once deadlocked, nothing changes.
        if (r.deadlockStep) for (const row of r.rows.slice(r.deadlockStep)) expect(row.holder).toEqual(r.rows[r.deadlockStep - 1]!.holder);
      }
    }
    expect(naiveDeadlocks).toBeGreaterThan(0);
  });

  it('clear mistakes', () => {
    expect(parsePhilosophers('1', 'naive', 'P1').error).toBe('Seat 2 to 8 philosophers (a whole number).');
    expect(parsePhilosophers('5', 'naive', ' ').error).toBe('Type the order the philosophers act in, such as P1 P2 P3.');
    expect(parsePhilosophers('5', 'naive', 'P1 P6').error).toBe('"P6" is not one of the philosophers P1 to P5.');
    expect(parsePhilosophers('5', 'naive', Array(61).fill('P1').join(' ')).error).toBe('Use at most 60 steps.');
  });
});
