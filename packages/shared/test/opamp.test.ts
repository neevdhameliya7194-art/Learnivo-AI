import { describe, expect, it } from 'vitest';
import { showVolts, solveOpamp } from '../src/opamp';

describe('ideal op-amp circuits', () => {
  it('inverting amplifier', () => {
    const r = solveOpamp('inverting', { r1: '10', rf: '100', v1: '0.5' }, '15').result!;
    expect(r.lines[0]).toBe('Gain = −Rf/R1 = −100/10 = −10');
    expect(r.lines[1]).toBe('Vout = gain × Vin = −10 × 0.5 = −5 V');
    expect(r.lines[2]).toBe('The inverting input is a virtual ground (0 V), so the input current is Vin/R1 = 0.5/10 = 0.05 mA, and all of it flows through Rf.');
    expect(r.outText).toBe('Vout = −5 V');
    expect(r.saturated).toBe(false);
  });
  it('non-inverting amplifier and follower', () => {
    const r = solveOpamp('noninverting', { r1: '1', rf: '9', v1: '-0.2' }, '12').result!;
    expect(r.lines[0]).toBe('Gain = 1 + Rf/R1 = 1 + 9/1 = 10');
    expect(r.outText).toBe('Vout = −2 V');
    const f = solveOpamp('follower', { v1: '3.3' }, '15').result!;
    expect(f.outText).toBe('Vout = 3.3 V');
    expect(f.lines).toHaveLength(2);
  });
  it('summing amplifier with two and three inputs', () => {
    const two = solveOpamp('summing', { rf: '10', r1: '10', v1: '1', r2: '10', v2: '2', r3: '', v3: '' }, '15').result!;
    expect(two.title).toBe('Inverting summing amplifier, 2 inputs');
    expect(two.lines[0]).toBe('Vout = −Rf(V1/R1 + V2/R2) = −10 × (1/10 + 2/10) = −10 × 0.3 = −3 V');
    expect(two.note).toBe('With equal input resistors this is −(Rf/R)(V1 + V2): an adder with gain −1.');
    const three = solveOpamp('summing', { rf: '20', r1: '10', v1: '1', r2: '20', v2: '-2', r3: '40', v3: '4' }, '15').result!;
    // −20 × (0.1 − 0.1 + 0.1) = −2
    expect(three.ideal).toBeCloseTo(-2, 12);
    expect(three.lines[2]).toBe('Gain for each input: −Rf/R1 = −2, −Rf/R2 = −1, −Rf/R3 = −0.5.');
    expect(three.note).toContain('weighted adder');
    // Half of the optional pair is a mistake, not a silent skip.
    expect(solveOpamp('summing', { rf: '10', r1: '10', v1: '1', r2: '10', v2: '2', r3: '10', v3: '' }, '15').error).toBe('V3 (V): type a voltage, like 0.5 or -2.');
  });
  it('difference amplifier', () => {
    const r = solveOpamp('difference', { r1: '10', r2: '50', v1: '1.2', v2: '1.5' }, '15').result!;
    expect(r.lines[0]).toBe('Vout = (R2/R1)(V2 − V1) = (50/10) × (1.5 − 1.2) = 5 × 0.3 = 1.5 V');
    expect(r.lines[1]).toBe('The non-inverting input sits at V2 × R2/(R1 + R2) = 1.5 × 50/60 = 1.25 V, and the inverting input is held at the same voltage.');
  });
  it('saturation at the supply, and reading mistakes', () => {
    const r = solveOpamp('inverting', { r1: '1', rf: '100', v1: '0.5' }, '15').result!;
    expect(r.saturated).toBe(true);
    expect(r.vout).toBe(-15);
    expect(r.outText).toBe('Vout ≈ −15 V (saturated)');
    expect(r.lines[3]).toBe('The ideal answer −50 V is beyond the ±15 V supply, so the output saturates at about −15 V and the formulas above no longer hold.');
    expect(solveOpamp('inverting', { r1: '0', rf: '100', v1: '0.5' }, '15').error).toBe('Input resistor R1 (kΩ): type a resistance greater than 0, like 10.');
    expect(solveOpamp('inverting', { r1: '10', rf: '', v1: '0.5' }, '15').error).toContain('Feedback resistor Rf');
    expect(solveOpamp('inverting', { r1: '10', rf: '100', v1: 'half' }, '15').error).toBe('Input Vin (V): type a voltage, like 0.5 or -2.');
    expect(solveOpamp('inverting', { r1: '10', rf: '100', v1: '0.5' }, '0').error).toContain('Supply');
    expect(solveOpamp('inverting', { r1: '10', rf: '100', v1: '−0.5' }, '15').result!.outText).toBe('Vout = 5 V');
    expect(showVolts(-0.00004)).toBe('0');
    expect(showVolts(1 / 3)).toBe('0.3333');
    expect(showVolts(-2.5)).toBe('−2.5');
  });
  it('random circuits agree with node equations for an op-amp of very large gain', () => {
    let seed = 31;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const A = 1e10;
    const R = () => String(1 + Math.floor(rnd() * 99));
    const V = () => String(Math.round((rnd() * 4 - 2) * 100) / 100);
    for (let t = 0; t < 400; t++) {
      const [r1, r2, r3, rf, v1, v2, v3] = [R(), R(), R(), R(), V(), V(), V()];
      const [a1, a2, a3, af, b1, b2, b3] = [r1, r2, r3, rf, v1, v2, v3].map(Number) as [number, number, number, number, number, number, number];
      // Inverting: v− from the two resistors, Vout = −A·v−.
      const inv = (-A * (b1 / a1)) / (1 / a1 + 1 / af + A / af);
      expect(solveOpamp('inverting', { r1, rf, v1 }, '1000').result!.ideal).toBeCloseTo(inv, 5);
      // Non-inverting: v− = Vout·R1/(R1 + Rf), Vout = A(Vin − v−).
      const non = (A * b1) / (1 + (A * a1) / (a1 + af));
      expect(solveOpamp('noninverting', { r1, rf, v1 }, '1000').result!.ideal).toBeCloseTo(non, 5);
      // Summing: KCL at the inverting node.
      const sum = (-A * (b1 / a1 + b2 / a2 + b3 / a3)) / (1 / a1 + 1 / a2 + 1 / a3 + 1 / af + A / af);
      expect(solveOpamp('summing', { rf, r1, v1, r2, v2, r3, v3 }, '1000').result!.ideal).toBeCloseTo(sum, 5);
      // Difference: v+ from the divider, v− by superposition.
      const vp = (b2 * a2) / (a1 + a2);
      const diff = (A * (vp - (b1 * a2) / (a1 + a2))) / (1 + (A * a1) / (a1 + a2));
      expect(solveOpamp('difference', { r1, r2, v1, v2 }, '1000').result!.ideal).toBeCloseTo(diff, 5);
    }
  });
});
