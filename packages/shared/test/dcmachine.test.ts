import { describe, expect, it } from 'vitest';
import { parseDcMachine, solveDcMachine, type DcMachineMode, type DcWinding } from '../src/dcmachine';

const run = (...a: Parameters<typeof parseDcMachine>) => {
  const p = parseDcMachine(...a);
  if (!p.values) throw new Error(p.error);
  return solveDcMachine(p.values);
};

describe('DC machine', () => {
  it('textbook generator: 4-pole lap, 500 conductors, 0.02 Wb at 1000 rpm gives 166.7 V; wave doubles it', () => {
    const lap = run('generator', 'lap', '4', '500', '0.02', '0', '1', '1000', '');
    expect(lap.paths).toBe(4);
    expect(lap.emf).toBeCloseTo(500 / 3, 9);
    const wave = run('generator', 'wave', '4', '500', '0.02', '0', '1', '1000', '');
    expect(wave.paths).toBe(2);
    expect(wave.emf).toBeCloseTo(1000 / 3, 9);
  });

  it('worked motor: 230 V, Ra = 0.5 Ω, Ia = 40 A, 4-pole lap, Z = 600, φ = 0.02 Wb', () => {
    const r = run('motor', 'lap', '4', '600', '0.02', '0.5', '40', '', '230');
    expect(r.emf).toBeCloseTo(210, 12);
    expect(r.speed).toBeCloseTo(1050, 9);
    // T = PφZ·Ia/(2πA) = 1920/(8π) = 76.39 N·m
    expect(r.torque).toBeCloseTo(1920 / (8 * Math.PI), 9);
    expect(r.developed).toBeCloseTo(8400, 9);
    expect(r.copperLoss).toBeCloseTo(800, 9);
    expect(r.terminalPower).toBeCloseTo(9200, 9);
    expect(r.efficiency).toBeCloseTo(210 / 230, 12);
    expect(r.answer).toBe('Back EMF Eb = V − Ia·Ra = 230 − 20 = 210 V, so with a lap winding, A = 4 the speed is N = 60·A·Eb/(P·φ·Z) = 1050 rpm and the torque is 76.39 N·m (8400 W converted).');
  });

  it('worked generator: 4-pole wave, Z = 500, φ = 0.025 Wb at 600 rpm, Ia = 50 A, Ra = 0.2 Ω', () => {
    const r = run('generator', 'wave', '4', '500', '0.025', '0.2', '50', '600', '');
    expect(r.emf).toBeCloseTo(250, 9);
    expect(r.terminal).toBeCloseTo(240, 9);
    expect(r.torque).toBeCloseTo(2500 / (4 * Math.PI), 9);
    expect(r.efficiency).toBeCloseTo(0.96, 12);
    expect(r.answer).toBe('Generated EMF E = P·φ·Z·N/(60·A) = 250 V with a wave winding, A = 2, so the terminal voltage is V = E − Ia·Ra = 240 V and driving it takes 198.9 N·m (12500 W converted).');
  });

  it('power balance and T = E·Ia/ω hold on random machines', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let k = 0; k < 300; k++) {
      const mode: DcMachineMode = rnd() < 0.5 ? 'motor' : 'generator';
      const winding: DcWinding = rnd() < 0.5 ? 'lap' : 'wave';
      const poles = 2 * (1 + Math.floor(rnd() * 5));
      const z = 2 * (50 + Math.floor(rnd() * 500));
      const flux = 0.005 + rnd() * 0.05;
      const ra = rnd() * 0.5;
      const ia = 1 + rnd() * 50;
      const r = solveDcMachine({ mode, winding, poles, z, flux, ra, ia, rpm: 300 + rnd() * 2000, volts: 200 + rnd() * 300 });
      const w = (2 * Math.PI * r.speed) / 60;
      expect(r.torque * w).toBeCloseTo(r.developed, 6);
      if (mode === 'motor') expect(r.terminalPower).toBeCloseTo(r.developed + r.copperLoss, 6);
      else expect(r.developed).toBeCloseTo(r.terminalPower + r.copperLoss, 6);
      // The EMF equation counts conductors in series per path: Z/A conductors, each cutting P·φ per revolution.
      expect(r.emf).toBeCloseTo((z / r.paths) * ((poles * flux * r.speed) / 60), 6);
    }
  });

  it('two poles: lap and wave give the same number of paths', () => {
    const a = run('generator', 'lap', '2', '400', '0.03', '0.1', '10', '1500', '');
    const b = run('generator', 'wave', '2', '400', '0.03', '0.1', '10', '1500', '');
    expect(a.paths).toBe(2);
    expect(a.emf).toBeCloseTo(b.emf, 12);
  });

  it('clear mistakes', () => {
    const m = (...a: Parameters<typeof parseDcMachine>) => parseDcMachine(...a).error;
    expect(m('motor', 'lap', '3', '600', '0.02', '0.5', '40', '', '230')).toBe('The number of poles is an even whole number from 2 to 48.');
    expect(m('motor', 'lap', '4', '601', '0.02', '0.5', '40', '', '230')).toBe('The number of armature conductors Z is an even whole number from 2 to 100000.');
    expect(m('motor', 'lap', '4', '600', '0', '0.5', '40', '', '230')).toBe('The flux per pole is more than 0 and at most 10 Wb.');
    expect(m('motor', 'lap', '4', '600', '0.02', '−1', '40', '', '230')).toBe('The armature resistance Ra is from 0 to 100 Ω.');
    expect(m('motor', 'lap', '4', '600', '0.02', '0.5', '0', '', '230')).toBe('The armature current Ia is more than 0 and at most 10000 A.');
    expect(m('motor', 'lap', '4', '600', '0.02', '0.5', '40', '', 'x')).toBe('The supply voltage is more than 0 and at most 10000 V.');
    expect(m('motor', 'lap', '4', '600', '0.02', '6', '40', '', '230')).toBe('The armature drop Ia·Ra = 240 V is not less than the supply 230 V, so there is no back EMF and the motor would not turn. Lower Ia or Ra.');
    expect(m('motor', 'lap', '4', '2', '0.001', '0.5', '40', '', '230')).toBe('That gives a speed of 6300000 rpm, above 10000 rpm. Raise the flux or the number of conductors.');
    expect(m('generator', 'lap', '4', '600', '0.02', '0.5', '40', '0', '')).toBe('The speed is more than 0 and at most 10000 rpm.');
    expect(m('generator', 'lap', '4', '600', '0.02', '5', '40', '100', '')).toBe('The armature drop Ia·Ra = 200 V is not less than the generated EMF E = 20 V, so there would be no terminal voltage. Lower Ia or Ra.');
  });
});
