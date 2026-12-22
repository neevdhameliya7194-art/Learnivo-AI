import { describe, expect, it } from 'vitest';
import { earthK, parseEarth, solveEarth, type EarthState } from '../src/earthpress';

const base = { state: 'active' as EarthState, height: '6', phi: '30', gamma: '18', surcharge: '', water: '', gammaSat: '20' };
const run = (f: Partial<typeof base>) => {
  const p = parseEarth({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveEarth(p.values);
};
const error = (f: Partial<typeof base>) => parseEarth({ ...base, ...f }).error;

describe('Earth pressure on a wall', () => {
  it('dry sand, 6 m, φ = 30°: ½ × ⅓ × 18 × 36 = 108 kN/m at H/3', () => {
    const r = run({});
    expect(r.k).toBeCloseTo(1 / 3, 12);
    expect(r.thrust).toBeCloseTo(108, 10);
    expect(r.arm).toBeCloseTo(2, 12);
    expect(r.answer).toBe('The active thrust is 108 kN on each metre of wall, acting 2 m above the base.');
    expect(r.parts).toHaveLength(1);
  });

  it('the three coefficients: Ka·Kp = 1 and Ka < K0 < Kp', () => {
    for (let phi = 10; phi <= 50; phi += 5) {
      const [a, o, p] = [earthK('active', phi), earthK('rest', phi), earthK('passive', phi)];
      expect(a * p).toBeCloseTo(1, 12);
      expect(a < o && o < p).toBe(true);
      // The other textbook form: tan²(45° − φ/2)
      expect(a).toBeCloseTo(Math.tan(((45 - phi / 2) * Math.PI) / 180) ** 2, 12);
    }
    expect(run({ state: 'passive' }).thrust).toBeCloseTo(972, 9);
    expect(run({ state: 'rest' }).k).toBeCloseTo(0.5, 12);
  });

  it('water at the surface and a surface load, by hand', () => {
    const r = run({ water: '0', surcharge: '12' });
    // Load ⅓·12·6 = 24, soil ½·⅓·10.19·36 = 61.14, water ½·9.81·36 = 176.58
    expect(r.parts.map((p) => p.name)).toEqual(['the surface load', 'the soil under water', 'the water']);
    expect(r.thrust).toBeCloseTo(24 + 61.14 + 176.58, 8);
    expect(r.moment).toBeCloseTo(24 * 3 + (61.14 + 176.58) * 2, 8);
    expect(r.lines.at(-1)).toBe('With the same soil fully drained it would be 132 kN/m. That is why walls have weep holes.');
  });

  it('thrust and moment against adding thin strips, for random walls', () => {
    let seed = 13;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    for (let t = 0; t < 200; t++) {
      const H = rnd(1, 12);
      const gamma = rnd(14, 19);
      const input = { state: (['active', 'rest', 'passive'] as const)[t % 3]!, height: H, phi: rnd(20, 45), gamma, surcharge: t % 2 ? rnd(0, 50) : 0, water: t % 4 ? rnd(0, H * 0.95) : null, gammaSat: t % 4 ? rnd(gamma, 23) : gamma };
      const r = solveEarth(input);
      let [f, m, stress, u] = [0, 0, input.surcharge, 0];
      const n = 20000;
      const dz = H / n;
      for (let i = 0; i < n; i++) {
        const under = input.water !== null && (i + 0.5) * dz > input.water;
        const dv = (under ? input.gammaSat - 9.81 : gamma) * dz;
        const du = under ? 9.81 * dz : 0;
        const p = r.k * (stress + dv / 2) + u + du / 2;
        f += p * dz;
        m += p * dz * (H - (i + 0.5) * dz);
        stress += dv;
        u += du;
      }
      expect(Math.abs(f / r.thrust - 1)).toBeLessThan(1e-3);
      expect(Math.abs(m / r.moment - 1)).toBeLessThan(1e-3);
      expect(r.arm).toBeGreaterThan(H / 3 - H * 0.08);
      expect(r.arm).toBeLessThan(H / 2 + 1e-9);
    }
  });

  it('explains every mistake', () => {
    expect(error({ height: '40' })).toBe('The wall must be 0.5 to 30 m high.');
    expect(error({ phi: '5' })).toBe('The friction angle must be 10° to 50°.');
    expect(error({ gamma: '' })).toBe('The unit weight must be 10 to 25 kN/m³.');
    expect(error({ surcharge: '-1' })).toBe('The surface load must be 0 to 500 kPa.');
    expect(error({ water: '6' })).toBe('The water table must be 0 or more and less than 6 m deep. Leave it empty for dry soil.');
    expect(error({ water: '2', gammaSat: '17' })).toBe('The saturated unit weight must be from 18 to 26 kN/m³.');
  });
});
