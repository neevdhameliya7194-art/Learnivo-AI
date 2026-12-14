import { describe, expect, it } from 'vitest';
import { analyseBeam, type BeamKind } from '../src/beam';
import { deflectMoment, parseDeflection, solveDeflection } from '../src/deflect';

const run = (kind: BeamKind, L: string, a: string, b: string, loads: string, at = '0', e = '200', i = '100') => {
  const p = parseDeflection(kind, L, a, b, loads, e, i, at);
  if (!p.values) throw new Error(p.error);
  return solveDeflection(p.values);
};
const yAt = (r: ReturnType<typeof run>, x: number) => r.samples.reduce((best, s) => (Math.abs(s.x - x) < Math.abs(best.x - x) ? s : best)).y;

describe('Beam deflection', () => {
  it('textbook formulas, EI = 20000 kN·m²', () => {
    const c = run('simple', '6', '0', '6', 'P 10 at 3', '3');
    expect(c.ei).toBe(20000);
    expect(c.maxDown!.value).toBeCloseTo((10 * 6 ** 3) / (48 * 20000), 10);
    expect(c.maxDown!.x).toBeCloseTo(3, 6);
    expect(c.slopeStart).toBeCloseTo(-(10 * 36) / (16 * 20000), 10);
    expect(c.answer).toBe('Largest deflection 2.25 mm downward at x = 3 m (EI = 20000 kN·m²).');
    const u = run('simple', '6', '0', '6', 'UDL 5');
    expect(u.maxDown!.value).toBeCloseTo((5 * 5 * 6 ** 4) / (384 * 20000), 10);
    const cant = run('fixed-left', '3', '', '', 'P 10 at 3', '3');
    expect(cant.maxDown!.value).toBeCloseTo((10 * 27) / (3 * 20000), 10);
    expect(cant.slopeEnd).toBeCloseTo(-(10 * 9) / (2 * 20000), 10);
    expect(cant.slopeStart).toBeCloseTo(0, 12);
    expect(run('fixed-left', '3', '', '', 'UDL 4').maxDown!.value).toBeCloseTo((4 * 81) / (8 * 20000), 10);
    const right = run('fixed-right', '3', '', '', 'P 10 at 0');
    expect(right.maxDown!.value).toBeCloseTo((10 * 27) / (3 * 20000), 10);
    expect(right.maxDown!.x).toBeCloseTo(0, 9);
    // Triangular load on a cantilever, zero at the free end: w L⁴ / (30 EI).
    expect(run('fixed-left', '3', '', '', 'UVL 6 to 0 from 0 to 3').maxDown!.value).toBeCloseTo((6 * 81) / (30 * 20000), 9);
  });

  it('off-centre point load: maximum at √((L² − b²)/3)', () => {
    const r = run('simple', '6', '0', '6', 'P 10 at 4', '4');
    const b = 2;
    expect(r.maxDown!.x).toBeCloseTo(Math.sqrt((36 - b * b) / 3), 3);
    expect(r.maxDown!.value).toBeCloseTo((10 * b * (36 - b * b) ** 1.5) / (9 * Math.sqrt(3) * 6 * 20000), 9);
    expect(r.atPoint.y).toBeCloseTo((10 * 4 * 4 * 2 * 2) / (3 * 20000 * 6), 10);
    expect(r.lines[0]).toBe('EI = 200 GPa × 100 × 10⁶ mm⁴ = 20000 kN·m²');
    // Slope under the load: P a b (a − b) / (3 L EI).
    expect(r.atPoint.slope).toBeCloseTo((10 * 4 * 2 * 2) / (3 * 6 * 20000), 10);
    expect(r.lines[3]).toBe('At x = 4 m: deflection 1.778 mm down, slope 0.4444 × 10⁻³ rad (0.02546°)');
  });

  it('overhangs lift, a central couple leaves the middle level, and loads add', () => {
    const o = run('simple', '8', '0', '6', 'P 10 at 8', '3');
    expect(o.maxUp).not.toBeNull();
    // Overhang tip load P at distance c beyond a span l: mid-span rises P c l² / (16 EI).
    expect(-yAt(o, 3)).toBeCloseTo(-(10 * 2 * 36) / (16 * 20000), 9);
    expect(o.maxDown!.value).toBeCloseTo((10 * 4 * (6 + 2)) / (3 * 20000), 9);
    const m = run('simple', '6', '0', '6', 'M 12 at 3', '3');
    expect(Math.abs(m.atPoint.y)).toBeLessThan(1e-12);
    const ab = run('simple', '6', '0', '6', 'P 10 at 2\nUDL 3 from 1 to 5\nM 4 at 5');
    const parts = ['P 10 at 2', 'UDL 3 from 1 to 5', 'M 4 at 5'].map((l) => run('simple', '6', '0', '6', l));
    for (const x of [0.5, 1.7, 3, 4.4, 5.9]) expect(yAt(ab, x)).toBeCloseTo(parts.reduce((s, r) => s + yAt(r, x), 0), 12);
  });

  it('Maxwell reciprocity and the moment against the beams lab', () => {
    let seed = 13;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const kind = (['simple', 'fixed-left', 'fixed-right'] as const)[t % 3]!;
      const L = 4 + Math.floor(rnd() * 8);
      const [a, b] = kind === 'simple' ? [Math.floor(rnd() * 2), L - Math.floor(rnd() * 2)] : [0, L];
      const x1 = Math.round(rnd() * L * 10) / 10;
      const x2 = Math.round(rnd() * L * 10) / 10;
      const y12 = yAt(run(kind, String(L), String(a), String(b), `P 1 at ${x1}`, String(x2)), x2);
      const y21 = yAt(run(kind, String(L), String(a), String(b), `P 1 at ${x2}`, String(x1)), x1);
      expect(y12).toBeCloseTo(y21, 11);
      const loads = `P ${1 + Math.floor(rnd() * 20)} at ${Math.round(rnd() * L * 10) / 10}\nUVL ${Math.floor(rnd() * 8)} to ${1 + Math.floor(rnd() * 8)} from 0 to ${L / 2}\nM ${1 + Math.floor(rnd() * 9)} at ${L / 4}`;
      const p = parseDeflection(kind, String(L), String(a), String(b), loads, '200', '100', '0');
      const beam = p.values!.beam;
      const s = analyseBeam(beam).samples;
      for (let k = 1; k < s.length - 1; k++) {
        if (s[k - 1]!.x === s[k]!.x || s[k + 1]!.x === s[k]!.x) continue;
        expect(deflectMoment(beam, s[k]!.x)).toBeCloseTo(s[k]!.m, 8);
      }
      // Boundary conditions hold.
      const r = solveDeflection(p.values!);
      if (kind === 'simple') {
        expect(yAt(r, a)).toBeCloseTo(0, 12);
        expect(yAt(r, b)).toBeCloseTo(0, 12);
      } else {
        const end = kind === 'fixed-left' ? r.samples[0]! : r.samples[r.samples.length - 1]!;
        expect(end.y).toBeCloseTo(0, 12);
        expect(end.slope).toBeCloseTo(0, 12);
      }
    }
  });

  it('clear mistakes', () => {
    const bad = (...a: Parameters<typeof parseDeflection>) => parseDeflection(...a).error;
    expect(bad('simple', '0', '0', '6', 'P 1 at 1', '200', '100', '0')).toBe('The length must be more than 0 and at most 1000 m.');
    expect(bad('simple', '6', '4', '2', 'P 1 at 1', '200', '100', '0')).toBe('Support B must be to the right of support A.');
    expect(bad('simple', '6', '0', '6', 'Q 1 at 1', '200', '100', '0')).toBe('"Q 1 at 1" is not a load. Start each line with P (point load), UDL, UVL (varying load) or M (couple).');
    expect(bad('simple', '6', '0', '6', '', '200', '100', '0')).toBe('Add at least one load, such as "P 10 at 2" or "UDL 5".');
    expect(bad('simple', '6', '0', '6', 'P 1 at 1', '0', '100', '0')).toBe('E must be above 0 and at most 1000 GPa (steel is about 200).');
    expect(bad('simple', '6', '0', '6', 'P 1 at 1', '200', 'x', '0')).toBe('I must be above 0 (in 10⁶ mm⁴; for example 100 for a medium steel section).');
    expect(bad('simple', '6', '0', '6', 'P 1 at 1', '200', '100', '7')).toBe('The point for the deflection must be on the beam, from 0 to 6 m.');
  });
});
