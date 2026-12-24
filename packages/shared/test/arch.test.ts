import { describe, expect, it } from 'vitest';
import { ARCH_LIMITS, archHeight, archShow, parseArch, solveArch, type ArchInput } from '../src/arch';
import { practiceSet } from '../src/labPractice';

const run = (span: string, rise: string, udl: string, cover: string, loads: string, x: string) => {
  const p = parseArch(span, rise, udl, cover, loads, x);
  if (!p.values) throw new Error(p.error);
  return solveArch(p.values);
};

/** Independent check: the moment at x by cutting the arch and summing forces on the left part numerically. */
function momentByStrips(input: ArchInput, va: number, h: number, x: number): number {
  let m = va * x - h * archHeight(input, x);
  const strips = input.udl === 0 ? 0 : 200;
  const end = Math.min(x, input.cover);
  for (let i = 0; i < strips; i++) {
    const at = (end * (i + 0.5)) / strips;
    m -= ((input.udl * end) / strips) * (x - at);
  }
  for (const p of input.loads) if (p.at < x) m -= p.load * (x - p.at);
  return m;
}

describe('Three-hinged arch', () => {
  it('100 kN at the quarter point of a 20 m span, 4 m rise', () => {
    const r = run('20', '4', '0', '20', '100@5', '5');
    expect(r.va).toBe(75);
    expect(r.vb).toBe(25);
    expect(r.crownBeamMoment).toBe(250);
    expect(r.thrust).toBe(62.5);
    expect(r.section.y).toBe(3);
    expect(r.section.beamMoment).toBe(375);
    expect(r.section.moment).toBe(187.5);
    expect(r.section.shear).toBe(75);
    expect(r.section.slopeDeg).toBeCloseTo(21.8014, 3);
    expect(r.section.normalThrust).toBeCloseTo(62.5 * Math.cos(Math.atan(0.4)) + 75 * Math.sin(Math.atan(0.4)), 6);
    expect(r.maxSag).toEqual({ value: 187.5, x: 5 });
    expect(r.maxHog).toEqual({ value: 62.5, x: 15 });
    expect(r.answer).toBe('The supports carry VA = 75 kN and VB = 25 kN, and each is pushed outward by a horizontal thrust H = 62.5 kN. At x = 5 m the arch is 3 m high and its bending moment is 187.5 kN·m (sagging), against 375 kN·m in a straight beam; the normal thrust is 85.88 kN and the radial shear 46.42 kN. The largest sagging moment is 187.5 kN·m at 5 m and the largest hogging moment is 62.5 kN·m at 15 m.');
    expect(r.steps).toEqual([
      'Total load W = 100 kN.',
      'Moments about A: VB = (100 × 5)/20 = 25 kN, and VA = W − VB = 75 kN.',
      'The crown hinge cannot carry a moment: H × h = M₀C, the beam moment at mid-span, 250 kN·m. So H = 250/4 = 62.5 kN.',
      'Height at x = 5 m: y = 4h·x(L − x)/L² = 3 m.',
      'Beam moment there M₀ = 375 kN·m; arch moment M = M₀ − H·y = 375 − 62.5 × 3 = 187.5 kN·m (sagging).',
      'Slope: tan θ = 4h(L − 2x)/L² = 0.4, θ = 21.8°; vertical shear just left of the section V = 75 kN.',
      'Normal thrust N = H cos θ + V sin θ = 85.88 kN; radial shear Q = V cos θ − H sin θ = 46.42 kN.',
    ]);
  });

  it('a uniform load on half the span gives ±wL²/64', () => {
    const r = run('30', '6', '20', '15', '', '22.5');
    expect(r.va).toBe(225);
    expect(r.vb).toBe(75);
    expect(r.thrust).toBe(187.5); // wL²/(16h)
    expect(r.maxSag).toEqual({ value: 281.25, x: 7.5 });
    expect(r.maxHog).toEqual({ value: 281.25, x: 22.5 });
    expect(r.section.moment).toBe(-281.25);
    expect(r.section.radialShear).toBe(0); // a moment peak has no shear
    expect(r.steps[0]).toBe('Total load W = 20 × 15 = 300 kN.');
    expect(r.steps[4]).toBe('Beam moment there M₀ = 562.5 kN·m; arch moment M = M₀ − H·y = 562.5 − 187.5 × 4.5 = −281.3 kN·m (hogging).');
  });

  it('a uniform load over the whole span leaves no bending moment anywhere', () => {
    const r = run('24', '6', '15', '24', '', '6');
    expect(r.thrust).toBe(180); // wL²/(8h)
    expect(r.maxSag.value).toBe(0);
    expect(r.maxHog.value).toBe(0);
    expect(r.curve.every((p) => p.moment === 0)).toBe(true);
    expect(r.section.radialShear).toBe(0);
    expect(r.section.normalThrust).toBeCloseTo(Math.hypot(180, 90), 6);
    expect(r.answer).toContain('its bending moment is 0 kN·m, against 810 kN·m in a straight beam');
    expect(r.answer).toContain('The bending moment is zero all along the arch: a parabola is the natural shape for a uniform load over the whole span, so the arch works in pure compression.');
  });

  it('mixed loads: reactions, thrust and the peaks', () => {
    const r = run('40', '8', '10', '40', '120@30, 80@10', '10');
    expect(r.input.loads).toEqual([{ load: 80, at: 10 }, { load: 120, at: 30 }]);
    expect(r.total).toBe(600);
    expect(r.va).toBe(290);
    expect(r.vb).toBe(310);
    expect(r.thrust).toBe(375);
    expect(r.section.moment).toBe(150);
    expect(r.maxSag).toEqual({ value: 350, x: 30 });
    expect(r.maxHog).toEqual({ value: 10, x: 2 });
    expect(r.steps[0]).toBe('Total load W = 10 × 40 + 80 + 120 = 600 kN.');
    expect(r.steps[1]).toBe('Moments about A: VB = (400 × 20 + 80 × 10 + 120 × 30)/40 = 310 kN, and VA = W − VB = 290 kN.');
  });

  it('agrees with a strip-by-strip free body and has no moment at the three hinges, for random arches', () => {
    let seed = 12345;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let k = 0; k < 60; k++) {
      const span = 10 + Math.floor(rnd() * 50);
      const rise = 2 + Math.floor(rnd() * 8);
      const udl = rnd() < 0.3 ? 0 : 1 + Math.floor(rnd() * 30);
      const cover = udl === 0 ? span : Math.max(1, Math.round(rnd() * span));
      const loads = Array.from({ length: udl === 0 ? 1 + Math.floor(rnd() * 3) : Math.floor(rnd() * 3) }, () => ({ load: 10 + Math.floor(rnd() * 200), at: 1 + Math.floor(rnd() * (span - 2)) })).sort((a, b) => a.at - b.at);
      const x = Math.round(rnd() * span * 10) / 10;
      const input: ArchInput = { span, rise, udl, cover, loads, x };
      const r = solveArch(input);
      expect(r.va + r.vb).toBeCloseTo(r.total, 6);
      expect(r.thrust).toBeGreaterThan(0);
      expect(r.section.moment).toBeCloseTo(momentByStrips(input, r.va, r.thrust, x), 3);
      expect(momentByStrips(input, r.va, r.thrust, span / 2)).toBeCloseTo(0, 3);
      expect(momentByStrips(input, r.va, r.thrust, span)).toBeCloseTo(0, 3);
      expect(r.curve[0]!.moment).toBe(0);
      // The exact peaks are never beaten by a fine scan.
      for (let i = 0; i <= 400; i++) {
        const at = (span * i) / 400;
        const m = momentByStrips({ ...input, udl: 0 }, r.va, r.thrust, at) - udl * Math.min(at, cover) * (at - Math.min(at, cover) / 2);
        expect(m).toBeLessThanOrEqual(r.maxSag.value + 1e-6);
        expect(-m).toBeLessThanOrEqual(r.maxHog.value + 1e-6);
      }
      // N and Q are H and V turned through the slope.
      expect(Math.hypot(r.section.normalThrust, r.section.radialShear)).toBeCloseTo(Math.hypot(r.thrust, r.section.shear), 5);
    }
  });

  it('edge cases: section at a support and at the crown, covered length ignored without a uniform load', () => {
    const a = run('20', '4', '0', 'oops', '100@5', '0');
    expect(a.section.y).toBe(0);
    expect(a.section.moment).toBe(0);
    expect(a.input.cover).toBe(20);
    const c = run('20', '4', '0', '', '100@5', '10');
    expect(c.section.y).toBe(4);
    expect(c.section.moment).toBe(0);
    expect(c.section.slopeDeg).toBe(0);
    expect(c.section.normalThrust).toBe(62.5);
    expect(c.answer).toContain('At x = 10 m the arch is 4 m high and its bending moment is 0 kN·m, against 250 kN·m in a straight beam');
    const onlySag = run('20', '5', '0', '', '50@10', '4');
    expect(onlySag.maxSag.value).toBe(0);
    expect(onlySag.maxHog.value).toBeGreaterThan(0);
    expect(onlySag.answer).toContain('There is no sagging moment and the largest hogging moment is');
  });

  it('formats numbers', () => {
    expect(archShow(-281.25)).toBe('−281.3');
    expect(archShow(0.1 + 0.2)).toBe('0.3');
    expect(archShow(-0)).toBe('0');
  });

  it('explains every mistake', () => {
    const e = (...a: [string, string, string, string, string, string]) => parseArch(...a).error;
    expect(e('0.5', '4', '0', '20', '100@5', '5')).toBe('Type a span from 1 to 200 m.');
    expect(e('abc', '4', '0', '20', '100@5', '5')).toBe('Type a span from 1 to 200 m.');
    expect(e('20', '0', '0', '20', '100@5', '5')).toBe('Type a rise (the height of the crown) from 0.1 m up to the span of 20 m.');
    expect(e('20', '25', '0', '20', '100@5', '5')).toBe('Type a rise (the height of the crown) from 0.1 m up to the span of 20 m.');
    expect(e('20', '4', '-3', '20', '100@5', '5')).toBe('Type a uniform load from 0 to 1000 kN/m. Use 0 for none.');
    expect(e('20', '4', '2000', '20', '', '5')).toBe('Type a uniform load from 0 to 1000 kN/m. Use 0 for none.');
    expect(e('20', '4', '10', '0', '', '5')).toBe('The uniform load starts at the left support, so type a covered length above 0 and up to the span of 20 m.');
    expect(e('20', '4', '10', '21', '', '5')).toBe('The uniform load starts at the left support, so type a covered length above 0 and up to the span of 20 m.');
    expect(e('20', '4', '0', '20', '100@5, 1@1, 2@2, 3@3, 4@4', '5')).toBe('Keep to 4 point loads at most.');
    expect(e('20', '4', '0', '20', '100 at 5', '5')).toBe('"100 at 5" is not a point load. Write each one as load@distance from the left support, such as 100@5.');
    expect(e('20', '4', '0', '20', '0@5', '5')).toBe('Keep every point load above 0 and up to 10000 kN. Loads act downward.');
    expect(e('20', '4', '0', '20', '20000@5', '5')).toBe('Keep every point load above 0 and up to 10000 kN. Loads act downward.');
    expect(e('20', '4', '0', '20', '100@20', '5')).toBe('Each point load must sit between the supports: a distance above 0 and below the span of 20 m.');
    expect(e('20', '4', '0', '20', '100@0', '5')).toBe('Each point load must sit between the supports: a distance above 0 and below the span of 20 m.');
    expect(e('20', '4', '0', '20', '', '5')).toBe('Add a uniform load or a point load, or the arch carries nothing.');
    expect(e('20', '4', '0', '20', '100@5', '21')).toBe('Type a section distance from 0 to the span of 20 m, measured from the left support.');
    expect(e('20', '4', '0', '20', '100@5', '')).toBe('Type a section distance from 0 to the span of 20 m, measured from the left support.');
    expect(ARCH_LIMITS.maxLoads).toBe(4);
  });

  it('practice questions match the solver', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const q of practiceSet(seed, 3, ['arch'])) {
        expect(q.kind).toBe('number');
        expect(Number.isFinite(q.value)).toBe(true);
        expect(Math.abs(Number(q.answer) - q.value!)).toBeLessThanOrEqual(q.tolerance!);
        expect(q.working.length).toBe(7);
      }
    }
  });
});
