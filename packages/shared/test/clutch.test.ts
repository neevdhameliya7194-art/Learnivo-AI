import { describe, expect, it } from 'vitest';
import { parseClutch, solveClutch } from '../src/clutch';

const run = (...a: Parameters<typeof parseClutch>) => {
  const p = parseClutch(...a);
  if (!p.values) throw new Error(p.error);
  return solveClutch(p.values);
};

/** Torque (N·m) and axial force (N) by summing thin rings, a different route to the same answer. */
function byRings(R: number, r: number, mu: number, n: number, alphaDeg: number, p: (x: number) => number) {
  const steps = 20000;
  const h = (R - r) / steps;
  const sinA = Math.sin((alphaDeg * Math.PI) / 180);
  let w = 0;
  let t = 0;
  for (let i = 0; i < steps; i++) {
    const x = r + (i + 0.5) * h;
    // Normal force on a ring of the cone face is p·2πx·dx/sin α; its axial part is p·2πx·dx.
    const normal = (p(x) * 2 * Math.PI * x * h) / sinA;
    w += normal * sinA;
    t += mu * normal * x;
  }
  return { w, t: (n * t) / 1000 };
}

describe('Friction clutches', () => {
  it('textbook single plate, both sides working: 300/200 mm, pmax 0.1 N/mm² under uniform wear, 2500 rpm', () => {
    // C = 0.1 × 100 = 10 N/mm, so W = 2π × 10 × 50.
    const w = 2 * Math.PI * 10 * 50;
    const r = run('300', '200', String(w), '0.3', '2', '90', '2500');
    expect(r.wear.pMax).toBeCloseTo(0.1, 12);
    expect(r.wear.torque).toBeCloseTo(235.62, 2);
    expect(r.wear.power).toBeCloseTo(61.685, 2);
    expect(r.wear.radius).toBe(125);
    expect(r.pressure.radius).toBeCloseTo(126.667, 3);
  });

  it('example plate clutch: exact lines and answer', () => {
    const r = run('300', '200', '4000', '0.3', '2', '90', '1500');
    expect(r.answer).toBe('Uniform wear: T = 300 N·m, 47.12 kW; uniform pressure: T = 304 N·m, 47.75 kW.');
    expect(r.lines[1]).toBe('Uniform pressure (new clutch): p = W/π(R² − r²) = 4000/π(150² − 100²) = 0.1019 N/mm²');
    expect(r.lines[3]).toBe('Uniform wear (worn clutch): p·r = C = W/2π(R − r) = 12.73 N/mm; largest pressure at the inner edge C/r = 0.1273 N/mm², least at the outer edge C/R = 0.08488 N/mm²');
    expect(r.lines[6]).toBe('Uniform pressure gives 1.333% more torque; designers use uniform wear because it is the safer (lower) value for a clutch in service');
  });

  it('cone clutch divides by sin α and reports the face width', () => {
    const plate = run('320', '280', '1000', '0.25', '1', '90', '1000');
    const cone = run('320', '280', '1000', '0.25', '1', '12.5', '1000');
    const s = Math.sin((12.5 * Math.PI) / 180);
    expect(cone.wear.torque).toBeCloseTo(plate.wear.torque / s, 10);
    expect(cone.pressure.torque).toBeCloseTo(plate.pressure.torque / s, 10);
    expect(cone.face).toBeCloseTo(20 / s, 10);
    expect(cone.lines[0]).toContain('semi-cone angle 12.5°');
    expect(plate.lines[0]).toBe('R = 160 mm, r = 140 mm, 1 pair of contact surfaces');
  });

  it('agrees with ring-by-ring sums; uniform pressure never gives less torque; torque scales with n', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 120; t++) {
      const dOut = 60 + Math.floor(rnd() * 600);
      const dIn = 10 + Math.floor(rnd() * (dOut - 20));
      const w = 100 + Math.floor(rnd() * 20000);
      const mu = 0.1 + Math.round(rnd() * 40) / 100;
      const n = 1 + Math.floor(rnd() * 8);
      const alpha = t % 3 === 0 ? 90 : 8 + Math.floor(rnd() * 70);
      const r = run(String(dOut), String(dIn), String(w), String(mu), String(n), String(alpha), '1000');
      const R = dOut / 2;
      const ri = dIn / 2;
      const u = byRings(R, ri, mu, n, alpha, () => r.pressure.pMax);
      const v = byRings(R, ri, mu, n, alpha, (x) => r.c / x);
      expect(u.w / w).toBeCloseTo(1, 6);
      expect(v.w / w).toBeCloseTo(1, 6);
      expect(u.t / r.pressure.torque).toBeCloseTo(1, 6);
      expect(v.t / r.wear.torque).toBeCloseTo(1, 6);
      expect(r.ratio).toBeGreaterThanOrEqual(1);
      expect(r.wear.pMax).toBeGreaterThan(r.wear.pMin);
      const one = run(String(dOut), String(dIn), String(w), String(mu), '1', String(alpha), '1000');
      expect(r.wear.torque).toBeCloseTo(one.wear.torque * n, 9);
    }
  });

  it('thin ring: both theories agree as r approaches R; speed 0 gives no power', () => {
    const r = run('300', '299', '1000', '0.3', '1', '90', '0');
    expect(r.ratio).toBeCloseTo(1, 5);
    expect(r.wear.power).toBe(0);
    expect(r.lines[5]).toBe('Speed 0: no power is transmitted, but the torques above still hold when the clutch starts to slip.');
    expect(r.answer).toBe('Uniform wear: T = 44.92 N·m; uniform pressure: T = 44.93 N·m.');
  });

  it('clear mistakes', () => {
    expect(parseClutch('', '200', '4000', '0.3', '2', '90', '1500').error).toBe('Enter the outer diameter (mm) as a number.');
    expect(parseClutch('300', '200', '0', '0.3', '2', '90', '1500').error).toBe('Keep the axial force (N) between 1 and 10000000.');
    expect(parseClutch('300', '200', '4000', '2', '2', '90', '1500').error).toBe('Keep the coefficient of friction μ between 0.01 and 1.');
    expect(parseClutch('300', '200', '4000', '0.3', '2.5', '90', '1500').error).toBe('The number of contact surfaces must be a whole number.');
    expect(parseClutch('300', '200', '4000', '0.3', '0', '90', '1500').error).toBe('Keep the number of contact surfaces between 1 and 40.');
    expect(parseClutch('300', '200', '4000', '0.3', '2', '100', '1500').error).toBe('Keep the semi-cone angle (degrees) between 5 and 90.');
    expect(parseClutch('300', '200', '4000', '0.3', '2', '90', 'x').error).toBe('Enter the speed (rpm) as a number.');
    expect(parseClutch('200', '300', '4000', '0.3', '2', '90', '1500').error).toBe('The inner diameter must be smaller than the outer diameter.');
    expect(parseClutch('300', '0', '4000', '0.3', '2', '90', '1500').error).toBe('Give an inner diameter above 0: under uniform wear the pressure at the centre would be infinite.');
  });
});
