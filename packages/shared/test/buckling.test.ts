import { describe, expect, it } from 'vitest';
import { BUCKLING_ENDS, bucklingMode, parseBuckling, showBuck, solveBuckling, type BucklingEnds, type BucklingSection } from '../src/buckling';

const base = { length: '2', d1: '50', d2: '40', modulus: '200', crushing: '320', rankine: '7500', safety: '3' };
const run = (ends: BucklingEnds, section: BucklingSection, over: Partial<typeof base> = {}) => solveBuckling(parseBuckling(ends, section, { ...base, ...over }).values!);

describe('buckling of columns', () => {
  it('a pinned solid steel column (textbook values)', () => {
    const r = run('pinned', 'solid');
    expect(r.k).toBeCloseTo(12.5, 12);
    expect(r.slenderness).toBeCloseTo(160, 9);
    // P = π²EI/L², I = π·50⁴/64
    expect(r.euler).toBeCloseTo((Math.PI ** 2 * 200000 * ((Math.PI * 50 ** 4) / 64)) / 2000 ** 2 / 1000, 9);
    expect(r.limit).toBeCloseTo(78.5398, 3);
    expect(r.eulerValid).toBe(true);
    expect(r.answer).toBe('Euler 151.4 kN, Rankine 142.4 kN, safe load 47.46 kN.');
    expect(r.steps[3]).toBe('Slenderness ratio λ = Le/k = 2000/12.5 = 160.');
    expect(r.steps[4]).toBe('Euler load P = π²EI/Le² = π² × 200000 × 306800/2000² = 151400 N = 151.4 kN (stress P/A = 77.11 MPa).');
    expect(r.steps[7]).toBe('Rankine load P = σc·A/(1 + a·λ²) = 628.3/(1 + 160²/7500) = 142.4 kN.');
  });
  it('end conditions change only the effective length, so Euler scales as 1/factor²', () => {
    const p = run('pinned', 'solid');
    for (const e of BUCKLING_ENDS) {
      const r = run(e.id, 'solid');
      expect(r.le).toBeCloseTo(2000 * e.factor, 9);
      expect(r.euler).toBeCloseTo(p.euler / e.factor ** 2, 6);
    }
    expect(run('fixedFixed', 'solid').euler).toBeCloseTo(4 * p.euler, 6);
    expect(run('fixedFree', 'solid').euler).toBeCloseTo(p.euler / 4, 6);
    expect(run('fixedPinned', 'solid').euler).toBeCloseTo(2 * p.euler, 6);
    expect(run('fixedFree', 'solid').steps[2]).toBe('One end fixed, other free: Le = 2L = 4000 mm.');
  });
  it('a short column: Euler is flagged as not valid', () => {
    const r = run('fixedPinned', 'solid', { length: '1' });
    expect(r.eulerValid).toBe(false);
    expect(r.eulerStress).toBeGreaterThan(320);
    expect(r.answer).toBe('Euler 1211 kN (not valid: short column), Rankine 440.4 kN, safe load 146.8 kN.');
    expect(r.steps[5]).toContain('so this is a short column');
  });
  it('a rectangle buckles about its weaker axis; a hollow section', () => {
    const r = run('fixedFixed', 'rect', { length: '4', d1: '60', d2: '100', safety: '2.5' });
    expect(r.inertia).toBeCloseTo((100 * 60 ** 3) / 12, 6);
    expect(r.answer).toBe('Euler 888.3 kN, Rankine 691.2 kN, safe load 276.5 kN.');
    // Turning the rectangle round does not change the answer.
    expect(run('fixedFixed', 'rect', { length: '4', d1: '100', d2: '60', safety: '2.5' }).euler).toBeCloseTo(r.euler, 9);
    const h = run('fixedFree', 'hollow', { length: '2.5', d1: '60', d2: '45' });
    expect(h.k).toBeCloseTo(Math.sqrt(60 * 60 + 45 * 45) / 4, 9);
    expect(h.answer).toBe('Euler 34.34 kN, Rankine 37.77 kN, safe load 12.59 kN.');
  });
  it('buckled shapes: zero at supports, largest value 1', () => {
    for (const e of BUCKLING_ENDS) {
      expect(bucklingMode(e.id, 0)).toBeCloseTo(0, 9);
      let peak = 0;
      for (let i = 0; i <= 200; i++) peak = Math.max(peak, Math.abs(bucklingMode(e.id, i / 200)));
      expect(peak).toBeCloseTo(1, 3);
    }
    expect(bucklingMode('pinned', 1)).toBeCloseTo(0, 9);
    expect(bucklingMode('fixedFixed', 1)).toBeCloseTo(0, 9);
    expect(bucklingMode('fixedPinned', 1)).toBeCloseTo(0, 9);
    expect(bucklingMode('fixedFree', 1)).toBeCloseTo(1, 9);
    // The fixed-pinned root satisfies tan βL = βL.
    expect(Math.tan(4.493409457909064)).toBeCloseTo(4.493409457909064, 9);
  });
  it('reading mistakes and number display', () => {
    const p = (ends: BucklingEnds, s: BucklingSection, over: Partial<typeof base>) => parseBuckling(ends, s, { ...base, ...over }).error;
    expect(p('pinned', 'solid', { length: '' })).toBe('Type the length in m as a positive number, like 3.');
    expect(p('pinned', 'solid', { length: '500' })).toBe('Use the length in m of at most 200.');
    expect(p('pinned', 'solid', { d1: '-1' })).toBe('Type the diameter in mm as a positive number, like 50.');
    expect(p('pinned', 'hollow', { d1: 'x' })).toBe('Type the outer diameter in mm as a positive number, like 50.');
    expect(p('pinned', 'rect', { d1: '0' })).toBe('Type the width b in mm as a positive number, like 60.');
    expect(p('pinned', 'rect', { d2: '' })).toBe('Type the depth h in mm as a positive number, like 100.');
    expect(p('pinned', 'hollow', { d2: '' })).toBe('Type the inner diameter in mm as a positive number, like 40.');
    expect(p('pinned', 'hollow', { d2: '50' })).toBe('The inner diameter (50 mm) must be smaller than the outer diameter (50 mm).');
    expect(p('pinned', 'solid', { d2: 'x' })).toBeUndefined();
    expect(p('pinned', 'solid', { modulus: '' })).toBe("Type Young's modulus E in GPa as a positive number, like 200 for steel.");
    expect(p('pinned', 'solid', { crushing: 'a' })).toBe('Type the crushing stress in MPa as a positive number, like 320.');
    expect(p('pinned', 'solid', { rankine: '0' })).toBe('Type the Rankine constant as 1/a as a positive number, like 7500 for mild steel.');
    expect(p('pinned', 'solid', { safety: '' })).toBe('Type the factor of safety as a positive number, like 3.');
    expect(p('pinned', 'solid', { safety: '0.5' })).toBe('The factor of safety must be at least 1.');
    expect(showBuck(0)).toBe('0');
    expect(showBuck(1234567)).toBe('1.235 × 10⁶');
    expect(showBuck(999960)).toBe('1 × 10⁶');
    expect(showBuck(-0.5)).toBe('−0.5');
    expect(showBuck(0.0001234)).toBe('1.234 × 10⁻⁴');
  });
  it('random columns: Rankine never exceeds crushing, safe = Rankine/FoS, and with a = σc/(π²E) Rankine is below both', () => {
    let seed = 97;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const sections: BucklingSection[] = ['solid', 'hollow', 'rect'];
    for (let t = 0; t < 400; t++) {
      const ends = BUCKLING_ENDS[Math.floor(rnd() * 4)]!.id;
      const section = sections[Math.floor(rnd() * 3)]!;
      const d1 = 20 + Math.floor(rnd() * 200);
      const d2 = section === 'hollow' ? 1 + Math.floor(rnd() * (d1 - 1)) : 20 + Math.floor(rnd() * 200);
      const E = 50 + Math.floor(rnd() * 200);
      const sc = 100 + Math.floor(rnd() * 500);
      const text = { length: String(0.5 + Math.floor(rnd() * 80) / 10), d1: String(d1), d2: String(d2), modulus: String(E), crushing: String(sc), rankine: '7500', safety: String(1 + Math.floor(rnd() * 4)) };
      const r = solveBuckling(parseBuckling(ends, section, text).values!);
      expect(r.rankineLoad).toBeLessThanOrEqual(r.crushLoad);
      expect(r.safeLoad * r.input.safety).toBeCloseTo(r.rankineLoad, 9);
      expect(r.eulerValid).toBe(r.eulerStress <= sc * (1 + 1e-12));
      expect(r.k * r.k * r.area).toBeCloseTo(r.inertia, 6);
      // With the theoretical constant, 1/Prankine = 1/Pcrush + 1/Peuler, so Rankine is below both.
      const theory = solveBuckling({ ...r.input, rankine: (Math.PI ** 2 * E * 1000) / sc });
      expect(1 / theory.rankineLoad).toBeCloseTo(1 / theory.crushLoad + 1 / theory.euler, 9);
      expect(theory.rankineLoad).toBeLessThan(Math.min(theory.euler, theory.crushLoad));
    }
  });
});
