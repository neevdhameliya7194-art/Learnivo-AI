import { describe, expect, it } from 'vitest';
import { hookePoint, parseHooke, solveHooke } from '../src/hookejoint';

const base = { rpm: '500', alpha: '20', theta: '30', inertia: '0' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseHooke({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveHooke(p.values);
};
const error = (f: Partial<typeof base>) => parseHooke({ ...base, ...f }).error;
const rad = Math.PI / 180;

describe("Hooke's joint", () => {
  it('by hand: 500 rev/min at 20 degrees', () => {
    const r = run();
    expect(r.maxRatio * 500).toBeCloseTo(532.09, 2);
    expect(r.minRatio * 500).toBeCloseTo(469.85, 2);
    expect(r.ratio).toBeCloseTo(0.9396926 / (1 - 0.75 * 0.1169778), 6);
    expect(r.swing).toBeCloseTo(Math.tan(20 * rad) * Math.sin(20 * rad), 12);
    expect(r.answer).toBe('The driven shaft swings between 469.8 and 532.1 rev/min, twice in every turn.');
  });

  it('the cross in space: its two arms stay at right angles', () => {
    // Driving arm turns in the plane across shaft 1, driven arm in the plane across shaft 2.
    for (const alpha of [5, 20, 35, 45])
      for (let theta = 0; theta <= 360; theta += 7) {
        const phi = hookePoint(100, alpha, theta).driven * rad;
        const [t, a] = [theta * rad, alpha * rad];
        // Shaft 1 is the x axis, shaft 2 lies in the x–y plane at the angle a; at θ = 0 the driving arm lies in that plane.
        const arm1 = [0, Math.cos(t), Math.sin(t)];
        const arm2 = [Math.sin(phi) * Math.sin(a), -Math.sin(phi) * Math.cos(a), Math.cos(phi)];
        expect(arm1[0]! * arm2[0]! + arm1[1]! * arm2[1]! + arm1[2]! * arm2[2]!).toBeCloseTo(Math.cos(phi) * Math.sin(t) - Math.sin(phi) * Math.cos(t) * Math.cos(a), 10);
        expect(Math.cos(phi) * Math.sin(t) - Math.sin(phi) * Math.cos(t) * Math.cos(a)).toBeCloseTo(0, 10);
      }
  });

  it('speed and acceleration are the slopes of angle and speed', () => {
    const h = 1e-3;
    for (const alpha of [3, 18, 40])
      for (let theta = 1; theta < 360; theta += 13) {
        const [a, b, p] = [hookePoint(600, alpha, theta - h), hookePoint(600, alpha, theta + h), hookePoint(600, alpha, theta)];
        const w = 20 * Math.PI;
        expect((b.driven - a.driven) / (2 * h)).toBeCloseTo(p.ratio, 5);
        const slope = (((b.ratio - a.ratio) / (2 * h * rad)) * w * w);
        expect(Math.abs(slope - p.accel)).toBeLessThan(1e-4 * w * w);
      }
  });

  it('extremes, equal speeds, peak acceleration and lag agree with a fine scan', () => {
    for (const alpha of ['5', '20', '45']) {
      const r = run({ alpha });
      const all = Array.from({ length: 36001 }, (_, i) => ({ t: i / 100, ...hookePoint(500, Number(alpha), i / 100) }));
      expect(Math.max(...all.map((p) => p.ratio))).toBeCloseTo(r.maxRatio, 9);
      expect(Math.min(...all.map((p) => p.ratio))).toBeCloseTo(r.minRatio, 9);
      expect(Math.max(...all.map((p) => p.accel)) / r.peakAccel).toBeCloseTo(1, 5);
      expect(Math.max(...all.map((p) => p.driven - p.t))).toBeCloseTo(r.lag, 4);
      for (const at of [r.equalAt, 180 - r.equalAt, 180 + r.equalAt, 360 - r.equalAt]) expect(hookePoint(500, Number(alpha), at).ratio).toBeCloseTo(1, 9);
      expect(all[36000]!.driven).toBeCloseTo(360, 9);
    }
  });

  it('a second joint at the same angle, a quarter turn on, gives an even speed', () => {
    for (let theta = 0; theta < 360; theta += 11) {
      const first = hookePoint(300, 25, theta);
      // For the second joint the middle shaft drives, starting 90 degrees later.
      expect(first.ratio * hookePoint(300, 25, first.driven + 90).ratio).toBeCloseTo(1, 10);
    }
  });

  it('in line, and the text', () => {
    const r = run({ alpha: '0' });
    expect(r.answer).toBe('The shafts are in line, so both turn at 500 rev/min all the time.');
    expect(r.peakAccel).toBeCloseTo(0, 12);
    expect(r.lag).toBe(0);
    expect(run({ inertia: '2' }).lines[6]).toMatch(/With 2 kg·m² this takes a torque of [\d.]+ N·m/);
    expect(run({ theta: '90' }).lines[2]).toContain('Both shafts are level.');
    expect(run().lines[2]).toContain('ahead');
    expect(run({ theta: '150' }).lines[2]).toContain('behind');
  });

  it('mistakes', () => {
    expect(error({ rpm: '0' })).toBe('The speed must be 1 to 20000 rev/min.');
    expect(error({ alpha: '46' })).toBe('The angle between the shafts must be 0 to 45°.');
    expect(error({ theta: '' })).toBe('The angle turned must be 0 to 360°.');
    expect(error({ inertia: '-1' })).toBe('The moment of inertia must be 0 to 1000 kg·m².');
  });
});
