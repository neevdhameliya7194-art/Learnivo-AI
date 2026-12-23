import { describe, expect, it } from 'vitest';
import { cordicGain, cordicNum, parseCordic, solveCordic } from '../src/cordic';

const base = { mode: 'rotate', angle: '30', x: '3', y: '4', steps: '8' };
const run = (f: Partial<typeof base>) => {
  const p = parseCordic({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveCordic(p.values);
};

describe('CORDIC', () => {
  it('has the textbook gain and turning angles', () => {
    expect(cordicGain(16)).toBeCloseTo(0.607252935, 8);
    expect(1 / cordicGain(16)).toBeCloseTo(1.646760258, 8);
    expect(run({}).rows.slice(1, 5).map((r) => Number(r.turn.toFixed(3)))).toEqual([45, 26.565, 14.036, 7.125]);
  });

  it('turns 30° as + − + −', () => {
    const r = run({ steps: '4' });
    expect(r.rows.slice(1).map((x) => x.d)).toEqual([1, -1, 1, -1]);
    expect(r.rows.at(-1)!.z).toBeCloseTo(30 - 45 + 26.565051 - 14.036243 + 7.125016, 5);
  });

  it('agrees with real rotations and stays inside the error bound (2,000 random angles)', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 2000; t++) {
      const angle = Math.round((rnd() * 180 - 90) * 1000) / 1000;
      const steps = 1 + Math.floor(rnd() * 16);
      const r = run({ angle: String(angle), steps: String(steps) });
      const z = r.rows.at(-1)!.z;
      expect(Math.abs(z)).toBeLessThanOrEqual(r.bound + 1e-9);
      // The result is exactly the unit vector at the angle that was really turned.
      const a = ((angle - z) * Math.PI) / 180;
      expect(r.first).toBeCloseTo(Math.cos(a), 10);
      expect(r.second).toBeCloseTo(Math.sin(a), 10);
    }
  });

  it('finds length and angle of a vector (2,000 random vectors)', () => {
    let seed = 4;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 2000; t++) {
      const x = Math.round((0.01 + rnd() * 100) * 100) / 100;
      const y = Math.round((rnd() * 200 - 100) * 100) / 100;
      const r = run({ mode: 'vector', x: String(x), y: String(y), steps: String(1 + Math.floor(rnd() * 16)) });
      const off = Math.abs(r.second - (Math.atan2(y, x) * 180) / Math.PI);
      expect(off).toBeLessThanOrEqual(r.bound + 1e-9);
      expect(r.first).toBeCloseTo(Math.hypot(x, y) * Math.cos((off * Math.PI) / 180), 8);
    }
    expect(run({ mode: 'vector', steps: '16' }).answer).toBe('After 16 steps: length ≈ 5 and angle ≈ 53.129094°.');
  });

  it('edges and text', () => {
    expect(run({ angle: '0', steps: '1' }).rows[1]!.d).toBe(1);
    expect(run({ angle: '−90', steps: '16' }).second).toBeCloseTo(-1, 6);
    expect(cordicNum(-0.0000001)).toBe('0');
    expect(cordicNum(-1.5)).toBe('−1.5');
  });

  it('clear mistakes', () => {
    const e = (f: Partial<typeof base>) => parseCordic({ ...base, ...f }).error;
    expect(e({ steps: '17' })).toBe('The number of steps must be a whole number from 1 to 16.');
    expect(e({ steps: '' })).toBe('The number of steps must be a whole number from 1 to 16.');
    expect(e({ angle: '91' })).toBe('The angle must be −90° to 90°. Bring a larger one into this range with symmetry first.');
    expect(e({ mode: 'vector', x: '0' })).toBe('x must be above 0 and at most 1000. A vector on the left side is mirrored first.');
    expect(e({ mode: 'vector', y: 'up' })).toBe('y must be −1000 to 1000.');
  });
});
