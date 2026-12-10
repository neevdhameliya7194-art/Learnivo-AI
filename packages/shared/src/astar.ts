/**
 * A* search on a grid: start S, goal G, walls #, open cells. Moves go up, down, left or right at
 * cost 1, and the heuristic is the Manhattan distance (admissible on such a grid). The same
 * search with h = 0 is uniform-cost search, so the two can be compared.
 * Ties: lowest f, then lowest h, then the cell found first. Deterministic, no AI.
 */

export const ASTAR_LIMITS = { maxRows: 12, maxCols: 16 } as const;

export type Cell = [number, number];

export interface AStarInput {
  grid: string[];
  start: Cell;
  goal: Cell;
}

export interface AStarStep {
  cell: Cell;
  g: number;
  h: number;
  f: number;
  /** Cells waiting in the open list after this expansion. */
  open: number;
}

export interface AStarRun {
  /** Cells in the order they were expanded (taken off the open list). */
  expanded: AStarStep[];
  /** Start to goal inclusive; empty when there is no path. */
  path: Cell[];
  cost: number | null;
}

export interface AStarResult {
  input: AStarInput;
  astar: AStarRun;
  ucs: AStarRun;
  answer: string;
}

export const cellName = ([r, c]: Cell) => `(${r},${c})`;
export const manhattan = (a: Cell, b: Cell) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

export function parseAStar(text: string): { values?: AStarInput; error?: string } {
  const rows = text
    .split('\n')
    .map((l) => l.replace(/\s+/g, ''))
    .filter(Boolean);
  if (!rows.length) return { error: 'Draw the grid with . for open cells, # for walls, S for the start and G for the goal.' };
  if (rows.length > ASTAR_LIMITS.maxRows) return { error: `Use at most ${ASTAR_LIMITS.maxRows} rows.` };
  const width = rows[0]!.length;
  if (width > ASTAR_LIMITS.maxCols) return { error: `Use at most ${ASTAR_LIMITS.maxCols} columns.` };
  let start: Cell | null = null;
  let goal: Cell | null = null;
  for (const [r, row] of rows.entries()) {
    if (row.length !== width) return { error: `Row ${r + 1} has ${row.length} cells but row 1 has ${width}. Every row must be the same length.` };
    for (const [c, ch] of [...row].entries()) {
      const u = ch.toUpperCase();
      if (!'.#SG'.includes(u)) return { error: `Row ${r + 1} has "${ch}". Use only . # S and G.` };
      if (u === 'S') {
        if (start) return { error: 'There is more than one S. Mark exactly one start.' };
        start = [r, c];
      }
      if (u === 'G') {
        if (goal) return { error: 'There is more than one G. Mark exactly one goal.' };
        goal = [r, c];
      }
    }
  }
  if (!start) return { error: 'Mark the start with S.' };
  if (!goal) return { error: 'Mark the goal with G.' };
  return { values: { grid: rows.map((r) => r.toUpperCase()), start, goal } };
}

function search(input: AStarInput, useH: boolean): AStarRun {
  const { grid, start, goal } = input;
  const R = grid.length;
  const C = grid[0]!.length;
  const key = (c: Cell) => c[0] * C + c[1];
  const h = (c: Cell) => (useH ? manhattan(c, goal) : 0);
  const g = new Map<number, number>([[key(start), 0]]);
  const parent = new Map<number, number>();
  const closed = new Set<number>();
  let order = 0;
  const open = new Map<number, { cell: Cell; g: number; h: number; seq: number }>([[key(start), { cell: start, g: 0, h: h(start), seq: order++ }]]);
  const expanded: AStarStep[] = [];
  while (open.size) {
    let best: { k: number; cell: Cell; g: number; h: number; seq: number } | null = null;
    for (const [k, v] of open) {
      if (!best || v.g + v.h < best.g + best.h || (v.g + v.h === best.g + best.h && (v.h < best.h || (v.h === best.h && v.seq < best.seq)))) best = { k, ...v };
    }
    open.delete(best!.k);
    closed.add(best!.k);
    const cur = best!;
    if (cur.k === key(goal)) {
      expanded.push({ cell: cur.cell, g: cur.g, h: cur.h, f: cur.g + cur.h, open: open.size });
      const path: Cell[] = [];
      let k: number | undefined = cur.k;
      while (k !== undefined) {
        path.unshift([Math.floor(k / C), k % C]);
        k = parent.get(k);
      }
      return { expanded, path, cost: cur.g };
    }
    for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]] as const) {
      const nr = cur.cell[0] + dr;
      const nc = cur.cell[1] + dc;
      if (nr < 0 || nc < 0 || nr >= R || nc >= C || grid[nr]![nc] === '#') continue;
      const nk = nr * C + nc;
      if (closed.has(nk)) continue;
      const ng = cur.g + 1;
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        parent.set(nk, cur.k);
        const prev = open.get(nk);
        open.set(nk, { cell: [nr, nc], g: ng, h: h([nr, nc]), seq: prev?.seq ?? order++ });
      }
    }
    expanded.push({ cell: cur.cell, g: cur.g, h: cur.h, f: cur.g + cur.h, open: open.size });
  }
  return { expanded, path: [], cost: null };
}

export function solveAStar(input: AStarInput): AStarResult {
  const astar = search(input, true);
  const ucs = search(input, false);
  const answer =
    astar.cost === null
      ? `No path: the walls cut the goal off. A* gave up after expanding ${astar.expanded.length} cells.`
      : `Shortest path: ${astar.cost} moves. A* expanded ${astar.expanded.length} cells; without the heuristic, ${ucs.expanded.length}.`;
  return { input, astar, ucs, answer };
}
