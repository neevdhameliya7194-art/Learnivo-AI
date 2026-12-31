import { describe, expect, it } from 'vitest';
import { TRANSMISS_EXAMPLES, parseTransmiss, solveTransmiss, transmissRatio, type TransmissFields } from '../src/transmiss';

const base = TRANSMISS_EXAMPLES[0]!.fields;
const run = (f: Partial<TransmissFields> = {}) => {
  const p = parseTransmiss({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveTransmiss(p.values);
};

describe('Vibration isolation', () => {
  it('worked by hand: ωn = 40 rad/s, r = 3.927', () => {
    const r = run();
    expect(r.natural).toBeCloseTo(40, 10);
    expect(r.ratio).toBeCloseTo(3.92699, 5);
    // √(1 + 0.6169) / √(14.4212² + 0.6169) = 1.27157 / 14.4426
    expect(r.tr).toBeCloseTo(0.088043, 5);
    expect(r.sink).toBeCloseTo(6.13125, 5);
  });

  it('every damping gives 1 at √2, more damping hurts above it and helps below', () => {
    for (const z of [0, 0.1, 0.4, 1]) expect(transmissRatio(Math.SQRT2, z)).toBeCloseTo(1, 12);
    for (const r of [1.6, 2, 5]) expect(transmissRatio(r, 0.5)).toBeGreaterThan(transmissRatio(r, 0.1));
    for (const r of [0.5, 1, 1.3]) expect(transmissRatio(r, 0.5)).toBeLessThan(transmissRatio(r, 0.1));
    expect(transmissRatio(1, 0)).toBe(Infinity);
    expect(transmissRatio(3, 0)).toBeCloseTo(1 / 8, 12);
  });

  it('agrees with stepping the equation of motion through time', () => {
    for (const [ratio, z] of [[0.6, 0.2], [1, 0.3], [2.5, 0.15], [4, 0.5]] as const) {
      // x″ + 2ζx′ + x = sin(ratio·t) with ωn = 1; force on the floor is 2ζx′ + x.
      const acc = (t: number, x: number, v: number) => Math.sin(ratio * t) - 2 * z * v - x;
      let [t, x, v, peak] = [0, 0, 0, 0];
      const h = 0.002;
      const end = 60 / z;
      while (t < end) {
        const [k1, l1] = [v, acc(t, x, v)];
        const [k2, l2] = [v + (h / 2) * l1, acc(t + h / 2, x + (h / 2) * k1, v + (h / 2) * l1)];
        const [k3, l3] = [v + (h / 2) * l2, acc(t + h / 2, x + (h / 2) * k2, v + (h / 2) * l2)];
        const [k4, l4] = [v + h * l3, acc(t + h, x + h * k3, v + h * l3)];
        x += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
        v += (h / 6) * (l1 + 2 * l2 + 2 * l3 + l4);
        t += h;
        if (t > end - (2 * Math.PI) / ratio - 0.1) peak = Math.max(peak, Math.abs(2 * z * v + x));
      }
      expect(peak).toBeCloseTo(transmissRatio(ratio, z), 3);
    }
  });

  it('the stiffness for the target really gives the target', () => {
    for (const zeta of ['0', '0.05', '0.3', '1'])
      for (const target of ['1', '5', '25', '90']) {
        const a = run({ zeta, target });
        const b = solveTransmiss({ ...a.input, stiffness: a.needStiffness });
        expect(b.tr).toBeCloseTo(Number(target) / 100, 9);
        expect(b.ratio).toBeGreaterThan(Math.SQRT2);
      }
  });

  it('zones', () => {
    expect(TRANSMISS_EXAMPLES.map((e) => run(e.fields).zone)).toEqual(['isolates', 'worse', 'resonance']);
    // k/m = ω²/2 puts the machine exactly on the edge.
    const r = run();
    expect(solveTransmiss({ ...r.input, stiffness: (200 * r.omega ** 2) / 2000 }).answer).toContain('The springs change nothing here.');
    expect(solveTransmiss({ ...r.input, zeta: 0, mass: 1, stiffness: r.omega ** 2 / 1000 }).zone).toBe('resonance');
  });

  it('clear mistakes', () => {
    expect(parseTransmiss({ ...base, mass: '0' }).error).toBe('The mass must be a number from 1 to 50000 kg.');
    expect(parseTransmiss({ ...base, zeta: '2' }).error).toBe('The damping ratio must be a number from 0 to 1.');
    expect(parseTransmiss({ ...base, speed: '' }).error).toBe('The speed must be a number from 30 to 30000 rev/min.');
    expect(parseTransmiss({ ...base, target: '100' }).error).toBe('The target must be a number from 1 to 90 %.');
  });
});
