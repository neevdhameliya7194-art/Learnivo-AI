import { describe, expect, it } from 'vitest';
import { parseHeatInput, parseWallLayers, showTemp, solveWall } from '../src/heat';

const base = { area: '10', hot: '25', cold: '5', layers: 'brick 230 0.7', h1: '', h2: '' };
const run = (over: Partial<typeof base> = {}) => solveWall(parseHeatInput({ ...base, ...over }).input!);

describe('heat conduction through a plane wall', () => {
  it('one brick layer with the surface temperatures given', () => {
    const r = run();
    // R = 0.23/(0.7 × 10) = 0.032857 K/W, Q = 20/R = 608.7 W
    expect(r.total).toBeCloseTo(0.23 / 7, 12);
    expect(r.q).toBeCloseTo(20 / (0.23 / 7), 9);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]!.formula).toBe('L/(kA) = 0.23/(0.7 × 10)');
    expect(r.qLine).toBe('Q = (T₁ − T₂)/R = (25 − 5)/0.032857 = 608.7 W');
    expect(r.fluxLine).toBe('Heat flux q = Q/A = 608.7/10 = 60.87 W/m²');
    expect(r.answerText).toBe('Q = 608.7 W, from side 1 to side 2');
    expect(r.controlLine).toBe('With a single layer the whole temperature drop is across it.');
    expect(r.totalLine).toBe('There is one resistance: R = 0.032857 K/W');
  });
  it('a composite wall with convection on both sides', () => {
    const r = run({ layers: 'brick 230 0.7\ninsulation 50 0.04\nplaster 12 0.5', h1: '8', h2: '25', hot: '22', cold: '-3', area: '1' });
    const want = 1 / 8 + 0.23 / 0.7 + 0.05 / 0.04 + 0.012 / 0.5 + 1 / 25;
    expect(r.total).toBeCloseTo(want, 12);
    expect(r.rows.map((x) => x.name)).toEqual(['Convection, side 1', 'brick', 'insulation', 'plaster', 'Convection, side 2']);
    expect(r.rows.map((x) => x.afterLabel)).toEqual(['Surface on side 1', 'Between brick and insulation', 'Between insulation and plaster', 'Surface on side 2', 'Fluid on side 2']);
    // Temperatures fall in order and end exactly at the outside temperature.
    const temps = r.rows.map((x) => x.after);
    for (let i = 1; i < temps.length; i++) expect(temps[i]!).toBeLessThan(temps[i - 1]!);
    expect(temps[temps.length - 1]).toBe(-3);
    expect(r.u).toBeCloseTo(1 / want, 12);
    expect(r.controlLine).toContain('insulation has the largest resistance, 70.718% of the total');
    expect(r.totalLine).toBe('Resistances in series add: R = 0.125 + 0.32857 + 1.25 + 0.024 + 0.04 = 1.7676 K/W');
    expect(r.qLine).toBe('Q = (T₁ − T₂)/R = (22 − (−3))/1.7676 = 14.144 W');
  });
  it('direction of flow and equal temperatures', () => {
    expect(run({ hot: '5', cold: '25' }).answerText).toBe('Q = 608.7 W, from side 2 to side 1');
    expect(run({ hot: '20', cold: '20' }).answerText).toBe('Q = 0 W: both sides are at the same temperature');
    expect(run({ hot: '−5', cold: '-25' }).q).toBeCloseTo(608.6956, 3);
  });
  it('reading mistakes', () => {
    const p = (over: Partial<typeof base>) => parseHeatInput({ ...base, ...over }).error;
    expect(p({ area: '0' })).toBe('Type the area in m² as a positive number, like 10.');
    expect(p({ hot: 'warm' })).toBe('Type the temperature on side 1 in °C, like 25.');
    expect(p({ cold: '' })).toBe('Type the temperature on side 2 in °C, like 5.');
    expect(p({ h1: '0' })).toContain('The convection coefficient on side 1');
    expect(p({ h2: 'x' })).toContain('The convection coefficient on side 2');
    expect(p({ layers: '' })).toContain('Type one layer per line');
    expect(p({ layers: 'brick 230' })).toBe('Layer 1 ("brick 230") needs two numbers: the thickness in mm and the conductivity in W/m·K.');
    expect(p({ layers: 'brick 230 0.7\nfoam 0 0.04' })).toBe('Layer 2: the thickness must be more than 0 mm (and at most 100,000).');
    expect(p({ layers: 'brick 230 0' })).toBe('Layer 1: the conductivity must be more than 0 W/m·K (and at most 5,000).');
    expect(p({ layers: Array.from({ length: 7 }, () => '10 1').join('\n') })).toBe('Use at most 6 layers.');
    expect(parseWallLayers('230 0.7; glass wool: 50 mm, 0.04 W/m·K').layers).toEqual([
      { name: 'Layer 1', thickness: 230, k: 0.7 },
      { name: 'glass wool', thickness: 50, k: 0.04 },
    ]);
    expect(showTemp(-0.001)).toBe('0');
    expect(showTemp(-3.456)).toBe('−3.46');
  });
  it('random walls: drops add up, the same heat crosses every element, and more insulation means less heat', () => {
    let seed = 13;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const count = 1 + Math.floor(rnd() * 6);
      const layers = Array.from({ length: count }, (_, i) => ({ name: `L${i}`, thickness: 1 + Math.floor(rnd() * 400), k: 0.02 + Math.floor(rnd() * 5000) / 100 }));
      const input = { area: 0.5 + Math.floor(rnd() * 40) / 2, hot: Math.floor(rnd() * 200) - 50, cold: Math.floor(rnd() * 200) - 50, layers, h1: rnd() < 0.5 ? 0 : 1 + Math.floor(rnd() * 100), h2: rnd() < 0.5 ? 0 : 1 + Math.floor(rnd() * 100) };
      const r = solveWall(input);
      expect(r.rows.reduce((acc, x) => acc + x.drop, 0)).toBeCloseTo(input.hot - input.cold, 8);
      // Fourier's law for each layer: Q = kA ΔT / L.
      const offset = input.h1 > 0 ? 1 : 0;
      layers.forEach((l, i) => expect((l.k * input.area * r.rows[i + offset]!.drop) / (l.thickness / 1000)).toBeCloseTo(r.q, 6));
      if (input.h1 > 0) expect(input.h1 * input.area * r.rows[0]!.drop).toBeCloseTo(r.q, 6);
      expect(r.u * input.area * (input.hot - input.cold)).toBeCloseTo(r.q, 6);
      expect(r.flux * input.area).toBeCloseTo(r.q, 9);
      const thicker = solveWall({ ...input, layers: [...layers.slice(0, -1), { ...layers[count - 1]!, thickness: layers[count - 1]!.thickness * 2 }] });
      expect(Math.abs(thicker.q)).toBeLessThanOrEqual(Math.abs(r.q));
    }
  });
});
