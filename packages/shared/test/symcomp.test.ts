import { describe, expect, it } from 'vitest';
import { parseSymComp, showSymPhasor, solveSymComp, symAngle, symPolar, symSize, type SymCompKind } from '../src/symcomp';

const run = (sizes: string[], angles: string[], kind: SymCompKind = 'V') => {
  const p = parseSymComp({ kind, sizes, angles });
  if (!p.values) throw new Error(p.error);
  return solveSymComp(p.values);
};

describe('Symmetrical components', () => {
  it('a balanced set is all positive sequence, and swapping two phases makes it all negative', () => {
    expect(run(['230', '230', '230'], ['0', '-120', '120']).answer).toBe('V₀ = 0, V₁ = 230∠0°, V₂ = 0.');
    const back = run(['230', '230', '230'], ['0', '120', '-120']);
    expect(back.answer).toBe('V₀ = 0, V₁ = 0, V₂ = 230∠0°.');
    expect(back.unbalance).toBeNull();
    expect(run(['5', '5', '5'], ['30', '30', '30'], 'I').answer).toBe('I₀ = 5∠30°, I₁ = 0, I₂ = 0.');
  });

  it('textbook faults', () => {
    // Single line to ground: Ia = 12, Ib = Ic = 0, so all three components are 4.
    const lg = run(['12', '0', '0'], ['0', '0', '0'], 'I');
    expect(lg.answer).toBe('I₀ = 4∠0°, I₁ = 4∠0°, I₂ = 4∠0°.');
    expect(lg.lines[4]).toBe('Current in the neutral = Ia + Ib + Ic = 3I₀ = 12∠0°.');
    // Open conductor c: Ia = 10∠0°, Ib = 10∠180° gives 0, 5.774∠−30° and 5.774∠30°.
    const open = run(['10', '10', '0'], ['0', '180', '0'], 'I');
    expect(open.answer).toBe('I₀ = 0, I₁ = 5.774∠−30°, I₂ = 5.774∠30°.');
  });

  it('random phasors: the sets add back to the phases, each set is balanced, and power is kept', () => {
    let seed = 4;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let t = 0; t < 300; t++) {
      const r = solveSymComp({ kind: 'V', phases: [0, 1, 2].map(() => ({ size: 100 * rnd(), angle: 720 * rnd() - 360 })) });
      const sq = (z: { re: number; im: number }) => symSize(z) ** 2;
      for (let p = 0; p < 3; p++) {
        expect(r.sets.reduce((a, s) => a + s.phasors[p]!.re, 0)).toBeCloseTo(r.given[p]!.re, 9);
        expect(r.sets.reduce((a, s) => a + s.phasors[p]!.im, 0)).toBeCloseTo(r.given[p]!.im, 9);
      }
      for (const s of r.sets) for (const z of s.phasors) expect(symSize(z)).toBeCloseTo(symSize(s.phasors[0]!), 9);
      // |Va|² + |Vb|² + |Vc|² = 3(|V₀|² + |V₁|² + |V₂|²).
      expect(r.given.reduce((a, z) => a + sq(z), 0)).toBeCloseTo(3 * r.sets.reduce((a, s) => a + sq(s.phasors[0]!), 0), 6);
      // Positive: b lags a by 120°. Negative: b leads.
      const gap = (s: number) => (((symAngle(r.sets[s]!.phasors[1]!) - symAngle(r.sets[s]!.phasors[0]!)) % 360) + 360) % 360;
      expect(gap(1)).toBeCloseTo(240, 6);
      expect(gap(2)).toBeCloseTo(120, 6);
    }
  });

  it('shows angles tidily', () => {
    expect(showSymPhasor(symPolar(2, -180))).toBe('2∠180°');
    expect(showSymPhasor(symPolar(2, 540))).toBe('2∠180°');
    expect(showSymPhasor(symPolar(2, -0.01))).toBe('2∠0°');
    expect(showSymPhasor(symPolar(1e-12, 40))).toBe('0');
  });

  it('explains every mistake', () => {
    const err = (sizes: string[], angles: string[]) => parseSymComp({ kind: 'V', sizes, angles }).error;
    expect(err(['x', '1', '1'], ['0', '0', '0'])).toBe('The size of phase a must be a number from 0 to 1000000.');
    expect(err(['1', '-1', '1'], ['0', '0', '0'])).toBe('The size of phase b must be a number from 0 to 1000000.');
    expect(err(['1', '1', '1'], ['0', '0', '800'])).toBe('The angle of phase c must be from −720° to 720°.');
    expect(err(['1', '1', '1'], ['0', '', '0'])).toContain('The angle of phase b');
    expect(err(['0', '0', '0'], ['0', '0', '0'])).toBe('At least one phase must be more than 0.');
    expect(err(['1', '1', '1'], ['0', '−120', '120'])).toBeUndefined();
  });
});
