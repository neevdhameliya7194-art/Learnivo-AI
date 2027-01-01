import { describe, expect, it } from 'vitest';
import { GYRO_EXAMPLES, fmtGyro, gyroCoupleText, gyroCross, gyroForceText, parseGyro, solveGyro, type GyroVec } from '../src/gyro';

const base = GYRO_EXAMPLES[0];
type Text = Parameters<typeof parseGyro>[0];
const run = (o: Partial<Text> = {}) => {
  const p = parseGyro({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveGyro(p.values);
};

describe('Gyroscopic couple', () => {
  it('ship turbine: I, ω and C = I·ω·ωp', () => {
    const r = run();
    expect(r.inertia).toBeCloseTo(2880, 9);
    expect(r.omega).toBeCloseTo(188.4956, 4);
    expect(r.couple).toBeCloseTo(2880 * 188.495559 * 0.1, 2);
    expect(r.bearing).toBeCloseTo(r.couple / 4, 9);
    expect(r.answer).toBe('The gyroscopic couple is 54.29 kN·m, and its reaction lifts the nose. Each bearing carries an extra 13.57 kN.');
  });

  it('gives the textbook directions for a rotor clockwise from behind, and the opposite for the other spin', () => {
    const want = { left: ['nose up', 'nose down'], right: ['nose down', 'nose up'], up: ['nose right', 'nose left'], down: ['nose left', 'nose right'], roll: ['none', 'none'] } as const;
    for (const move of ['left', 'right', 'up', 'down', 'roll'] as const) {
      expect(run({ move, spin: 'cw' }).effect).toBe(want[move][0]);
      expect(run({ move, spin: 'ccw' }).effect).toBe(want[move][1]);
    }
  });

  it('agrees with the rate of change of angular momentum when the axis is really turned', () => {
    // Rotate H through a small angle about the turning axis (Rodrigues) and difference it.
    for (const move of ['left', 'right', 'up', 'down'] as const)
      for (const spin of ['cw', 'ccw'] as const) {
        const r = run({ move, spin });
        const dt = 1e-5;
        const a = r.input.rate * dt;
        const h = r.spinAxis.map((v) => v * r.momentum) as GyroVec;
        const cr = gyroCross(r.turnAxis, h);
        const dot = h.reduce((s, v, i) => s + v * r.turnAxis[i]!, 0);
        const turned = h.map((v, i) => v * Math.cos(a) + cr[i]! * Math.sin(a) + r.turnAxis[i]! * dot * (1 - Math.cos(a)));
        const torque = turned.map((v, i) => (v - h[i]!) / dt);
        // The rotor needs this torque; the body feels the opposite one.
        torque.forEach((v, i) => expect(-v / r.couple).toBeCloseTo(r.reaction[i]!, 4));
      }
  });

  it('rolling gives no couple', () => {
    const r = run({ move: 'roll' });
    expect(r).toMatchObject({ couple: 0, bearing: 0, reaction: [0, 0, 0] });
    expect(r.answer).toContain('There is no gyroscopic couple');
  });

  it('formats units', () => {
    expect(fmtGyro(-1.23456)).toBe('−1.235');
    expect(fmtGyro(0)).toBe('0');
    expect(gyroCoupleText(500)).toBe('500 N·m');
    expect(gyroForceText(999)).toBe('999 N');
    expect(gyroForceText(1500)).toBe('1.5 kN');
  });

  it('clear mistakes', () => {
    const err = (o: Partial<Text>) => parseGyro({ ...base, ...o }).error;
    expect(err({ mass: '0' })).toBe('The rotor mass is a number of kg above 0, up to 1000000.');
    expect(err({ k: 'x' })).toBe('The radius of gyration is a number of metres above 0, up to 50.');
    expect(err({ rpm: '-5' })).toBe('The rotor speed is a number of rev/min above 0, up to 100000.');
    expect(err({ rate: '' })).toBe('The turning rate is a number of rad/s above 0, up to 20. In a curve it is speed ÷ radius.');
    expect(err({ span: '201' })).toBe('The bearing distance is a number of metres above 0, up to 200.');
  });
});
