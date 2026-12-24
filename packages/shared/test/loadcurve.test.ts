import { describe, expect, it } from 'vitest';
import { LOADCURVE_LIMITS, parseLoadCurve, solveLoadCurve } from '../src/loadcurve';

const run = (blocks: string, connected: string, capacity: string) => {
  const p = parseLoadCurve(blocks, connected, capacity);
  if (!p.values) throw new Error(p.error);
  return solveLoadCurve(p.values);
};
const DAY = '6x20, 4x50, 6x80, 4x100, 4x40';

describe('Load curve and load factor', () => {
  it('hand-worked day: three equal shifts of 200, 500 and 350 kW', () => {
    const r = run('8x200, 8x500, 8x350', '800', '600');
    expect(r.energy).toBe(8400);
    expect(r.average).toBe(350);
    expect(r.maximum).toBe(500);
    expect(r.peakHours).toBe(8);
    expect(r.loadFactor).toBe(0.7);
    expect(r.demandFactor).toBe(0.625);
    expect(r.capacityFactor).toBeCloseTo(350 / 600, 12);
    expect(r.utilisation).toBeCloseTo(5 / 6, 12);
    expect(r.reserve).toBe(100);
    expect(r.duration).toEqual([
      { load: 500, hours: 8, atOrAbove: 8 },
      { load: 350, hours: 8, atOrAbove: 16 },
      { load: 200, hours: 8, atOrAbove: 24 },
    ]);
    expect(r.steps).toEqual([
      'Energy = 8 × 200 + 8 × 500 + 8 × 350 = 8400 kWh',
      'Average load = energy / 24 h = 8400 / 24 = 350 kW',
      'Maximum demand = 500 kW, held for 8 h',
      'Load factor = average / maximum = 350 / 500 = 0.7 (70%)',
      'Demand factor = maximum demand / connected load = 500 / 800 = 0.625',
      'Plant capacity factor = average / capacity = 350 / 600 = 0.5833 (58.33%)',
      'Utilisation factor = maximum / capacity = 500 / 600 = 0.8333, leaving a reserve of 100 kW',
    ]);
    expect(r.answer).toBe('The station supplies 8400 kWh in the day: an average of 350 kW against a maximum demand of 500 kW, so the load factor is 70%. The demand factor is 0.625, the plant capacity factor is 58.33% and the reserve is 100 kW.');
  });

  it('a five-block day', () => {
    const r = run(DAY, '150', '125');
    expect(r.energy).toBe(1360);
    expect(r.answer).toBe('The station supplies 1360 kWh in the day: an average of 56.67 kW against a maximum demand of 100 kW, so the load factor is 56.67%. The demand factor is 0.6667, the plant capacity factor is 45.33% and the reserve is 25 kW.');
    expect(r.duration.map((d) => d.load)).toEqual([100, 80, 50, 40, 20]);
    expect(r.duration.map((d) => d.atOrAbove)).toEqual([4, 10, 14, 18, 24]);
  });

  it('a flat load has a load factor of 1, and equal loads at different times share one row of the duration curve', () => {
    const flat = run('24x60', '60', '60');
    expect(flat.loadFactor).toBe(1);
    expect(flat.reserve).toBe(0);
    expect(flat.duration).toEqual([{ load: 60, hours: 24, atOrAbove: 24 }]);
    const twice = run('5x30, 3x70, 4x55, 6x70, 2.5x120, 3.5x45', '200', '150');
    expect(twice.duration[1]).toEqual({ load: 70, hours: 9, atOrAbove: 11.5 });
    expect(twice.peakHours).toBe(2.5);
    expect(run('18x0, 6x90', '120', '100').loadFactor).toBe(0.25);
  });

  it('random days agree with a minute-by-minute reading of the curve', () => {
    let seed = 24122026;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 300; i++) {
      // Cut the day at random whole minutes.
      const count = 1 + Math.floor(rnd() * 12);
      const cuts = new Set<number>();
      while (cuts.size < count - 1) cuts.add(1 + Math.floor(rnd() * 1439));
      const edges = [0, ...[...cuts].sort((a, b) => a - b), 1440];
      const blocks = edges.slice(1).map((e, j) => ({ hours: (e - edges[j]!) / 60, load: Math.floor(rnd() * 500) }));
      if (blocks.every((b) => b.load === 0)) blocks[0]!.load = 1;
      const maximum = Math.max(...blocks.map((b) => b.load));
      const connected = maximum + Math.floor(rnd() * 300);
      const capacity = maximum + Math.floor(rnd() * 300);
      const r = solveLoadCurve({ blocks, connected, capacity });
      let sum = 0;
      let peak = 0;
      let atPeak = 0;
      for (let minute = 0; minute < 1440; minute++) {
        const j = edges.findIndex((e) => e > minute) - 1;
        const load = blocks[j]!.load;
        sum += load / 60;
        if (load > peak) {
          peak = load;
          atPeak = 0;
        }
        if (load === peak) atPeak++;
      }
      expect(r.energy).toBeCloseTo(sum, 6);
      expect(r.maximum).toBe(peak);
      expect(r.peakHours).toBeCloseTo(atPeak / 60, 9);
      expect(r.average).toBeCloseTo(sum / 24, 6);
      expect(r.loadFactor).toBeGreaterThan(0);
      expect(r.loadFactor).toBeLessThanOrEqual(1 + 1e-12);
      expect(r.demandFactor).toBeLessThanOrEqual(1);
      // Capacity factor = load factor × utilisation factor.
      expect(r.capacityFactor).toBeCloseTo(r.loadFactor * r.utilisation, 12);
      // The duration curve holds the same energy and ends at 24 hours.
      expect(r.duration.reduce((t, d) => t + d.load * d.hours, 0)).toBeCloseTo(r.energy, 6);
      expect(r.duration.at(-1)!.atOrAbove).toBeCloseTo(24, 9);
      for (let j = 1; j < r.duration.length; j++) expect(r.duration[j]!.load).toBeLessThan(r.duration[j - 1]!.load);
    }
  });

  it('every error message', () => {
    const e = (a: string, b: string, c: string) => parseLoadCurve(a, b, c).error;
    expect(e(' ', '150', '125')).toBe('Type the load blocks in time order as hours x kW, such as 6x20, 4x50, 14x80.');
    expect(e(Array.from({ length: 13 }, () => '1x5').join(','), '150', '125')).toBe(`Use at most ${LOADCURVE_LIMITS.maxBlocks} blocks; you typed 13.`);
    expect(e('6x20, 18', '150', '125')).toBe('“18” is not a block. Write hours x kW, such as 6x20.');
    expect(e('6x20, 18x-5', '150', '125')).toBe('“18x-5” is not a block. Write hours x kW, such as 6x20.');
    expect(e('0x20, 24x50', '150', '125')).toBe('Every block must last more than 0 hours.');
    expect(e('6x20, 18x1000001', '150', '125')).toBe('Keep every load at 1000000 kW or less.');
    expect(e('6x20, 4x50', '150', '125')).toBe('The hours must add up to 24 for one day; yours add up to 10.');
    expect(e('24x0', '150', '125')).toBe('At least one block needs a load above 0 kW.');
    expect(e(DAY, 'x', '125')).toBe('Type the connected load in kW as a number, such as 150.');
    expect(e(DAY, '90', '125')).toBe('The connected load cannot be less than the maximum demand of 100 kW.');
    expect(e(DAY, '150', '')).toBe('Type the plant capacity in kW as a number, such as 125.');
    expect(e(DAY, '150', '99.5')).toBe('The plant capacity cannot be less than the maximum demand of 100 kW.');
    expect(e(DAY, '2000000000', '125')).toBe('Keep the connected load and the plant capacity at 1000000000 kW or less.');
    expect(parseLoadCurve(' 6 × 20; 4@50\n6:80, 4*100 ,4 X 40 ', ' 1,500 ', '125').values).toEqual({
      blocks: [
        { hours: 6, load: 20 },
        { hours: 4, load: 50 },
        { hours: 6, load: 80 },
        { hours: 4, load: 100 },
        { hours: 4, load: 40 },
      ],
      connected: 1500,
      capacity: 125,
    });
  });
});
