import { describe, expect, it } from 'vitest';
import { parseKanban, solveKanban } from '../src/kanban';

const run = (...a: Parameters<typeof parseKanban>) => {
  const p = parseKanban(...a);
  if (!p.values) throw new Error(p.error);
  return solveKanban(p.values);
};

describe('Cumulative flow and Little’s law', () => {
  it('a steady board: WIP 4, throughput 2, lead 2 days both ways', () => {
    const r = run('4 6 8 10 12 14', '0 2 4 6 8 10');
    expect(r.wip).toEqual([4, 4, 4, 4, 4, 4]);
    expect(r.avgWip).toBe(4);
    expect(r.throughput).toBe(2);
    expect(r.littleLead).toBe(2);
    expect(r.items.filter((x) => x.early).map((x) => x.item)).toEqual([1, 2, 3, 4]);
    expect(r.items.filter((x) => !x.early).map((x) => x.lead)).toEqual([2, 2, 2, 2, 2, 2]);
    expect(r.measuredLead).toBe(2);
    expect(r.trend).toBe('steady');
    expect(r.answer).toBe("Average WIP 4 items and throughput 2 items/day give an average lead time of 2 days by Little's law. Arrivals and departures roughly balance, so the board is stable.");
    expect(r.lines[3]).toBe("Little's law: lead time W = L ÷ λ = 4 ÷ 2 = 2 days.");
  });

  it('a growing backlog is flagged, and nothing finished gives no lead time', () => {
    const g = run('0 3 6 9 12 15', '0 1 2 3 4 5');
    expect(g.trend).toBe('growing');
    expect(g.wip).toEqual([0, 2, 4, 6, 8, 10]);
    expect(g.avgWip).toBe(5);
    expect(g.littleLead).toBe(5);
    expect(g.answer).toContain('Work is arriving faster than it finishes');
    const z = run('1 2 3', '0 0 0');
    expect(z.littleLead).toBe(Infinity);
    expect(z.measuredLead).toBeNull();
    expect(z.answer).toBe('Nothing finished, so the throughput is 0 and the lead time cannot be estimated. Work is arriving faster than it finishes, so WIP and lead times will keep growing: limit WIP or stop starting.');
    expect(run('5 5 5', '0 2 5').trend).toBe('shrinking');
  });

  it('the area between the lines equals the total lead time of all items (random boards)', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 200; t++) {
      const days = 4 + Math.floor(rnd() * 15);
      const A = [0];
      const D = [0];
      for (let i = 1; i <= days; i++) {
        A.push(A[i - 1]! + Math.floor(rnd() * 4));
        D.push(Math.min(A[i]!, D[i - 1]! + Math.floor(rnd() * 4)));
      }
      // empty the board on the last day
      D[days] = A[days]!;
      const r = run(A.join(' '), D.join(' '));
      const area = r.wip.reduce((s, v) => s + v, 0);
      const total = r.items.reduce((s, x) => s + x.lead, 0);
      expect(total).toBe(area);
      expect(r.items).toHaveLength(A[days]!);
      for (const x of r.items) {
        expect(x.lead).toBeGreaterThanOrEqual(0);
        expect(A[x.start]!).toBeGreaterThanOrEqual(x.item);
        expect(D[x.end]!).toBeGreaterThanOrEqual(x.item);
        if (x.end > 0) expect(D[x.end - 1]!).toBeLessThan(x.item);
      }
      if (r.throughput > 0) expect(r.littleLead).toBeCloseTo(r.avgWip / r.throughput, 12);
    }
  });

  it('clear mistakes', () => {
    expect(parseKanban('1 2', '0 1').error).toBe('Give 3 to 31 daily counts for items started, starting with day 0.');
    expect(parseKanban('1 2 x', '0 1 1').error).toBe('"x" in items started is not a count. Use whole numbers from 0 to 500.');
    expect(parseKanban('1 2 1.5', '0 1 1').error).toBe('"1.5" in items started is not a count. Use whole numbers from 0 to 500.');
    expect(parseKanban('3 2 4', '0 1 1').error).toBe('Items started are running totals, so they cannot fall: day 1 has 2 after 3.');
    expect(parseKanban('1 2 3', '0 1').error).toBe('Give 3 to 31 daily counts for items finished, starting with day 0.');
    expect(parseKanban('1 2 3 4', '0 1 1').error).toBe('Give the same number of days for both lines (4 started, 3 finished).');
    expect(parseKanban('1 2 3', '0 3 3').error).toBe('On day 1, 3 finished but only 2 started. An item must start before it finishes.');
    expect(parseKanban('1 2 501', '0 1 1').error).toBe('"501" in items started is not a count. Use whole numbers from 0 to 500.');
  });
});
