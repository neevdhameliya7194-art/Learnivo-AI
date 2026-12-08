/**
 * The transportation problem: an initial basic feasible solution by the north-west corner rule,
 * the least-cost method or Vogel's approximation method (VAM), each step explained, with the total
 * cost and the true minimum cost for comparison. An unbalanced problem gets a dummy row or column.
 * Deterministic, no AI.
 */

export const TRANSPORT_LIMITS = { maxSources: 5, maxDestinations: 6, maxCost: 999, maxAmount: 9999 } as const;

export type TransportMethod = 'nwcr' | 'leastcost' | 'vam';
export const TRANSPORT_METHODS: { id: TransportMethod; label: string }[] = [
  { id: 'nwcr', label: 'North-west corner' },
  { id: 'leastcost', label: 'Least cost' },
  { id: 'vam', label: 'Vogel (VAM)' },
];

export interface TransportProblem {
  costs: number[][];
  supply: number[];
  demand: number[];
}
export interface TransportResult {
  method: TransportMethod;
  /** The balanced problem that was solved, with a dummy row or column if one was needed. */
  costs: number[][];
  supply: number[];
  demand: number[];
  rowNames: string[];
  colNames: string[];
  /** What was added to balance the problem, if anything. */
  balanceLine: string;
  /** Amount sent from each source to each destination; null where nothing is allocated. */
  allocation: (number | null)[][];
  steps: string[];
  total: number;
  costLine: string;
  /** Number of allocated cells against m + n − 1. */
  cells: number;
  degenerate: boolean;
  degenerateLine: string;
  /** The least possible total cost, found exactly. */
  optimum: number;
  optimumLine: string;
}

function parseRow(text: string, what: string, max: number, allowZero: boolean): { values?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const values: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { error: `"${p}" in the ${what} is not a whole number.` };
    const v = Number(p);
    if (v > max) return { error: `Use ${what} values of at most ${max}.` };
    if (!allowZero && v === 0) return { error: `Every value in the ${what} must be more than zero.` };
    values.push(v);
  }
  return { values };
}

export function parseTransport(costText: string, supplyText: string, demandText: string): { problem?: TransportProblem; error?: string } {
  const rows = costText
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!rows.length) return { error: 'Type the cost table, one source per line, like 19 30 50 10.' };
  if (rows.length > TRANSPORT_LIMITS.maxSources) return { error: `Use at most ${TRANSPORT_LIMITS.maxSources} sources (rows).` };
  const costs: number[][] = [];
  for (const row of rows) {
    const r = parseRow(row, 'cost table', TRANSPORT_LIMITS.maxCost, true);
    if (!r.values) return { error: r.error };
    costs.push(r.values);
  }
  const n = costs[0]!.length;
  if (n === 0) return { error: 'Type the cost table, one source per line, like 19 30 50 10.' };
  if (n > TRANSPORT_LIMITS.maxDestinations) return { error: `Use at most ${TRANSPORT_LIMITS.maxDestinations} destinations (columns).` };
  if (costs.some((r) => r.length !== n)) return { error: 'Every row of the cost table must have the same number of costs.' };
  const s = parseRow(supplyText, 'supply', TRANSPORT_LIMITS.maxAmount, false);
  if (!s.values) return { error: s.error };
  if (s.values.length !== costs.length) return { error: `The cost table has ${costs.length} row${costs.length === 1 ? '' : 's'}, so give ${costs.length} supply value${costs.length === 1 ? '' : 's'} (you gave ${s.values.length}).` };
  const d = parseRow(demandText, 'demand', TRANSPORT_LIMITS.maxAmount, false);
  if (!d.values) return { error: d.error };
  if (d.values.length !== n) return { error: `The cost table has ${n} column${n === 1 ? '' : 's'}, so give ${n} demand value${n === 1 ? '' : 's'} (you gave ${d.values.length}).` };
  return { problem: { costs, supply: s.values, demand: d.values } };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Least total cost, by successive cheapest augmenting paths (exact for whole-number amounts). */
export function transportOptimum(costs: number[][], supply: number[], demand: number[]): number {
  const m = supply.length;
  const n = demand.length;
  const flow = costs.map((r) => r.map(() => 0));
  const s = [...supply];
  const d = [...demand];
  let total = 0;
  for (;;) {
    // Bellman–Ford over rows and columns: forward edges row → column cost c, backward edges column → row cost −c where flow > 0.
    const distRow = s.map((left) => (left > 0 ? 0 : Infinity));
    const distCol = d.map(() => Infinity);
    const fromRow: number[] = d.map(() => -1);
    const fromCol: number[] = s.map(() => -1);
    for (let pass = 0; pass < m + n; pass++) {
      let changed = false;
      for (let i = 0; i < m; i++) {
        if (distRow[i] === Infinity) continue;
        for (let j = 0; j < n; j++) {
          if (distRow[i]! + costs[i]![j]! < distCol[j]! - 1e-9) {
            distCol[j] = distRow[i]! + costs[i]![j]!;
            fromRow[j] = i;
            changed = true;
          }
        }
      }
      for (let j = 0; j < n; j++) {
        if (distCol[j] === Infinity) continue;
        for (let i = 0; i < m; i++) {
          if (flow[i]![j]! > 0 && distCol[j]! - costs[i]![j]! < distRow[i]! - 1e-9) {
            distRow[i] = distCol[j]! - costs[i]![j]!;
            fromCol[i] = j;
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
    let end = -1;
    for (let j = 0; j < n; j++) if (d[j]! > 0 && distCol[j]! < Infinity && (end < 0 || distCol[j]! < distCol[end]!)) end = j;
    if (end < 0) break;
    // Walk back to a row with supply left, finding the bottleneck.
    const path: { i: number; j: number; forward: boolean }[] = [];
    let j = end;
    let amount = d[end]!;
    let start = -1;
    for (;;) {
      const i = fromRow[j]!;
      path.push({ i, j, forward: true });
      if (fromCol[i] === -1) {
        start = i;
        break;
      }
      const back = fromCol[i]!;
      path.push({ i, j: back, forward: false });
      amount = Math.min(amount, flow[i]![back]!);
      j = back;
    }
    amount = Math.min(amount, s[start]!);
    for (const e of path) flow[e.i]![e.j]! += e.forward ? amount : -amount;
    s[start]! -= amount;
    d[end]! -= amount;
    total += amount * distCol[end]!;
  }
  return total;
}

export function solveTransport(problem: TransportProblem, method: TransportMethod): TransportResult {
  const costs = problem.costs.map((r) => [...r]);
  const supply = [...problem.supply];
  const demand = [...problem.demand];
  const rowNames = supply.map((_, i) => `S${i + 1}`);
  const colNames = demand.map((_, j) => `D${j + 1}`);
  const ts = sum(supply);
  const td = sum(demand);
  let balanceLine = `Balanced: total supply = total demand = ${ts}.`;
  if (ts > td) {
    costs.forEach((r) => r.push(0));
    demand.push(ts - td);
    colNames.push('Dummy');
    balanceLine = `Unbalanced: supply ${ts} is more than demand ${td}, so a dummy destination takes the extra ${ts - td} at zero cost.`;
  } else if (td > ts) {
    costs.push(demand.map(() => 0));
    supply.push(td - ts);
    rowNames.push('Dummy');
    balanceLine = `Unbalanced: demand ${td} is more than supply ${ts}, so a dummy source supplies the missing ${td - ts} at zero cost.`;
  }
  const m = supply.length;
  const n = demand.length;
  const s = [...supply];
  const d = [...demand];
  const rowOpen = s.map(() => true);
  const colOpen = d.map(() => true);
  const allocation: (number | null)[][] = costs.map((r) => r.map(() => null));
  const steps: string[] = [];
  const terms: string[] = [];
  let total = 0;
  const allocate = (i: number, j: number, why: string) => {
    const amount = Math.min(s[i]!, d[j]!);
    allocation[i]![j] = amount;
    s[i]! -= amount;
    d[j]! -= amount;
    total += amount * costs[i]![j]!;
    terms.push(`${costs[i]![j]} × ${amount}`);
    const closed: string[] = [];
    if (s[i] === 0) {
      rowOpen[i] = false;
      closed.push(`${rowNames[i]} is used up`);
    }
    if (d[j] === 0) {
      colOpen[j] = false;
      closed.push(`${colNames[j]} is satisfied`);
    }
    steps.push(`${steps.length + 1}. ${why} Send ${amount} from ${rowNames[i]} to ${colNames[j]} at cost ${costs[i]![j]}: ${closed.join(' and ')}.`);
  };
  const openRows = () => rowOpen.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
  const openCols = () => colOpen.map((o, j) => (o ? j : -1)).filter((j) => j >= 0);
  /** The cheapest open cell among the given rows and columns; ties go to the larger amount, then the earlier cell. */
  const cheapest = (rows: number[], cols: number[]) => {
    let best: { i: number; j: number } | null = null;
    for (const i of rows) {
      for (const j of cols) {
        if (!best) {
          best = { i, j };
          continue;
        }
        const c = costs[i]![j]!;
        const bc = costs[best.i]![best.j]!;
        if (c < bc || (c === bc && Math.min(s[i]!, d[j]!) > Math.min(s[best.i]!, d[best.j]!))) best = { i, j };
      }
    }
    return best!;
  };

  if (method === 'nwcr') {
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      allocate(i, j, `The north-west (top-left) open cell is ${rowNames[i]}–${colNames[j]}.`);
      const rowDone = !rowOpen[i];
      const colDone = !colOpen[j];
      if (rowDone) i++;
      if (colDone) j++;
    }
  } else if (method === 'leastcost') {
    while (openRows().length && openCols().length) {
      const { i, j } = cheapest(openRows(), openCols());
      allocate(i, j, `The cheapest open cell is ${rowNames[i]}–${colNames[j]} (cost ${costs[i]![j]}).`);
    }
  } else {
    while (openRows().length && openCols().length) {
      const rows = openRows();
      const cols = openCols();
      const penalty = (values: number[]) => {
        const sorted = [...values].sort((a, b) => a - b);
        return sorted.length === 1 ? sorted[0]! : sorted[1]! - sorted[0]!;
      };
      type Line = { kind: 'row' | 'col'; index: number; penalty: number; cell: { i: number; j: number } };
      const lines: Line[] = [
        ...rows.map((i): Line => ({ kind: 'row', index: i, penalty: penalty(cols.map((j) => costs[i]![j]!)), cell: cheapest([i], cols) })),
        ...cols.map((j): Line => ({ kind: 'col', index: j, penalty: penalty(rows.map((i) => costs[i]![j]!)), cell: cheapest(rows, [j]) })),
      ];
      // Largest penalty; ties go to the line whose cheapest cell costs least, then to the earlier line (rows first).
      const b = lines.reduce((best, l) => (l.penalty > best.penalty || (l.penalty === best.penalty && costs[l.cell.i]![l.cell.j]! < costs[best.cell.i]![best.cell.j]!) ? l : best));
      const rowP = rows.map((i) => `${rowNames[i]} ${penalty(cols.map((j) => costs[i]![j]!))}`).join(', ');
      const colP = cols.map((j) => `${colNames[j]} ${penalty(rows.map((i) => costs[i]![j]!))}`).join(', ');
      const name = b.kind === 'row' ? rowNames[b.index] : colNames[b.index];
      allocate(b.cell.i, b.cell.j, `Penalties: ${rowP}; ${colP}. The largest is ${b.penalty} (${name}), whose cheapest cell costs ${costs[b.cell.i]![b.cell.j]}.`);
    }
  }
  const cells = allocation.flat().filter((x) => x !== null).length;
  const basic = m + n - 1;
  const optimum = transportOptimum(costs, supply, demand);
  return {
    method,
    costs,
    supply,
    demand,
    rowNames,
    colNames,
    balanceLine,
    allocation,
    steps,
    total,
    costLine: `Total cost = ${terms.join(' + ')} = ${total}`,
    cells,
    degenerate: cells < basic,
    degenerateLine:
      cells === basic
        ? `${cells} cells are used, which equals m + n − 1 = ${m} + ${n} − 1 = ${basic}: the solution is not degenerate.`
        : `${cells} cell${cells === 1 ? ' is' : 's are'} used, fewer than m + n − 1 = ${m} + ${n} − 1 = ${basic}: the solution is degenerate, so a zero (ε) allocation must be added before testing it for optimality.`,
    optimum,
    optimumLine: total === optimum ? `The least possible cost is ${optimum}, so this starting solution is already optimal.` : `The least possible cost is ${optimum}, so this starting solution is ${total - optimum} above the optimum${optimum > 0 ? ` (${(((total - optimum) / optimum) * 100).toFixed(1)}% more)` : ''}.`,
  };
}
