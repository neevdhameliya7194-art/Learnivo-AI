import { describe, expect, it } from 'vitest';
import { FLITCH_EXAMPLES, flitchMillion, parseFlitch, solveFlitch, type FlitchFields } from '../src/flitch';

const base = FLITCH_EXAMPLES[0]!.fields;
const run = (t: Partial<FlitchFields>) => {
  const p = parseFlitch({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveFlitch(p.values);
};

describe('flitched beam', () => {
  it('150 × 300 timber with two 10 × 300 plates', () => {
    const r = run({});
    expect(r.iWood).toBe(337.5e6);
    expect(r.iSteel).toBe(45e6);
    // An equal timber beam would be 150 + 20 × 20 = 550 mm broad.
    expect(r.iEqual).toBeCloseTo((550 * 300 ** 3) / 12, 0);
    expect(r.bySteel).toBeCloseTo(61.875, 9);
    expect(r.answer).toBe('The beam safely carries a moment of 61.88 kN·m, and the timber alone 18 kN·m. The steel reaches its limit first.');
    expect(r.share).toBeCloseTo(400 / 550, 12);
  });

  it('shorter plates let the timber work harder', () => {
    const r = run({ h: '200' });
    expect(r.limit).toBe('wood');
    expect(r.sWood).toBeCloseTo(8, 10);
    expect(r.sSteel).toBeCloseTo(20 * 8 * (100 / 150), 10);
    expect(flitchMillion(r.iWood)).toBe('337.5 × 10⁶');
  });

  it('thin slices give the same moment, with one strain line through both', () => {
    for (const e of FLITCH_EXAMPLES) {
      const r = run(e.fields);
      const { b, d, t, h, plates, m } = r.input;
      const N = 20000;
      let [sum, inSteel] = [0, 0];
      for (let i = 0; i < N; i++) {
        const y = -d / 2 + ((i + 0.5) * d) / N;
        const s = (r.sWood * y) / (d / 2);
        const steel = Math.abs(y) < h / 2 ? m * s * plates * t * (d / N) * y : 0;
        sum += s * b * (d / N) * y + steel;
        inSteel += steel;
      }
      expect(sum / 1e6 / r.safe).toBeCloseTo(1, 3);
      expect(inSteel / sum).toBeCloseTo(r.share, 3);
      expect(r.sWood).toBeLessThanOrEqual(r.input.wood * (1 + 1e-9));
      expect(r.sSteel).toBeLessThanOrEqual(r.input.steel * (1 + 1e-9));
    }
  });

  it('both limits together', () => {
    expect(run({ m: '20', wood: '8', steel: '160' }).answer).toContain('Timber and steel reach their limits together.');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<FlitchFields>) => parseFlitch({ ...base, ...t }).error;
    expect(bad({ b: '5' })).toBe('The timber breadth is from 20 to 1000 mm.');
    expect(bad({ d: '' })).toBe('The timber depth is from 20 to 2000 mm.');
    expect(bad({ t: '0' })).toBe('The plate thickness is from 1 to 100 mm.');
    expect(bad({ h: '310' })).toBe('The plate depth is from 10 mm to the timber depth, 300 mm.');
    expect(bad({ plates: '3' })).toBe('Use 1 plate in the middle or 2 plates at the sides.');
    expect(bad({ m: '60' })).toBe('The modular ratio is from 1 to 50.');
    expect(bad({ wood: '0' })).toBe('The safe stress in the timber is above 0 and at most 100 MPa.');
    expect(bad({ steel: '0' })).toBe('The safe stress in the steel is above 0 and at most 1000 MPa.');
  });
});
