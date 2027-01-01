import { describe, expect, it } from 'vitest';
import { parseRivet, solveRivet } from '../src/rivet';

const run = (...a: Parameters<typeof parseRivet>) => {
  const p = parseRivet(...a);
  if (!p.values) throw new Error(p.error);
  return solveRivet(p.values);
};

describe('Riveted joints', () => {
  it('textbook double riveted lap joint: 15 mm plates, 25 mm rivets, 75 mm pitch, ultimate 400/320/640 MPa', () => {
    const r = run('15', '25', '75', '2', '1', '400', '320', '640');
    expect(r.tearing).toBe(300000);
    expect(r.shearing).toBeCloseTo(314159.27, 1);
    expect(r.crushing).toBe(480000);
    expect(r.solid).toBe(450000);
    expect(r.strength).toBe(300000);
    expect(r.modes).toEqual(['tearing']);
    expect(r.efficiency).toBeCloseTo(66.667, 3);
    expect(r.answer).toBe('Strength 300 kN per pitch (tearing); efficiency 66.67%.');
    expect(r.lines[2]).toBe('Shearing of the rivets: Ps = n × 1 × (π/4)d²·τ = 2 × 1 × 490.9 × 320 = 314.2 kN');
    expect(r.lines[7]).toBe("Unwin's rule for a plate over 8 mm: d = 6√t = 6√15 = 23.24 mm");
  });

  it('shearing and crushing can govern; double shear doubles the rivet strength', () => {
    const s = run('8', '17', '45', '1', '1', '100', '80', '160');
    expect(s.answer).toBe('Strength 18.16 kN per pitch (shearing); efficiency 50.44%.');
    const c = run('12', '20', '80', '2', '2', '100', '80', '120');
    expect(c.answer).toBe('Strength 57.6 kN per pitch (crushing); efficiency 60%.');
    expect(c.lines[0]).toBe('One pitch length p = 80 mm of plate t = 12 mm thick holds 2 rivets of diameter d = 20 mm, each in double shear');
    const single = run('12', '20', '80', '2', '1', '100', '80', '120');
    expect(c.shearing).toBeCloseTo(2 * single.shearing, 9);
    const ibr = run('12', '20', '80', '2', '1.875', '100', '80', '120');
    expect(ibr.shearing).toBeCloseTo(1.875 * single.shearing, 9);
    expect(ibr.lines[0]).toContain('1.875 × single (Indian Boiler Regulations)');
  });

  it('reports ties between modes', () => {
    // Pt = (50 − 20)·6·120 = 21600, Pc = 20·6·180 = 21600.
    const r = run('6', '20', '50', '1', '1', '120', '90', '180');
    expect(r.modes).toEqual(['tearing', 'crushing']);
    expect(r.answer).toBe('Strength 21.6 kN per pitch (tearing and crushing together); efficiency 60%.');
  });

  it('at the balanced pitch tearing equals the weaker of the other two; random joints agree with a brute-force check', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 200; i++) {
      const t = 4 + Math.floor(rnd() * 30);
      const d = 10 + Math.floor(rnd() * 30);
      const p = d + 5 + Math.floor(rnd() * 120);
      const n = 1 + Math.floor(rnd() * 4);
      const k = [1, 2, 1.875][i % 3]!;
      const st = 60 + Math.floor(rnd() * 400);
      const ta = 50 + Math.floor(rnd() * 300);
      const sc = 100 + Math.floor(rnd() * 600);
      const r = run(String(t), String(d), String(p), String(n), String(k), String(st), String(ta), String(sc));
      // Brute force: each rivet's shear area times planes, summed rivet by rivet.
      let ps = 0;
      for (let j = 0; j < n; j++) ps += k * Math.PI * (d / 2) ** 2 * ta;
      expect(r.shearing / ps).toBeCloseTo(1, 12);
      expect(r.strength).toBeLessThanOrEqual(r.solid);
      expect(r.efficiency).toBeGreaterThan(0);
      expect(r.efficiency).toBeLessThan(100);
      const b = solveRivet({ ...r.input, p: r.balancedPitch });
      expect(b.tearing / Math.min(b.shearing, b.crushing)).toBeCloseTo(1, 9);
      // Widening the pitch never weakens the joint.
      const wide = solveRivet({ ...r.input, p: p + 10 });
      expect(wide.strength).toBeGreaterThanOrEqual(r.strength - 1e-9);
    }
  });

  it('notes a pitch below 2d and which way the balanced pitch lies', () => {
    const r = run('10', '20', '30', '1', '1', '100', '80', '160');
    expect(r.lines[6]).toBe('Balanced pitch: tearing equals the weaker of shearing and crushing (25.13 kN) when p = d + Pmin/(t·σt) = 20 + 25130 N/(10 × 100) = 45.13 mm; this pitch is smaller, so the plate tears first');
    expect(r.lines[7]).toContain('the pitch is below 2d = 40 mm');
    const big = run('8', '17', '45', '1', '1', '100', '80', '160');
    expect(big.lines[6]).toContain('this pitch is larger, so the rivets give way before the plate tears');
    const exact = solveRivet({ ...big.input, p: big.balancedPitch });
    expect(exact.lines[6]).toContain('which is this pitch');
  });

  it('clear mistakes', () => {
    expect(parseRivet('', '25', '75', '2', '1', '400', '320', '640').error).toBe('Enter the plate thickness (mm) as a number.');
    expect(parseRivet('15', '0', '75', '2', '1', '400', '320', '640').error).toBe('Keep the rivet diameter (mm) between 1 and 200.');
    expect(parseRivet('15', '25', 'x', '2', '1', '400', '320', '640').error).toBe('Enter the pitch (mm) as a number.');
    expect(parseRivet('15', '25', '75', '11', '1', '400', '320', '640').error).toBe('Keep the rivets per pitch length between 1 and 10.');
    expect(parseRivet('15', '25', '75', '1.5', '1', '400', '320', '640').error).toBe('The rivets per pitch length must be a whole number.');
    expect(parseRivet('15', '25', '75', '2', '3', '400', '320', '640').error).toBe('Keep the shear planes per rivet between 1 and 2.');
    expect(parseRivet('15', '25', '75', '2', '1.5', '400', '320', '640').error).toBe('Use 1 shear plane (lap joint or single-strap butt joint), 2 (double-strap butt joint) or 1.875 (double shear by the Indian Boiler Regulations).');
    expect(parseRivet('15', '25', '75', '2', '1', '0', '320', '640').error).toBe('Keep the tensile stress (N/mm²) between 1 and 5000.');
    expect(parseRivet('15', '25', '75', '2', '1', '400', '', '640').error).toBe('Enter the shear stress (N/mm²) as a number.');
    expect(parseRivet('15', '25', '75', '2', '1', '400', '320', '9000').error).toBe('Keep the crushing stress (N/mm²) between 1 and 5000.');
    expect(parseRivet('15', '25', '25', '2', '1', '400', '320', '640').error).toBe('The pitch must be larger than the rivet diameter, or the holes would overlap.');
  });
});
