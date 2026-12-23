import { describe, expect, it } from 'vitest';
import { parseVortex, solveVortex, vortexSurface } from '../src/vortex';

const base = { radius: '15', height: '100', depth: '50', rpm: '200', rho: '1000' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseVortex({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveVortex(p.values);
};
const error = (f: Partial<typeof base>) => parseVortex({ ...base, ...f }).error;
/** Liquid under the surface, by adding thin rings. */
const held = (r: ReturnType<typeof run>) => {
  const N = 20000;
  const dr = r.input.radius / N;
  let v = 0;
  for (let i = 0; i < N; i++) v += 2 * Math.PI * (i + 0.5) * dr * dr * vortexSurface(r, (i + 0.5) * dr);
  return v;
};

describe('Forced vortex in a cylinder', () => {
  it('by hand: 30 cm across, half full, 200 rev/min', () => {
    const r = run();
    expect(r.omega).toBeCloseTo(20.944, 3);
    expect(r.rise).toBeCloseTo((20.94395 * 0.15) ** 2 / 19.62, 6);
    expect(r.wall).toBeCloseTo(0.5 + r.rise / 2, 12);
    expect(r.bottom).toBeCloseTo(0.5 - r.rise / 2, 12);
    expect(r.spilled).toBe(0);
    // Half full: the edge meets the rim just as the centre meets the floor.
    expect(r.spillRpm).toBeCloseTo(r.dryRpm, 10);
    expect(r.spillRpm).toBeCloseTo((Math.sqrt(19.62) / 0.15 / (2 * Math.PI)) * 60, 8);
  });

  it('the liquid under the surface plus the spilled part is what was there', () => {
    const kinds = new Set<string>();
    for (const depth of ['10', '30', '50', '80', '100'])
      for (const rpm of ['0', '60', '150', '250', '290', '400', '900', '3000']) {
        const r = run({ depth, rpm });
        kinds.add(`${r.spilled > 0} ${r.dry > 0}`);
        expect((held(r) + r.spilled) / r.volume).toBeCloseTo(1, 5);
        expect(r.wall).toBeLessThanOrEqual(1 + 1e-12);
        expect(vortexSurface(r, r.input.radius)).toBeCloseTo(r.wall, 10);
        if (r.dry) {
          expect(vortexSurface(r, r.dry * 0.999)).toBe(0);
          expect(vortexSurface(r, r.dry * 1.001)).toBeGreaterThan(0);
        }
      }
    expect(kinds.size).toBe(4);
  });

  it('the two special speeds are where spilling and the dry floor begin', () => {
    for (const depth of ['5', '20', '49', '51', '75', '95']) {
      const r = run({ depth });
      const at = (rpm: number) => solveVortex({ ...r.input, rpm });
      expect(at(r.spillRpm * 0.9999).spilled).toBe(0);
      expect(at(r.spillRpm * 1.001).spilled).toBeGreaterThan(0);
      expect(at(r.dryRpm * 0.9999).dry).toBe(0);
      expect(at(r.dryRpm * 1.001).dry).toBeGreaterThan(0);
    }
  });

  it('faster never keeps more, and the pressure is the weight of the liquid above', () => {
    let kept = Infinity;
    for (let rpm = 0; rpm <= 3000; rpm += 20) {
      const r = run({ depth: '70', rpm: String(rpm) });
      expect(r.volume - r.spilled).toBeLessThanOrEqual(kept + 1e-12);
      kept = r.volume - r.spilled;
      expect(r.wallPressure).toBeCloseTo(9810 * r.wall, 6);
      expect(r.axisPressure).toBeCloseTo(9810 * vortexSurface(r, 0), 6);
    }
  });

  it('at rest, full, and the text', () => {
    expect(run({ rpm: '0' }).answer).toBe('At rest the liquid is 50 cm deep everywhere.');
    expect(run({ depth: '100', rpm: '100' }).lines[6]).toContain('first spills at once, because the cylinder is full');
    expect(run({ depth: '10', rpm: '250' }).lines[2]).toContain('forms a ring');
    expect(run({ depth: '80', rpm: '250' }).lines[2]).toContain('spills until the edge is level with the rim');
    expect(run().lines[2]).toContain('A paraboloid fills half of its cylinder');
  });

  it('mistakes', () => {
    expect(error({ radius: '0' })).toBe('The radius must be 1 to 200 cm.');
    expect(error({ height: '' })).toBe('The height must be 1 to 500 cm.');
    expect(error({ depth: '101' })).toBe('The depth at rest must be above 0 and at most the height of the cylinder.');
    expect(error({ rpm: '-1' })).toBe('The speed must be 0 to 3000 rev/min.');
    expect(error({ rho: '100' })).toBe('The density must be 500 to 14000 kg/m³.');
  });
});
