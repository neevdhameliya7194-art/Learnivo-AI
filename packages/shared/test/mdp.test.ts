import { describe, expect, it } from 'vitest';
import { mdpQ, MDP_MOVES, parseMdp, solveMdp } from '../src/mdp';

const run = (grid: string, gamma: string, step: string, noise: string) => {
  const p = parseMdp(grid, gamma, step, noise);
  if (!p.values) throw new Error(p.error);
  return solveMdp(p.values);
};
const round3 = (v: (number | null)[][]) => v.map((r) => r.map((x) => (x === null ? null : Math.round(x * 1000) / 1000)));

describe('Value iteration on a grid world', () => {
  it('the classic 4 × 3 world (noise 0.2, step −0.04, γ = 1) gives the textbook utilities and policy', () => {
    const r = run('. . . +1 / . # . −1 / S . . .', '1', '-0.04', '0.2');
    expect(r.settled).toBe(true);
    expect(round3(r.values)).toEqual([
      [0.812, 0.868, 0.918, 1],
      [0.762, null, 0.66, -1],
      [0.705, 0.655, 0.611, 0.388],
    ]);
    expect(r.policy).toEqual([
      ['right', 'right', 'right', null],
      ['up', null, 'up', null],
      ['up', 'left', 'left', 'left'],
    ]);
    expect(r.path).toEqual([[2, 0], [1, 0], [0, 0], [0, 1], [0, 2], [0, 3]]);
    expect(r.answer).toMatch(/^Values settle after \d+ sweeps\. V\(S\) = 0\.7053; best first move from S: ↑ up\. Following the arrows reaches the 1 exit in 5 moves\.$/);
  });

  it('a deterministic corridor: values fall by γ per step', () => {
    const r = run('S . 10', '0.9', '0', '0');
    expect(r.values[0]).toEqual([8.1, 9, 10]);
    expect(r.sweeps.length).toBe(4); // sweeps 0–3, the third changes nothing
    expect(r.answer).toBe('Values settle after 3 sweeps. V(S) = 8.1; best first move from S: → right. Following the arrows reaches the 10 exit in 2 moves.');
    // A big negative step reward makes the nearer, smaller exit better.
    const near = run('1 S . . 10', '1', '-5', '0');
    expect(near.policy[0]![1]).toBe('left');
    expect(near.values[0]![1]).toBe(-4);
    // Only bad exits: wander forever instead (value 0 with no step cost).
    const avoid = run('S . / . −5', '0.9', '0', '0');
    expect(avoid.values[0]![0]).toBe(0);
    expect(avoid.answer).toContain('never reaches an exit');
    // With slips, waiting against a wall can beat walking along a cliff.
    const wait = run('. . . . . / S −10 −10 −10 5', '0.9', '-0.1', '0.2');
    expect(wait.policy[1]![0]).toBe('left');
    expect(wait.answer).toBe('Values settle after 40 sweeps. V(S) = −0.7289; best first move from S: ← left. Following the arrows without slips never reaches an exit: the best plan waits safely and only moves on when a slip helps.');
    expect(run('. . . . . / S −10 −10 −10 5', '0.95', '-0.2', '0.1').answer).toBe('Values settle after 15 sweeps. V(S) = 0.1547; best first move from S: ↑ up. Following the arrows reaches the 5 exit in 6 moves.');
  });

  it('matches a breadth-first search on random deterministic grids, and the Bellman equation holds at the end', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const H = 2 + Math.floor(rnd() * 4);
      const W = 2 + Math.floor(rnd() * 4);
      const g = 0.5 + Math.floor(rnd() * 5) / 10;
      const cells = Array.from({ length: H }, () => Array.from({ length: W }, () => (rnd() < 0.2 ? '#' : rnd() < 0.15 ? String(1 + Math.floor(rnd() * 9)) : '.')));
      cells[0]![0] = 'S';
      cells[H - 1]![W - 1] = '5';
      const r = run(cells.map((row) => row.join(' ')).join(' / '), String(g), '0', '0');
      // BFS from every exit through ordinary cells: V = max over exits of γ^d · reward.
      const best = Array.from({ length: H }, () => Array.from({ length: W }, () => 0));
      for (let i = 0; i < H; i++)
        for (let j = 0; j < W; j++) {
          const c = cells[i]![j]!;
          if (c === '#' || c === '.' || c === 'S') continue;
          const R = Number(c);
          const dist = Array.from({ length: H }, () => Array.from({ length: W }, () => -1));
          dist[i]![j] = 0;
          const q: [number, number][] = [[i, j]];
          while (q.length) {
            const [a, b] = q.shift()!;
            for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
              const x = a + da;
              const y = b + db;
              if (x < 0 || y < 0 || x >= H || y >= W || dist[x]![y]! >= 0) continue;
              const cc = cells[x]![y]!;
              if (cc !== '.' && cc !== 'S') continue;
              dist[x]![y] = dist[a]![b]! + 1;
              q.push([x, y]);
              best[x]![y] = Math.max(best[x]![y]!, g ** dist[x]![y]! * R);
            }
          }
        }
      for (let i = 0; i < H; i++)
        for (let j = 0; j < W; j++) {
          const c = cells[i]![j]!;
          if (c === '.' || c === 'S') expect(r.values[i]![j]!).toBeCloseTo(best[i]![j]!, 3);
        }
    }
    // Noisy worlds: at the end every value equals its best one-step look-ahead.
    for (const [grid, gm, st, nz] of [
      ['. . . +1 / . # . −1 / S . . .', '0.9', '0', '0.2'],
      ['S . # 4 / . . . . / −2 . # 1', '0.95', '-0.1', '0.4'],
    ] as const) {
      const r = run(grid, gm, st, nz);
      r.input.grid.forEach((row, i) =>
        row.forEach((c, j) => {
          if (c.kind !== 'empty') return;
          const q = Math.max(...MDP_MOVES.map((m) => mdpQ(r.input, r.values, i, j, m)));
          expect(Math.abs(q - r.values[i]![j]!)).toBeLessThan(1e-3);
        }),
      );
    }
  });

  it('reports values that never settle when an exit is out of reach and every step costs', () => {
    const r = run('S # 1', '1', '-1', '0');
    expect(r.settled).toBe(false);
    expect(r.answer).toMatch(/^Values have not settled after 1000 sweeps/);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseMdp(' / ', '0.9', '0', '0').error).toBe('Enter the grid, rows separated by "/", such as ". . +1 / S # −1".');
    expect(parseMdp('. . . . . . . . / S 1', '0.9', '0', '0').error).toBe('Keep the grid to 7 rows and 7 columns at most.');
    expect(parseMdp('S . / 1', '0.9', '0', '0').error).toBe('Every row needs the same number of cells.');
    expect(parseMdp('S S 1', '0.9', '0', '0').error).toBe('Mark only one start cell S.');
    expect(parseMdp('S ? 1', '0.9', '0', '0').error).toBe('"?" is not a cell. Use . (empty), # (wall), S (start) or a number (an exit with that reward).');
    expect(parseMdp('. . 1', '0.9', '0', '0').error).toBe('Mark the start cell with S.');
    expect(parseMdp('S . .', '0.9', '0', '0').error).toBe('Add at least one exit: a cell holding its reward, such as +1 or −1.');
    expect(parseMdp('S 1', '0', '0', '0').error).toBe('The discount γ must be a number above 0 and at most 1, such as 0.9.');
    expect(parseMdp('S 1', '1.2', '0', '0').error).toBe('The discount γ must be a number above 0 and at most 1, such as 0.9.');
    expect(parseMdp('S 1', '0.9', 'x', '0').error).toBe('The step reward must be a number from −100 to 100, such as −0.04 or 0.');
    expect(parseMdp('S 1', '1', '0', '0').error).toBe('With γ = 1 the step reward must be negative, or the values can grow without limit.');
    expect(parseMdp('S 1', '0.9', '0', '1.5').error).toBe('The noise must be a probability from 0 to 1, such as 0.2.');
    expect(parseMdp('S x 1\n. _ −1', '0.9', '−0.5', '0.2').values!.grid[1]![2]).toEqual({ kind: 'exit', reward: -1 });
  });
});
