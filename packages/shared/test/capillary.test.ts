import { describe, expect, it } from 'vitest';
import { parseCapillary, solveCapillary } from '../src/capillary';

const F = { shape: 'tube', size: '1', rod: '0.5', sigma: '0.0728', angle: '0', rho: '998' };
const run = (o: Partial<typeof F> = {}) => {
  const p = parseCapillary({ ...F, ...o });
  if (!p.values) throw new Error(p.error);
  return solveCapillary(p.values);
};

describe('capillary rise', () => {
  it('water in a clean 1 mm glass tube rises about 30 mm', () => {
    expect(run().h * 1000).toBeCloseTo(29.74, 2);
    expect(run().answer).toBe('In a tube of 1 mm bore the liquid rises by 29.74 mm.');
  });

  it('mercury sinks', () => {
    // 4 × 0.514 × cos 140° ÷ (13600 × 9.81 × 0.004) = −2.951 mm.
    const r = run({ size: '4', sigma: '0.514', angle: '140', rho: '13600' });
    expect(r.h * 1000).toBeCloseTo(-2.951, 3);
    expect(r.answer).toBe('In a tube of 4 mm bore the liquid sinks by 2.951 mm.');
    expect(r.dp).toBeGreaterThan(0);
  });

  it('at 90° nothing happens', () => {
    expect(run({ angle: '90' }).h).toBe(0);
    expect(run({ angle: '90' }).answer).toContain('neither rises nor sinks');
  });

  it('random cases: the pull along the edge carries the weight, and energy is lowest at h', () => {
    let s = 7;
    const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 500; k++) {
      const shape = (['tube', 'plates', 'ring'] as const)[k % 3]!;
      const D = (0.05 + 5 * rand()) / 1000;
      const input = { shape, size: D, rod: shape === 'ring' ? D * (0.1 + 0.8 * rand()) : 0, sigma: 0.01 + rand() / 2, angle: 180 * rand(), rho: 500 + 13000 * rand() };
      const r = solveCapillary(input);
      const edge = shape === 'plates' ? 2 : Math.PI * (D + input.rod);
      const area = shape === 'plates' ? D : (Math.PI / 4) * (D * D - input.rod ** 2);
      const cos = Math.cos((input.angle * Math.PI) / 180);
      const pull = input.sigma * cos * edge;
      expect(Math.abs(pull - input.rho * 9.81 * area * r.h)).toBeLessThan(1e-9 * Math.max(1, Math.abs(pull)));
      const energy = (h: number) => (input.rho * 9.81 * area * h * h) / 2 - pull * h;
      expect(energy(r.h)).toBeLessThanOrEqual(energy(r.h * 1.01 + 1e-6));
      expect(energy(r.h)).toBeLessThanOrEqual(energy(r.h * 0.99 - 1e-6));
      // A drop is held together by its rim: Δp × πd²/4 = σ × πd. A soap skin has two rims.
      expect((r.drop * D) / 4).toBeCloseTo(input.sigma, 12);
      expect(r.bubble).toBeCloseTo(2 * r.drop, 8);
    }
  });

  it('plates lift half as high as a tube of the same width', () => {
    expect(run().h / run({ shape: 'plates' }).h).toBeCloseTo(2, 12);
    expect(run({ shape: 'ring', size: '2', rod: '1' }).h).toBeCloseTo(run().h, 12);
  });

  it('warns when the opening is wide', () => {
    expect(run().narrow).toBe(true);
    expect(run({ size: '10' }).lines[4]).toContain('only a rough value');
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof F>) => parseCapillary({ ...F, ...o }).error;
    expect(e({ size: '0' })).toBe('The inside diameter must be 0.01 to 20 mm.');
    expect(e({ size: '', shape: 'plates' })).toBe('The gap must be 0.01 to 20 mm.');
    expect(e({ shape: 'ring', rod: '1' })).toBe('The rod must be thicker than 0 and thinner than the inside of the tube.');
    expect(e({ sigma: '3' })).toBe('The surface tension must be above 0 and at most 2 N/m. Water has about 0.073 N/m.');
    expect(e({ angle: '190' })).toBe('The contact angle must be 0 to 180°.');
    expect(e({ rho: '1' })).toBe('The density must be 100 to 20000 kg/m³.');
  });
});
