import { describe, expect, it } from 'vitest';
import { camLaw, camPoint, parseCam, solveCam, type CamLaw } from '../src/cam';

const run = (...a: Parameters<typeof parseCam>) => {
  const p = parseCam(...a);
  if (!p.values) throw new Error(p.error);
  return solveCam(p.values);
};

const LAWS: CamLaw[] = ['uniform', 'shm', 'uaccel', 'cycloidal'];

describe('Cams and followers', () => {
  it('textbook SHM rise: 40 mm over 120° at 300 rpm', () => {
    const r = run('40', '50', '120', '60', '90', 'shm', 'shm', '300', '60');
    expect(r.omega).toBeCloseTo(31.4159, 4);
    // vmax = πhω / 2β, amax = π²hω² / 2β²
    expect(r.risePeak.vMax).toBeCloseTo(0.9425, 4);
    expect(r.risePeak.aMax).toBeCloseTo(44.413, 2);
    // Half-way through an SHM rise: s = h/2 and the speed is the largest, acceleration 0.
    expect(r.at.s).toBeCloseTo(20, 9);
    expect(r.at.v).toBeCloseTo(0.9425, 4);
    expect(Math.abs(r.at.a)).toBeLessThan(1e-9);
    expect(r.innerDwell).toBe(90);
    expect(r.answer).toBe('At θ = 60° (rise) the follower is lifted 20 mm of 40 mm, moving at 0.9425 m/s.');
    expect(r.lines[0]).toBe('ω = 2πN ÷ 60 = 2π × 300 ÷ 60 = 31.42 rad/s');
    expect(r.lines[2]).toBe('Rise (β = 120° = 2.094 rad): largest speed = πhω ÷ 2β = 0.9425 m/s; largest acceleration π²hω² ÷ 2β² = 44.41 m/s²');
    expect(r.lines[5]).toBe('Knife-edge follower: cam radius at θ = rb + s = 50 + 20 = 70 mm');
  });

  it('uniform acceleration, cycloidal and uniform velocity peaks match their formulas', () => {
    const w = (2 * Math.PI * 240) / 60;
    const b = Math.PI / 2;
    const ua = run('25', '40', '90', '90', '90', 'uaccel', 'cycloidal', '240', '30');
    expect(ua.risePeak.vMax).toBeCloseTo((2 * 25 * w) / b / 1000, 9);
    expect(ua.risePeak.aMax).toBeCloseTo((4 * 25 * w * w) / (b * b) / 1000, 9);
    expect(ua.returnPeak.aMax).toBeCloseTo((2 * Math.PI * 25 * w * w) / (b * b) / 1000, 9);
    // θ = 30° is u = 1/3 of the rise: s = 2h u².
    expect(ua.at.s).toBeCloseTo(2 * 25 / 9, 9);
    const uv = run('20', '30', '120', '60', '120', 'uniform', 'uniform', '100', '200');
    expect(uv.risePeak.aMax).toBe(Infinity);
    expect(uv.lines[2]).toContain('largest acceleration in theory infinite at the start and end');
    // θ = 200° is 20° into a 120° uniform return.
    expect(uv.at.phase).toBe('return');
    expect(uv.at.s).toBeCloseTo(20 - 20 / 6, 9);
    expect(uv.at.v).toBeLessThan(0);
  });

  it('every law starts at 0, ends at h, is continuous, and its peaks equal the sampled maxima', () => {
    for (const law of LAWS) {
      const h = 17;
      const beta = 1.3;
      expect(camLaw(law, h, beta, 0).s).toBeCloseTo(0, 12);
      expect(camLaw(law, h, beta, 1).s).toBeCloseTo(h, 12);
      let prev = 0;
      for (let i = 1; i <= 2000; i++) {
        const u = i / 2000;
        const k = camLaw(law, h, beta, u);
        expect(k.s).toBeGreaterThanOrEqual(prev - 1e-12);
        expect(k.s - prev).toBeLessThan(0.05);
        // ds/dθ matches a central difference of s.
        if (i < 1999 && !(law === 'uaccel' && Math.abs(u - 0.5) < 0.002)) {
          const du = 1e-6;
          const num = (camLaw(law, h, beta, u + du).s - camLaw(law, h, beta, u - du).s) / (2 * du * beta);
          expect(k.ds).toBeCloseTo(num, 4);
        }
        prev = k.s;
      }
      const r = solveCam({ h: 30, rb: 40, rise: 100, dwell: 20, ret: 140, riseLaw: law, returnLaw: law, rpm: 500, theta: 0 });
      let vRise = 0;
      let aRise = 0;
      for (let t = 0; t < 100; t += 0.05) {
        const p = camPoint(r.input, r.omega, t);
        vRise = Math.max(vRise, Math.abs(p.v));
        aRise = Math.max(aRise, Math.abs(p.a));
      }
      expect(vRise).toBeCloseTo(r.risePeak.vMax, 3);
      if (law !== 'uniform') expect(aRise).toBeCloseTo(r.risePeak.aMax, 1);
    }
  });

  it('the curve covers a full turn and returns to the base circle', () => {
    const r = run('40', '50', '120', '60', '90', 'shm', 'cycloidal', '300', '360');
    expect(r.curve).toHaveLength(181);
    expect(r.curve[0]!.s).toBe(0);
    expect(r.curve[60]!.s).toBeCloseTo(40, 9);
    expect(r.curve[80]!.phase).toBe('outer dwell');
    expect(r.curve[135]!.s).toBeCloseTo(0, 9);
    expect(r.curve[135]!.phase).toBe('inner dwell');
    expect(r.at.s).toBe(0);
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseCam>) => parseCam(...a).error;
    expect(e('0', '50', '120', '60', '90', 'shm', 'shm', '300', '0')).toBe('Type the lift h in mm (above 0, up to 500).');
    expect(e('40', 'x', '120', '60', '90', 'shm', 'shm', '300', '0')).toBe('Type the base circle radius in mm (above 0, up to 1000).');
    expect(e('40', '50', '0', '60', '90', 'shm', 'shm', '300', '0')).toBe('The rise angle must be a number of degrees above 0.');
    expect(e('40', '50', '120', '−5', '90', 'shm', 'shm', '300', '0')).toBe('The outer dwell must be 0° or more.');
    expect(e('40', '50', '120', '60', '', 'shm', 'shm', '300', '0')).toBe('The return angle must be a number of degrees above 0.');
    expect(e('40', '50', '200', '60', '140', 'shm', 'shm', '300', '0')).toBe('Rise + dwell + return is 400°, more than one turn (360°).');
    expect(e('40', '50', '120', '60', '90', 'shm', 'shm', '0', '0')).toBe('Type the cam speed in rpm (above 0, up to 10000).');
    expect(e('40', '50', '120', '60', '90', 'shm', 'shm', '300', '400')).toBe('The cam angle θ must be from 0° to 360°.');
  });
});
