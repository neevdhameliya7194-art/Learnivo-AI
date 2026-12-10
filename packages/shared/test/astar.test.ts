import { describe, expect, it } from 'vitest';
import { cellName, manhattan, parseAStar, solveAStar, type Cell } from '../src/astar';

const run = (t: string) => {
  const p = parseAStar(t);
  if (!p.values) throw new Error(p.error);
  return solveAStar(p.values);
};

/** Breadth-first search distance, to check A* finds a shortest path. */
function bfs(grid: string[], s: Cell, g: Cell): number | null {
  const R = grid.length;
  const C = grid[0]!.length;
  const dist = new Map<string, number>([[`${s}`, 0]]);
  const q: Cell[] = [s];
  while (q.length) {
    const cur = q.shift()!;
    if (cur[0] === g[0] && cur[1] === g[1]) return dist.get(`${cur}`)!;
    for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
      const n: Cell = [cur[0] + dr!, cur[1] + dc!];
      if (n[0] < 0 || n[1] < 0 || n[0] >= R || n[1] >= C || grid[n[0]]![n[1]] === '#' || dist.has(`${n}`)) continue;
      dist.set(`${n}`, dist.get(`${cur}`)! + 1);
      q.push(n);
    }
  }
  return null;
}

describe('A* search on a grid', () => {
  it('goes round a wall by a shortest path, expanding fewer cells than uniform-cost search', () => {
    const r = run('S....\n.###.\n...#.\n.#...\n...#G');
    expect(r.astar.cost).toBe(8);
    expect(r.astar.path[0]).toEqual([0, 0]);
    expect(r.astar.path.at(-1)).toEqual([4, 4]);
    expect(r.astar.path).toHaveLength(9);
    for (let i = 1; i < r.astar.path.length; i++) expect(manhattan(r.astar.path[i - 1]!, r.astar.path[i]!)).toBe(1);
    expect(r.ucs.cost).toBe(8);
    expect(r.astar.expanded.length).toBeLessThanOrEqual(r.ucs.expanded.length);
    expect(r.astar.expanded[0]).toEqual({ cell: [0, 0], g: 0, h: 8, f: 8, open: 2 });
  });

  it('always matches the breadth-first distance on random grids', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const rows = Array.from({ length: 7 }, () => Array.from({ length: 9 }, (): string => (rnd() < 0.28 ? '#' : '.')));
      rows[0]![0] = 'S';
      rows[6]![8] = 'G';
      const grid = rows.map((r) => r.join(''));
      const r = run(grid.join('\n'));
      expect(r.astar.cost).toBe(bfs(grid, [0, 0], [6, 8]));
      expect(r.ucs.cost).toBe(r.astar.cost);
      // f never goes down along the expansion order when the heuristic is consistent.
      for (let i = 1; i < r.astar.expanded.length; i++) expect(r.astar.expanded[i]!.f).toBeGreaterThanOrEqual(r.astar.expanded[i - 1]!.f);
    }
  });

  it('reports when the goal is walled off', () => {
    const r = run('S.#.\n..#G\n..#.');
    expect(r.astar.cost).toBeNull();
    expect(r.astar.path).toEqual([]);
    expect(r.answer).toBe('No path: the walls cut the goal off. A* gave up after expanding 6 cells.');
  });

  it('clear mistakes', () => {
    expect(parseAStar('').error).toBe('Draw the grid with . for open cells, # for walls, S for the start and G for the goal.');
    expect(parseAStar('S..\n..').error).toBe('Row 2 has 2 cells but row 1 has 3. Every row must be the same length.');
    expect(parseAStar('S.x\n..G').error).toBe('Row 1 has "x". Use only . # S and G.');
    expect(parseAStar('S.S\n..G').error).toBe('There is more than one S. Mark exactly one start.');
    expect(parseAStar('...\n..G').error).toBe('Mark the start with S.');
    expect(cellName([2, 3])).toBe('(2,3)');
  });
});
