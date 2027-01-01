import { describe, expect, it } from 'vitest';
import { RESTABLE_EXAMPLES, parseResTable, resForbidden, resStateBits, solveResTable } from '../src/restable';

const run = (table: string, tasks = '4') => {
  const p = parseResTable(table, tasks);
  if (!p.values) throw new Error(p.error);
  return solveResTable(p.values);
};

/** Do two tasks started `gap` cycles apart ever want the same stage at the same time? */
const clash = (rows: boolean[][], gap: number) => rows.some((row) => row.some((b, t) => b && t + gap < row.length && row[t + gap]));

/** Start tasks with a latency pattern repeated, and count every stage used twice at once. */
const simulate = (rows: boolean[][], pattern: number[], tasks: number) => {
  const starts = [0];
  for (let i = 1; i < tasks; i++) starts.push(starts[i - 1]! + pattern[(i - 1) % pattern.length]!);
  const used = new Set<string>();
  let hits = 0;
  for (const s of starts)
    rows.forEach((row, st) =>
      row.forEach((b, t) => {
        if (!b) return;
        const key = `${st}:${s + t}`;
        if (used.has(key)) hits++;
        used.add(key);
      }),
    );
  return hits;
};

/** Seeded random numbers so the random checks repeat exactly. */
const rng = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('Reservation tables and collision vectors', () => {
  it('the textbook table: forbidden 2, 4, 5, 7, collision vector 1011010, MAL 3', () => {
    const r = run(RESTABLE_EXAMPLES[0].table);
    expect(r.forbidden).toEqual([2, 4, 5, 7]);
    expect(r.vector).toBe('1011010');
    expect(r.permitted).toEqual([1, 3, 6]);
    expect(r.states.map((s) => resStateBits(s, r.m))).toEqual(['1011010', '1111111', '1011011']);
    expect(r.greedy.map((g) => `${g.text}=${g.average}`)).toEqual(['(1, 8)=4.5', '(3)=3']);
    expect(r.greedyFromStart.text).toBe('(1, 8)');
    expect(r.mal).toBe(3);
    expect(r.best.text).toBe('(3)');
    expect([r.lowerBound, r.upperBound]).toEqual([3, 5]);
    expect(r.schedule.map((t) => t.start)).toEqual([0, 3, 6, 9]);
    expect(r.collisions).toBe(0);
    expect(r.answer).toBe('Forbidden latencies 2, 4, 5 and 7, so the collision vector is 1011010. The best cycle (3) gives a minimum average latency (MAL) of 3: one new task every 3 cycles on average.');
    expect(r.schedule[0]!.note).toBe('A enters at time 0. The state is the collision vector 1011010: latencies 1, 3 and 6 are allowed next, or any of 8 or more.');
    expect(r.schedule[1]!.note).toBe('B enters 3 cycles after A, at time 3. 1011010 shifted right 3 gives 0001011; OR with 1011010 gives 1011011.');
    // The state diagram edges, with 8+ standing for every latency of 8 or more.
    expect(r.edges.filter((e) => e.from === r.collision).map((e) => `${e.label}->${resStateBits(e.to, r.m)}`)).toEqual(['1->1111111', '3->1011011', '6->1011011', '8+->1011010']);
  });

  it('a pattern of two latencies can beat every constant latency', () => {
    const r = run('X.X; .X.', '5');
    expect(r.answer).toBe('Forbidden latency 2, so the collision vector is 10. The best cycle (1, 3) gives a minimum average latency (MAL) of 2: one new task every 2 cycles on average.');
    expect(r.schedule.map((t) => t.start)).toEqual([0, 1, 4, 5, 8]);
    expect(r.schedule[2]!.note).toBe('C enters 3 cycles after B, at time 4. 3 is more than 2, so every earlier task is far enough ahead and the state goes back to 10.');
    expect(r.schedule[0]!.note).toContain('latency 1 is allowed next');
    expect(r.grid[0]!.join(',')).toBe('A,B,A,B,C,D,C,D,E,,E');
  });

  it('ties keep one best cycle and the greedy cycles are all listed', () => {
    const r = run('X...X; .X.X.; ..X..');
    expect(r.forbidden).toEqual([2, 4]);
    expect(r.greedy.map((g) => g.text)).toEqual(['(1, 5)', '(3)']);
    expect(r.mal).toBe(3);
    expect(r.best.average).toBe(3);
  });

  it('no forbidden latency: a task every cycle', () => {
    const r = run('X..; .X.; ..X');
    expect(r.forbidden).toEqual([]);
    expect(r.vector).toBe('0');
    expect(r.mal).toBe(1);
    expect(r.answer).toBe('No latency is forbidden: each stage is used only once per task, so a new task can start every cycle and the MAL is 1.');
    expect(r.schedule.map((t) => t.start)).toEqual([0, 1, 2, 3]);
    expect(r.collisions).toBe(0);
  });

  it('when the best cycle avoids the initial state, the schedule walks onto it first', () => {
    const r = run('X....X.X; .X.X....; ..X...X.', '5');
    // (3) lives on 1011011, reached from 1011010 by latency 3 (or 6).
    expect(r.best.states.map((s) => resStateBits(s, r.m))).toEqual(['1011011']);
    expect(r.schedule.map((t) => t.latency)).toEqual([0, 3, 3, 3, 3]);
  });

  it('random tables agree with brute force', () => {
    const rand = rng(11);
    for (let trial = 0; trial < 150; trial++) {
      const stages = 1 + Math.floor(rand() * 4);
      const cols = 1 + Math.floor(rand() * 7);
      const rows = Array.from({ length: stages }, () => {
        const row = Array.from({ length: cols }, () => rand() < 0.35);
        if (!row.some(Boolean)) row[Math.floor(rand() * cols)] = true;
        return row;
      });
      const r = solveResTable({ rows, tasks: 6 });
      // Forbidden latencies are exactly the gaps at which two tasks clash.
      const brute = Array.from({ length: cols }, (_, g) => g).filter((g) => g > 0 && clash(rows, g));
      expect(resForbidden(rows)).toEqual(brute);
      // The best cycle really runs without collisions and has the reported mean.
      expect(simulate(rows, r.best.latencies, 40)).toBe(0);
      expect(r.best.average).toBeCloseTo(r.mal, 12);
      expect(r.collisions).toBe(0);
      expect(simulate(rows, r.schedule.slice(1).map((t) => t.latency), 6)).toBe(0);
      // No collision-free repeating pattern of up to four latencies does better.
      const lim = r.m + 1;
      let bestBrute = Infinity;
      const tryAll = (pat: number[]) => {
        if (pat.length && simulate(rows, pat, pat.length * (lim + 2) + 4) === 0) bestBrute = Math.min(bestBrute, pat.reduce((a, b) => a + b, 0) / pat.length);
        if (pat.length < 4) for (let p = 1; p <= lim; p++) tryAll([...pat, p]);
      };
      tryAll([]);
      expect(r.mal).toBeLessThanOrEqual(bestBrute + 1e-12);
      // Bounds: max marks in a row ≤ MAL ≤ every greedy cycle ≤ ones in C + 1.
      expect(r.lowerBound).toBeLessThanOrEqual(r.mal + 1e-12);
      for (const g of r.greedy) {
        expect(g.average).toBeGreaterThanOrEqual(r.mal - 1e-12);
        expect(g.average).toBeLessThanOrEqual(r.upperBound + 1e-12);
      }
    }
  }, 20_000); // about 2 s alone; slower when the whole suite runs in parallel

  it('reads 1 and 0, dashes and newlines', () => {
    expect(parseResTable('1001\n-11-', '3').values!.rows).toEqual([
      [true, false, false, true],
      [false, true, true, false],
    ]);
  });

  it('explains every mistake', () => {
    expect(parseResTable('  ', '4').error).toBe('Type the reservation table: one row per stage, X for busy and . for free, rows separated by ;.');
    expect(parseResTable('X; X; X; X; X; X; X', '4').error).toBe('Use 1 to 6 stages (rows).');
    expect(parseResTable('X.Y', '4').error).toBe('"Y" is not allowed in a row. Use X for busy and . for free.');
    expect(parseResTable('X.X; X.', '4').error).toBe('Every row needs the same number of time slots: row 1 has 3 and row 2 has 2.');
    expect(parseResTable('X..........', '4').error).toBe('Use 1 to 10 time slots per row.');
    expect(parseResTable('X.X; ...', '4').error).toBe('Stage S2 is never busy: mark at least one X in each row.');
    expect(parseResTable('X.X', '1').error).toBe('Schedule 2 to 6 tasks (a whole number).');
    expect(parseResTable('X.X', '2.5').error).toBe('Schedule 2 to 6 tasks (a whole number).');
  });
});
