import { describe, expect, it } from 'vitest';
import { parseTorsion, showEng, solveTorsion, type ShaftDrive, type ShaftShape } from '../src/torsion';

const base = { outer: '50', inner: '30', length: '2', modulus: '80', torque: '1000', power: '75', speed: '300' };
const run = (shape: ShaftShape, drive: ShaftDrive, over: Partial<typeof base> = {}) => solveTorsion(parseTorsion(shape, drive, { ...base, ...over }).input!);
const line = (r: ReturnType<typeof run>, id: string) => r.lines.find((l) => l.id === id)!.text;

describe('torsion of circular shafts', () => {
  it('a solid 50 mm shaft under 1000 N·m', () => {
    const r = run('solid', 'torque');
    expect(r.j).toBeCloseTo((Math.PI * 50 ** 4) / 32, 6);
    // τ = 16T/(πD³)
    expect(r.tauMax).toBeCloseTo((16 * 1000 * 1000) / (Math.PI * 50 ** 3), 9);
    expect(line(r, 'j')).toBe('Polar moment of area J = πD⁴/32 = π × 50⁴/32 = 6.1359 × 10⁵ mm⁴');
    expect(line(r, 'tau')).toBe('Largest shear stress τmax = T(D/2)/J = (1000 × 10³ N·mm × 25 mm)/(6.1359 × 10⁵ mm⁴) = 40.744 MPa, at the outer surface');
    expect(line(r, 'theta')).toBe('Angle of twist θ = TL/(GJ) = (1000 × 10³ × 2 × 10³)/(80 × 10³ × 6.1359 × 10⁵) = 0.040744 rad = 2.3344°');
    expect(r.answerText).toBe('τmax = 40.744 MPa, twist = 2.3344°');
    expect(r.lines.map((l) => l.id)).toEqual(['j', 'tau', 'theta', 'stiffness']);
  });
  it('a hollow shaft, with the comparison', () => {
    const r = run('hollow', 'torque');
    expect(r.j).toBeCloseTo((Math.PI * (50 ** 4 - 30 ** 4)) / 32, 6);
    expect(line(r, 'j')).toBe('Polar moment of area J = π(D⁴ − d⁴)/32 = π × (50⁴ − 30⁴)/32 = 5.3407 × 10⁵ mm⁴');
    expect(line(r, 'inner')).toBe('At the inner surface τ = τmax × d/D = 46.81 × 30/50 = 28.086 MPa');
    expect(line(r, 'compare')).toBe('Against a solid shaft of the same outer diameter: it keeps 1 − (d/D)⁴ = 87.04% of the strength and stiffness with 1 − (d/D)² = 64% of the material.');
  });
  it('torque from power and speed', () => {
    const r = run('solid', 'power');
    expect(r.torque).toBeCloseTo(75000 / ((2 * Math.PI * 300) / 60), 9);
    expect(line(r, 't')).toBe('Power P = 2πNT/60, so T = 60P/(2πN) = 60 × 75000/(2π × 300) = 2387.3 N·m');
    expect(r.lines.map((l) => l.id)).toEqual(['j', 't', 'tau', 'theta', 'stiffness']);
  });
  it('reading mistakes and number display', () => {
    const p = (shape: ShaftShape, drive: ShaftDrive, over: Partial<typeof base>) => parseTorsion(shape, drive, { ...base, ...over }).error;
    expect(p('solid', 'torque', { outer: '' })).toBe('Type the outer diameter in mm as a positive number, like 50.');
    expect(p('solid', 'torque', { outer: '-5' })).toContain('outer diameter');
    expect(p('hollow', 'torque', { inner: '50' })).toBe('The inner diameter (50 mm) must be smaller than the outer diameter (50 mm).');
    expect(p('hollow', 'torque', { inner: 'x' })).toContain('inner diameter');
    expect(p('solid', 'torque', { inner: 'x' })).toBeUndefined();
    expect(p('solid', 'torque', { length: '0' })).toContain('the length in m');
    expect(p('solid', 'torque', { modulus: '' })).toContain('like 80 for steel');
    expect(p('solid', 'torque', { torque: '' })).toContain('the torque in N·m');
    expect(p('solid', 'torque', { power: '' })).toBeUndefined();
    expect(p('solid', 'power', { power: '' })).toContain('the power in kW');
    expect(p('solid', 'power', { speed: '0' })).toContain('the speed in rev/min');
    expect(p('solid', 'torque', { outer: '6000' })).toBe('Use the outer diameter in mm of at most 5,000.');
    expect(showEng(0)).toBe('0');
    expect(showEng(99999.6)).toBe('1 × 10⁵');
    expect(showEng(123456)).toBe('1.2346 × 10⁵');
    expect(showEng(0.00012345)).toBe('1.2345 × 10⁻⁴');
    expect(showEng(-12.5)).toBe('−12.5');
    expect(showEng(1e12)).toBe('1 × 10¹²');
  });
  it('random shafts obey T/J = τ/r = Gθ/L and scale as they should', () => {
    let seed = 71;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const D = 10 + Math.floor(rnd() * 200);
      const d = Math.floor(rnd() * (D - 1)) || 1;
      const L = 0.5 + Math.floor(rnd() * 50) / 10;
      const G = 20 + Math.floor(rnd() * 80);
      const T = 10 + Math.floor(rnd() * 5000);
      const text = { outer: String(D), inner: String(d), length: String(L), modulus: String(G), torque: String(T), power: '', speed: '' };
      const hollow = solveTorsion(parseTorsion('hollow', 'torque', text).input!);
      const solid = solveTorsion(parseTorsion('solid', 'torque', text).input!);
      for (const r of [hollow, solid]) {
        // In consistent units (N, mm): T/J = τ/r = Gθ/L.
        const lhs = (T * 1000) / r.j;
        expect(r.tauMax / (D / 2)).toBeCloseTo(lhs, 9);
        expect((G * 1000 * r.theta) / (L * 1000)).toBeCloseTo(lhs, 9);
        expect(r.thetaDeg).toBeCloseTo((r.theta * 180) / Math.PI, 12);
      }
      // A hollow shaft is weaker and twists more than the solid one of the same outer diameter.
      expect(hollow.tauMax).toBeGreaterThan(solid.tauMax);
      expect(hollow.theta).toBeGreaterThan(solid.theta);
      // Doubling the torque doubles stress and twist; doubling the length doubles only the twist.
      const twice = solveTorsion(parseTorsion('solid', 'torque', { ...text, torque: String(2 * T), length: String(2 * L) }).input!);
      expect(twice.tauMax).toBeCloseTo(2 * solid.tauMax, 9);
      expect(twice.theta).toBeCloseTo(4 * solid.theta, 9);
      // Power route: the torque found from P and N gives the same power back.
      const N = 60 + Math.floor(rnd() * 3000);
      const P = 1 + Math.floor(rnd() * 500);
      const viaPower = solveTorsion(parseTorsion('solid', 'power', { ...text, power: String(P), speed: String(N) }).input!);
      expect((2 * Math.PI * N * viaPower.torque) / 60 / 1000).toBeCloseTo(P, 9);
    }
  });
});
