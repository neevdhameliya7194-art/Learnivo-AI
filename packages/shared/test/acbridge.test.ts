import { describe, expect, it } from 'vitest';
import { acBridgeUnit, parseAcBridge, solveAcBridge, type AcBridgeType } from '../src/acbridge';

const run = (type: AcBridgeType, v: Record<string, string>) => {
  const p = parseAcBridge(type, v);
  if (!p.values) throw new Error(p.error);
  return solveAcBridge(p.values);
};

describe('AC bridges', () => {
  it('Maxwell: Lx = R2R3C4 = 250 mH, Rx = R2R3/R4 = 500 Ω, Q = ωC4R4 = π at 1 kHz', () => {
    const r = run('maxwell', { R2: '500', R3: '1000', R4: '1000', C4: '500', f: '1000' });
    expect(r.unknown.L).toBeCloseTo(0.25, 12);
    expect(r.unknown.R).toBeCloseTo(500, 9);
    expect(r.factor!.value).toBeCloseTo(Math.PI, 12);
    expect(r.answer).toBe('At balance the coil has Lx = 250 mH and Rx = 500 Ω, so Q = 3.142 at 1 kHz.');
    expect(r.lines[r.lines.length - 1]).toBe('Check: Z1·Z4 = 500000 ∠ 0° and Z2·Z3 = 500000 ∠ 0°, so the detector reads zero.');
    expect(r.warnings).toEqual([]);
  });

  it('Hay: high-Q coil, Lx = R2R3C4/(1 + ω²C4²R4²) and Q = 1/(ωC4R4)', () => {
    const r = run('hay', { R2: '1000', R3: '1000', R4: '100', C4: '100', f: '1000' });
    const w = 2000 * Math.PI;
    const k = (w * 1e-7 * 100) ** 2;
    expect(r.unknown.L).toBeCloseTo(0.1 / (1 + k), 12);
    expect(r.unknown.R).toBeCloseTo((k * 1e6) / (100 * (1 + k)), 9);
    expect(r.factor!.value).toBeCloseTo(1 / (w * 1e-7 * 100), 9);
    expect(r.answer).toBe('At balance the coil has Lx = 99.61 mH and Rx = 39.32 Ω, so Q = 15.92 at 1 kHz.');
    // Q is also ωLx/Rx.
    expect((w * r.unknown.L!) / r.unknown.R!).toBeCloseTo(r.factor!.value, 9);
  });

  it('Schering: C1 = C2R4/R3, r1 = R3C4/C2 and D = ωC4R4', () => {
    const r = run('schering', { R3: '300', C2: '0.1', R4: '1000', C4: '50', f: '50' });
    expect(r.unknown.C).toBeCloseTo(1e-10 * (1000 / 300), 20);
    expect(r.unknown.r).toBeCloseTo(150000, 6);
    expect(r.factor).toEqual({ name: 'D', value: expect.closeTo(100 * Math.PI * 50e-9 * 1000, 12) });
    expect(r.answer).toBe('At balance the sample is C1 = 333.3 pF with series loss resistance r1 = 150 kΩ; D = 0.01571 at 50 Hz.');
    expect(r.lines[r.lines.length - 1]).toBe('Check: Z1·Z4 = 9.549 × 10⁹ ∠ −90° and Z2·Z3 = 9.549 × 10⁹ ∠ −90°, so the detector reads zero.');
  });

  it('Wien: equal arms give f = 1/(2πRC) and R3 = 2R4', () => {
    const r = run('wien', { R1: '10000', C1: '10', R2: '10000', C2: '10', R4: '1000' });
    expect(r.f).toBeCloseTo(1 / (2 * Math.PI * 1e-4), 9);
    expect(r.unknown.R3).toBeCloseTo(2000, 9);
    expect(r.answer).toBe('The bridge balances at f = 1.592 kHz with R3 = 2 kΩ.');
    expect(r.lines).toContain('With R1 = R2 = R and C1 = C2 = C this is the familiar f = 1/(2πRC) and R3 = 2R4.');
  });

  it('warns when the coil suits the other bridge', () => {
    expect(run('maxwell', { R2: '1000', R3: '1000', R4: '100000', C4: '100', f: '2000' }).warnings[0]).toContain('above 10');
    expect(run('maxwell', { R2: '1000', R3: '1000', R4: '100', C4: '100', f: '1000' }).warnings[0]).toContain('below 1');
    expect(run('hay', { R2: '1000', R3: '1000', R4: '1000', C4: '100', f: '1000' }).warnings[0]).toContain('below 10');
  });

  it('random bridges: Z1·Z4 = Z2·Z3, the detector nulls only at balance, and the Wien frequency is the null', () => {
    let seed = 99;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const lg = (lo: number, hi: number) => String(Number((10 ** (lo + rnd() * (hi - lo))).toPrecision(3)));
    const types: AcBridgeType[] = ['maxwell', 'hay', 'schering', 'wien'];
    for (let t = 0; t < 200; t++) {
      const type = types[t % 4]!;
      const v: Record<string, string> =
        type === 'wien'
          ? { R1: lg(2, 5), C1: lg(0, 3), R2: lg(2, 5), C2: lg(0, 3), R4: lg(2, 4) }
          : type === 'schering'
            ? { R3: lg(2, 4), C2: lg(-2, 1), R4: lg(2, 4), C4: lg(0, 3), f: lg(1, 4) }
            : { R2: lg(2, 4), R3: lg(2, 4), R4: lg(1, 5), C4: lg(1, 3), f: lg(1, 4) };
      const r = run(type, v);
      expect(r.residual).toBeLessThan(1e-9);
      const mid = r.curve[40]!;
      expect(mid.m).toBe(1);
      expect(mid.v).toBeLessThan(1e-9);
      for (const p of r.curve) if (Math.abs(Math.log(p.m)) > 0.05) expect(p.v).toBeGreaterThan(mid.v);
      if (type === 'wien') {
        // Brute force: the detector voltage over frequency is smallest at the computed f.
        const z = (f: number) => {
          const w = 2 * Math.PI * f;
          const [R1, C1, R2, C2, R3, R4] = [+v.R1!, +v.C1! * 1e-9, +v.R2!, +v.C2! * 1e-9, r.unknown.R3!, +v.R4!];
          // Z2/(Z1 + Z2) with Z1 = R1 + 1/(jωC1), Z2 = R2 ∥ C2, as a ratio of complex numbers.
          const y2 = { re: 1 / R2, im: w * C2 };
          const z2 = { re: y2.re / (y2.re ** 2 + y2.im ** 2), im: -y2.im / (y2.re ** 2 + y2.im ** 2) };
          const s = { re: R1 + z2.re, im: -1 / (w * C1) + z2.im };
          const d = s.re ** 2 + s.im ** 2;
          const q = { re: (z2.re * s.re + z2.im * s.im) / d, im: (z2.im * s.re - z2.re * s.im) / d };
          return Math.hypot(q.re - R4 / (R3 + R4), q.im);
        };
        expect(z(r.f)).toBeLessThan(1e-9);
        expect(z(r.f * 1.02)).toBeGreaterThan(z(r.f));
        expect(z(r.f / 1.02)).toBeGreaterThan(z(r.f));
      }
    }
  });

  it('SI prefixes', () => {
    expect(acBridgeUnit(0.25, 'H')).toBe('250 mH');
    expect(acBridgeUnit(1591.549, 'Hz')).toBe('1.592 kHz');
    expect(acBridgeUnit(3.3333e-10, 'F')).toBe('333.3 pF');
    expect(acBridgeUnit(150000, 'Ω')).toBe('150 kΩ');
    expect(acBridgeUnit(2.5e6, 'Ω')).toBe('2.5 MΩ');
    expect(acBridgeUnit(0.9999999, 'H')).toBe('1 H');
  });

  it('every error message', () => {
    const base = { R2: '500', R3: '1000', R4: '1000', C4: '500', f: '1000' };
    expect(parseAcBridge('maxwell', { ...base, R2: '' }).error).toBe('R2 must be a number in Ω.');
    expect(parseAcBridge('maxwell', { ...base, C4: 'abc' }).error).toBe('C4 must be a number in nF.');
    expect(parseAcBridge('maxwell', { ...base, R3: '0' }).error).toBe('R3 must be greater than 0.');
    expect(parseAcBridge('maxwell', { ...base, R4: '−5' }).error).toBe('R4 must be greater than 0.');
    expect(parseAcBridge('maxwell', { ...base, R4: '20000000' }).error).toBe('R4 must be at most 10,000,000 Ω.');
    expect(parseAcBridge('maxwell', { ...base, C4: '2000000' }).error).toBe('C4 must be at most 1,000,000 nF.');
    expect(parseAcBridge('maxwell', { ...base, f: '2000000' }).error).toBe('f must be at most 1,000,000 Hz.');
    expect(parseAcBridge('wien', { R1: '1', C1: '1', R2: '1', C2: '1' }).error).toBe('R4 must be a number in Ω.');
    expect(parseAcBridge('maxwell', { ...base, R2: '1,000' }).values!.v.R2).toBe(1000);
  });
});
