import { describe, expect, it } from 'vitest';
import { parseSlider, sliderAt, solveSlider } from '../src/slidercrank';

const base = { r: '50', L: '200', rpm: '3000', deg: '30', m: '0', gas: '0' };
const run = (f: Partial<typeof base>) => {
  const p = parseSlider({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveSlider(p.values);
};
const error = (f: Partial<typeof base>) => parseSlider({ ...base, ...f }).error;

describe('Slider-crank mechanism', () => {
  it('dead centres: at rest, one stroke apart, acceleration ω²r(1 ± 1/n)', () => {
    const w2r = (100 * Math.PI) ** 2 * 0.05;
    const t = run({ deg: '0' });
    const b = run({ deg: '180' });
    expect([t.x, t.v, b.v]).toEqual([0, 0, 0]);
    expect(b.x).toBeCloseTo(0.1, 14);
    expect(t.a).toBeCloseTo(w2r * 1.25, 8);
    expect(b.a).toBeCloseTo(-w2r * 0.75, 8);
    expect(t.answer).toContain('at rest for an instant');
    expect(run({ deg: '360' }).x).toBe(0);
  });

  it('at 90° the piston is past the middle of its stroke, and moves at ωr', () => {
    const r = run({ deg: '90' });
    expect(r.x).toBeCloseTo(0.05 + 0.2 - Math.sqrt(0.2 ** 2 - 0.05 ** 2), 14);
    expect(r.x).toBeGreaterThan(0.05);
    expect(r.v).toBeCloseTo(100 * Math.PI * 0.05, 10);
  });

  it('agrees with coordinate geometry and numerical derivatives, for random engines', () => {
    let seed = 5;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    for (let k = 0; k < 300; k++) {
      const r = rnd(0.02, 0.3);
      const input = { r, L: r * rnd(1.5, 8), rpm: rnd(50, 6000), deg: rnd(0, 360), m: rnd(0, 5), gas: rnd(-5000, 20000) };
      const w = (2 * Math.PI * input.rpm) / 60;
      // The gudgeon pin is where a circle of radius L round the crank pin meets the line of stroke.
      const pin = (deg: number) => {
        const [cx, cy] = [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
        return r + input.L - (cx + Math.sqrt(input.L ** 2 - cy ** 2));
      };
      const h = 0.01;
      const dt = (h * Math.PI) / 180 / w;
      const out = solveSlider(input);
      expect(out.x).toBeCloseTo(pin(input.deg), 12);
      expect(Math.abs(out.v - (pin(input.deg + h) - pin(input.deg - h)) / (2 * dt))).toBeLessThan(1e-5 * w * r);
      expect(Math.abs(out.a - (pin(input.deg + h) - 2 * pin(input.deg) + pin(input.deg - h)) / dt ** 2)).toBeLessThan(1e-4 * w * w * r);
      // Forces: the rod force resolves into the effort and the side push, and turns the crank.
      expect(Math.hypot(out.effort, out.side)).toBeCloseTo(Math.abs(out.rod), 6);
      const both = ((input.deg + out.phi) * Math.PI) / 180;
      expect(Math.abs(out.torque - out.rod * r * Math.sin(both))).toBeLessThan(1e-8 * (1 + Math.abs(out.rod)));
      // No angle beats the reported top speed.
      let best = 0;
      for (let d = 0; d <= 180; d += 0.25) best = Math.max(best, sliderAt(input, d).v);
      expect(best).toBeLessThanOrEqual(out.top.v * (1 + 1e-12));
      expect(best).toBeGreaterThan(out.top.v * 0.9999);
      expect(out.top.deg).toBeLessThan(90);
    }
  });

  it('the approximate formulas are close for a long rod', () => {
    const r = run({ L: '500', deg: '40' });
    expect(Math.abs(r.vApprox / r.v - 1)).toBeLessThan(0.001);
    expect(Math.abs(r.aApprox / r.a - 1)).toBeLessThan(0.002);
  });

  it('inertia takes from the gas force after top dead centre, and can drive the torque negative', () => {
    const r = run({ m: '1', gas: '10000' });
    expect(r.effort).toBeCloseTo(10000 - r.a, 9);
    expect(r.torque).toBeGreaterThan(0);
    expect(r.lines).toHaveLength(9);
    const idle = run({ m: '1' });
    expect(idle.torque).toBeLessThan(0);
    expect(idle.lines[8]).toContain('the crank is driving the piston');
    expect(run({}).lines).toHaveLength(6);
    expect(run({ deg: '300' }).answer).toContain('moving away from the crank');
  });

  it('mistakes', () => {
    expect(error({ r: '0' })).toBe('The crank radius must be 1 to 2000 mm.');
    expect(error({ L: '60' })).toBe('The connecting rod must be 1.5 to 10 times the crank radius: 75 to 500 mm.');
    expect(error({ rpm: '' })).toBe('The crank speed must be 1 to 20000 rev/min.');
    expect(error({ deg: '400' })).toBe('The crank angle must be 0 to 360 degrees.');
    expect(error({ m: '-1' })).toBe('The mass of the piston parts must be 0 to 5000 kg.');
    expect(error({ gas: 'x' })).toBe('The gas force must be from −10000000 to 10000000 N.');
  });
});
