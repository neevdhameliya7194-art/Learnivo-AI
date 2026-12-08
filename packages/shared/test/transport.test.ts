import { describe, expect, it } from 'vitest';
import { TRANSPORT_METHODS, parseTransport, solveTransport, transportOptimum, type TransportProblem } from '../src/transport';

const textbook: TransportProblem = {
  costs: [
    [19, 30, 50, 10],
    [70, 30, 40, 60],
    [40, 8, 70, 20],
  ],
  supply: [7, 9, 18],
  demand: [5, 8, 7, 14],
};

describe('transportation problem', () => {
  it('north-west corner rule on the textbook problem', () => {
    const r = solveTransport(textbook, 'nwcr');
    expect(r.allocation).toEqual([
      [5, 2, null, null],
      [null, 6, 3, null],
      [null, null, 4, 14],
    ]);
    expect(r.total).toBe(1015);
    expect(r.costLine).toBe('Total cost = 19 × 5 + 30 × 2 + 30 × 6 + 40 × 3 + 70 × 4 + 20 × 14 = 1015');
    expect(r.steps[0]).toBe('1. The north-west (top-left) open cell is S1–D1. Send 5 from S1 to D1 at cost 19: D1 is satisfied.');
    expect(r.steps[5]).toBe('6. The north-west (top-left) open cell is S3–D4. Send 14 from S3 to D4 at cost 20: S3 is used up and D4 is satisfied.');
    expect(r.balanceLine).toBe('Balanced: total supply = total demand = 34.');
    expect(r.degenerateLine).toBe('6 cells are used, which equals m + n − 1 = 3 + 4 − 1 = 6: the solution is not degenerate.');
    expect(r.optimum).toBe(743);
    expect(r.optimumLine).toBe('The least possible cost is 743, so this starting solution is 272 above the optimum (36.6% more).');
  });

  it('least-cost method', () => {
    const r = solveTransport(textbook, 'leastcost');
    expect(r.total).toBe(814);
    expect(r.allocation).toEqual([
      [null, null, null, 7],
      [2, null, 7, null],
      [3, 8, null, 7],
    ]);
    expect(r.steps[0]).toBe('1. The cheapest open cell is S3–D2 (cost 8). Send 8 from S3 to D2 at cost 8: D2 is satisfied.');
  });

  it("Vogel's approximation method", () => {
    const r = solveTransport(textbook, 'vam');
    expect(r.total).toBe(779);
    expect(r.allocation).toEqual([
      [5, null, null, 2],
      [null, null, 7, 2],
      [null, 8, null, 10],
    ]);
    expect(r.steps[0]).toBe('1. Penalties: S1 9, S2 10, S3 12; D1 21, D2 22, D3 10, D4 10. The largest is 22 (D2), whose cheapest cell costs 8. Send 8 from S3 to D2 at cost 8: D2 is satisfied.');
    expect(r.optimumLine).toBe('The least possible cost is 743, so this starting solution is 36 above the optimum (4.8% more).');
  });

  it('unbalanced problems get a dummy row or column', () => {
    const extra = solveTransport({ costs: [[4, 6], [5, 3]], supply: [30, 40], demand: [20, 25] }, 'leastcost');
    expect(extra.colNames).toEqual(['D1', 'D2', 'Dummy']);
    expect(extra.balanceLine).toBe('Unbalanced: supply 70 is more than demand 45, so a dummy destination takes the extra 25 at zero cost.');
    expect(extra.demand).toEqual([20, 25, 25]);
    // The zero-cost dummy cells are the cheapest, so least cost fills them first: 25 from S1 to the dummy.
    expect(extra.total).toBe(170);
    expect(extra.optimum).toBe(155);
    expect(extra.optimumLine).toBe('The least possible cost is 155, so this starting solution is 15 above the optimum (9.7% more).');
    expect(solveTransport({ costs: [[4, 6], [5, 3]], supply: [30, 40], demand: [20, 25] }, 'nwcr').total).toBe(185);
    expect(solveTransport({ costs: [[2, 3], [4, 1]], supply: [10, 20], demand: [10, 20] }, 'nwcr').optimumLine).toBe('The least possible cost is 40, so this starting solution is already optimal.');
    const short = solveTransport({ costs: [[4, 6], [5, 3]], supply: [10, 15], demand: [20, 25] }, 'nwcr');
    expect(short.rowNames).toEqual(['S1', 'S2', 'Dummy']);
    expect(short.balanceLine).toBe('Unbalanced: demand 45 is more than supply 25, so a dummy source supplies the missing 20 at zero cost.');
  });

  it('a degenerate start is named', () => {
    const r = solveTransport({ costs: [[2, 3], [4, 1]], supply: [10, 20], demand: [10, 20] }, 'nwcr');
    expect(r.cells).toBe(2);
    expect(r.degenerate).toBe(true);
    expect(r.degenerateLine).toContain('fewer than m + n − 1 = 2 + 2 − 1 = 3: the solution is degenerate');
    expect(r.steps[0]).toContain('S1 is used up and D1 is satisfied');
  });

  it('reading mistakes', () => {
    expect(parseTransport('19 30 50 10\n70 30 40 60\n40 8 70 20', '7 9 18', '5 8 7 14').problem).toEqual(textbook);
    expect(parseTransport('', '1', '1').error).toContain('Type the cost table');
    expect(parseTransport('1 2\n3', '1 2', '1 2').error).toBe('Every row of the cost table must have the same number of costs.');
    expect(parseTransport('1 x\n3 4', '1 2', '1 2').error).toBe('"x" in the cost table is not a whole number.');
    expect(parseTransport('1 2\n3 4', '5', '1 2').error).toBe('The cost table has 2 rows, so give 2 supply values (you gave 1).');
    expect(parseTransport('1 2\n3 4', '5 6', '1 2 3').error).toBe('The cost table has 2 columns, so give 2 demand values (you gave 3).');
    expect(parseTransport('1 2\n3 4', '5 0', '1 2').error).toBe('Every value in the supply must be more than zero.');
    expect(parseTransport('1 2\n3 4', '5 6', '1 -2').error).toBe('"-2" in the demand is not a whole number.');
    expect(parseTransport('1 2\n3 4000', '5 6', '1 2').error).toBe('Use cost table values of at most 999.');
    expect(parseTransport('1\n2\n3\n4\n5\n6', '1 1 1 1 1 1', '6').error).toBe('Use at most 5 sources (rows).');
    expect(parseTransport('1 2 3 4 5 6 7', '1', '1 1 1 1 1 1 1').error).toBe('Use at most 6 destinations (columns).');
  });

  it('random problems: every method is feasible and never beats the optimum, which matches brute force on small tables', () => {
    let seed = 99;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let t = 0; t < 300; t++) {
      const m = int(1, 4);
      const n = int(1, 5);
      const p: TransportProblem = {
        costs: Array.from({ length: m }, () => Array.from({ length: n }, () => int(0, 30))),
        supply: Array.from({ length: m }, () => int(1, 25)),
        demand: Array.from({ length: n }, () => int(1, 25)),
      };
      let optimum = -1;
      for (const { id } of TRANSPORT_METHODS) {
        const r = solveTransport(p, id);
        const rows = r.supply.length;
        const cols = r.demand.length;
        for (let i = 0; i < rows; i++) expect(r.allocation[i]!.reduce((a: number, x) => a + (x ?? 0), 0)).toBe(r.supply[i]);
        for (let j = 0; j < cols; j++) expect(r.allocation.reduce((a, row) => a + (row[j] ?? 0), 0)).toBe(r.demand[j]);
        expect(r.total).toBe(r.allocation.reduce((a, row, i) => a + row.reduce((b: number, x, j) => b + (x ?? 0) * r.costs[i]![j]!, 0), 0));
        expect(r.total).toBeGreaterThanOrEqual(r.optimum);
        expect(r.cells).toBeLessThanOrEqual(rows + cols - 1);
        expect(r.steps.length).toBe(r.cells);
        if (optimum < 0) optimum = r.optimum;
        expect(r.optimum).toBe(optimum);
      }
    }
    // Brute force on 2 × 3 tables: choose x11, x12 freely, the rest follow.
    for (let t = 0; t < 200; t++) {
      const costs = [Array.from({ length: 3 }, () => int(0, 20)), Array.from({ length: 3 }, () => int(0, 20))];
      const demand = [int(1, 8), int(1, 8), int(1, 8)];
      const total = demand[0]! + demand[1]! + demand[2]!;
      const s1 = int(1, total - 1);
      const supply = [s1, total - s1];
      let best = Infinity;
      for (let a = 0; a <= Math.min(s1, demand[0]!); a++) {
        for (let b = 0; b <= Math.min(s1 - a, demand[1]!); b++) {
          const c = s1 - a - b;
          if (c > demand[2]!) continue;
          const cost = a * costs[0]![0]! + b * costs[0]![1]! + c * costs[0]![2]! + (demand[0]! - a) * costs[1]![0]! + (demand[1]! - b) * costs[1]![1]! + (demand[2]! - c) * costs[1]![2]!;
          best = Math.min(best, cost);
        }
      }
      expect(transportOptimum(costs, supply, demand)).toBe(best);
    }
  });
});
