import { describe, expect, it } from 'vitest';
import { RCBEAM_EXAMPLES, parseRcbeam, rcbeamLimit, rcbeamMoment, solveRcbeam, type RcbeamFields } from '../src/rcbeam';

const base = RCBEAM_EXAMPLES[0]!.fields;
const run = (t: Partial<RcbeamFields>) => {
  const p = parseRcbeam({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveRcbeam(p.values);
};

describe('reinforced concrete beam', () => {
  it('limits of the neutral axis printed in IS 456', () => {
    expect(rcbeamLimit(250)).toBeCloseTo(0.53, 2);
    expect(rcbeamLimit(415)).toBeCloseTo(0.48, 2);
    expect(rcbeamLimit(500)).toBeCloseTo(0.46, 2);
    // Limiting moment factors of the design aids: 0.149, 0.138 and 0.133 × fck·b·d².
    for (const [fy, k] of [[250, 0.149], [415, 0.138], [500, 0.133]] as const) {
      const r = run({ fy: String(fy) });
      expect(r.most / ((20 * 230 * 450 * 450) / 1e6)).toBeCloseTo(k, 2.5);
    }
  });

  it('three 16 mm bars in a 230 × 450 beam', () => {
    const r = run({});
    expect(r.steel).toBeCloseTo(603.186, 3);
    expect(r.axis).toBeCloseTo((0.87 * 415 * 603.18579) / (0.36 * 20 * 230), 4);
    expect(r.kind).toBe('under');
    expect(r.moment).toBeCloseTo((0.87 * 415 * 603.18579 * (450 - 0.42 * r.axis)) / 1e6, 6);
    expect(r.enough).toBe(true);
  });

  it('agrees with thin slices of the parabola-and-rectangle stress curve', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let under = 0;
    for (let i = 0; i < 300; i++) {
      const p = parseRcbeam({ b: String(200 + Math.floor(rnd() * 300)), d: String(300 + Math.floor(rnd() * 500)), bars: String(2 + Math.floor(rnd() * 5)), dia: String([12, 16, 20, 25][Math.floor(rnd() * 4)]), fck: String([20, 25, 30, 40][Math.floor(rnd() * 4)]), fy: String([250, 415, 500][Math.floor(rnd() * 3)]), need: '10' });
      if (!p.values) continue;
      const r = solveRcbeam(p.values);
      const { b, d, fck, fy } = p.values;
      // Force and its moment about the steel for a neutral axis x, from strains.
      const slices = (x: number) => {
        let force = 0;
        let moment = 0;
        for (let k = 0; k < 400; k++) {
          const up = ((k + 0.5) / 400) * x;
          const e = (0.0035 * up) / x;
          const stress = ((0.67 * fck) / 1.5) * (e >= 0.002 ? 1 : 1 - (1 - e / 0.002) ** 2);
          force += (stress * b * x) / 400;
          moment += (stress * b * x * (d - x + up)) / 400;
        }
        return { force, moment: moment / 1e6 };
      };
      if (r.kind !== 'under') {
        expect(Math.abs(slices(r.limit).moment / r.moment - 1)).toBeLessThan(0.012);
        continue;
      }
      under++;
      let lo = 0;
      let hi = d;
      for (let k = 0; k < 40; k++) {
        const x = (lo + hi) / 2;
        if (slices(x).force < 0.87 * fy * r.steel) lo = x;
        else hi = x;
      }
      expect(Math.abs(slices(lo).moment / r.moment - 1)).toBeLessThan(0.012);
      // The steel really has reached its yield strain.
      expect((0.0035 * (d - r.axis)) / r.axis).toBeGreaterThanOrEqual(0.002 + (0.87 * fy) / 200000 - 1e-9);
    }
    expect(under).toBeGreaterThan(100);
  });

  it('the steel worked out for a moment gives that moment back', () => {
    for (const need of [20, 60, 100, 128]) {
      const r = run({ need: String(need) });
      expect(rcbeamMoment(r.input, r.wanted!)).toBeCloseTo(need, 8);
      // The formula in Annex G of the code rounds its constant to 4.6.
      const annex = ((0.5 * 20) / 415) * (1 - Math.sqrt(1 - (4.6 * need * 1e6) / (20 * 230 * 450 * 450))) * 230 * 450;
      expect(Math.abs(annex / r.wanted! - 1)).toBeLessThan(0.02);
    }
    expect(run({ need: '200' }).wanted).toBeNull();
  });

  it('more steel than the limit adds nothing', () => {
    const a = run({ bars: '4', dia: '25' });
    expect(a.kind).toBe('over');
    expect(a.moment).toBeCloseTo(a.most, 10);
    expect(run({ bars: '5', dia: '25' }).moment).toBeCloseTo(a.moment, 10);
    expect(run(RCBEAM_EXAMPLES[2]!.fields).kind).toBe('under');
    const low = run(RCBEAM_EXAMPLES[3]!.fields);
    expect(low.steel).toBeLessThan(low.least);
    expect(low.answer).toBe('The beam can carry 57.53 kN·m, which is enough for 50 kN·m. There is less steel than the code allows, so it could snap as soon as the concrete cracks.');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<RcbeamFields>) => parseRcbeam({ ...base, ...t }).error;
    expect(bad({ b: '50' })).toBe('The width is from 100 to 2000 mm.');
    expect(bad({ d: 'x' })).toBe('The effective depth is from 100 to 3000 mm.');
    expect(bad({ bars: '2.5' })).toBe('Use 1 to 20 bars (a whole number).');
    expect(bad({ dia: '50' })).toBe('The bar diameter is from 6 to 40 mm.');
    expect(bad({ fck: '10' })).toBe('The concrete grade is from 15 to 60 N/mm².');
    expect(bad({ fy: '400' })).toBe('The steel grade is 250, 415 or 500 N/mm².');
    expect(bad({ need: '0' })).toBe('The design moment is above 0 and at most 100000 kN·m.');
    expect(bad({ bars: '10', dia: '25' })).toBe('These bars do not fit in one row across the width.');
  });
});
