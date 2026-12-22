import { describe, expect, it } from 'vitest';
import { cellularClusters, cellularGroup, parseCellular, solveCellular, type CellularSectors } from '../src/cellular';

const form = { i: 2, j: 1, channels: '490', radius: '2', cells: '70', exponent: '4', wanted: '18', sectors: 1 as CellularSectors };
const run = (f: Partial<typeof form> = {}) => {
  const p = parseCellular({ ...form, ...f });
  if (!p.values) throw new Error(p.error);
  return solveCellular(p.values);
};

/** Centre of a hexagon with radius 1 at axial position (q, r). */
const centre = (q: number, r: number) => [Math.sqrt(3) * (q + r / 2), 1.5 * r] as const;

describe('Cellular frequency reuse', () => {
  it('the classic N = 7 system: 18.66 dB with n = 4', () => {
    const r = run();
    expect(r.cluster).toBe(7);
    expect(r.q).toBeCloseTo(4.583, 3);
    expect(r.distance).toBeCloseTo(9.165, 3);
    expect([r.perCell, r.spare, r.capacity]).toEqual([70, 0, 4900]);
    expect(r.sir).toBeCloseTo(73.5, 9);
    expect(r.db).toBeCloseTo(18.66, 2);
    expect(r.meets).toBe(true);
    expect(r.smallest).toMatchObject({ n: 7, i: 2, j: 1 });
  });

  it('with n = 3, 15 dB needs N = 12 (Rappaport): N = 7 gives only 12.05 dB', () => {
    const r = run({ exponent: '3', wanted: '15' });
    expect(r.db).toBeCloseTo(12.05, 2);
    expect(r.meets).toBe(false);
    expect(r.smallest!.n).toBe(12);
    expect(r.smallest!.db).toBeCloseTo(15.56, 2);
    expect(run({ exponent: '2', wanted: '30' }).smallest).toBeNull();
  });

  it('three sectors hear 2 interferers and gain 10 log 3 = 4.77 dB', () => {
    expect(run({ sectors: 3 }).db - run().db).toBeCloseTo(4.771, 3);
    expect(run({ sectors: 6 }).db - run().db).toBeCloseTo(7.782, 3);
    expect(run({ sectors: 3 }).perSector).toBe(23);
  });

  it('only some cluster sizes exist', () => {
    expect(cellularClusters(21).map((c) => c.n)).toEqual([1, 3, 4, 7, 9, 12, 13, 16, 19, 21]);
  });

  it('the coloured map: N groups, equally common, nearest repeat exactly D = √(3N) away, six of them', () => {
    for (const [i, j] of [[1, 0], [1, 1], [2, 0], [2, 1], [1, 2], [3, 0], [2, 2], [3, 1], [3, 2], [4, 1]] as const) {
      const n = i * i + i * j + j * j;
      const seen = new Map<number, number>();
      for (let q = 0; q < n; q++) for (let r = 0; r < n; r++) seen.set(cellularGroup(i, j, q, r), (seen.get(cellularGroup(i, j, q, r)) ?? 0) + 1);
      expect(seen.size).toBe(n);
      expect(new Set(seen.values())).toEqual(new Set([n]));
      const near: number[] = [];
      for (let q = -9; q <= 9; q++)
        for (let r = -9; r <= 9; r++) if ((q || r) && cellularGroup(i, j, q, r) === cellularGroup(i, j, 0, 0)) near.push(Math.hypot(...centre(q, r)));
      near.sort((a, b) => a - b);
      expect(near[0]).toBeCloseTo(Math.sqrt(3 * n), 9);
      expect(near.filter((d) => d < near[0]! + 1e-6)).toHaveLength(6);
    }
  });

  it('shares channels that do not divide evenly', () => {
    const r = run({ channels: '395' });
    expect([r.perCell, r.spare]).toEqual([56, 3]);
    expect(r.lines[2]).toBe('Channels in each cell: 395 / 7 = 56.43, so 3 cells of the cluster get 57 and the rest 56.');
  });

  it('explains mistakes', () => {
    const e = (f: Partial<typeof form>) => parseCellular({ ...form, ...f }).error;
    expect(e({ i: 0, j: 0 })).toBe('i and j cannot both be 0: a cell must have a different neighbour to shift to.');
    expect(e({ channels: '4.5' })).toBe('The number of channels must be a whole number from 1 to 10000.');
    expect(e({ channels: '20', sectors: 3 })).toBe('20 channels are too few for 7 cells of 3 sectors. Each needs at least one.');
    expect(e({ radius: '0' })).toBe('The cell radius must be above 0 and at most 100 km.');
    expect(e({ cells: '' })).toBe('The number of cells must be a whole number from 1 to 100000.');
    expect(e({ exponent: '1' })).toBe('The path-loss exponent must be from 2 (open space) to 6 (inside buildings).');
    expect(e({ wanted: '50' })).toBe('The wanted SIR must be from 0 to 40 dB.');
  });
});
