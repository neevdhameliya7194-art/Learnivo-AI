import { describe, expect, it } from 'vitest';
import { AUTOXFMR_EXAMPLES, parseAutoXfmr, solveAutoXfmr } from '../src/autoxfmr';

const base = AUTOXFMR_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseAutoXfmr({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveAutoXfmr(p.values);
};

describe('Autotransformer', () => {
  it('250 V to 200 V at 10 kVA', () => {
    const r = run({});
    expect([r.ih, r.il, r.shared, r.sharedTurns, r.seriesTurns, r.conducted]).toEqual([40, 50, 10, 400, 100, 8]);
    expect(r.induced).toBeCloseTo(2, 12);
    expect(r.answer).toBe('The autotransformer needs 20% of the copper of a two-winding transformer: 80% is saved. The shared part of the winding carries 10 A, and the 200 V side 50 A.');
  });

  it('copper found by adding turns × current for every part of the winding', () => {
    for (const [v1, v2] of [[250, 200], [220, 275], [11000, 440], [100, 300]] as const) {
      const r = run({ v1: String(v1), v2: String(v2) });
      const auto = r.seriesTurns * r.ih + r.sharedTurns * r.shared;
      const two = r.input.turns * r.ih + r.sharedTurns * r.il;
      expect(auto / two).toBeCloseTo(r.copper, 12);
      // The ampere-turns of the two parts balance, and power in equals power out.
      expect(r.seriesTurns * r.ih).toBeCloseTo(r.sharedTurns * r.shared, 8);
      expect(r.vl * r.shared).toBeCloseTo((r.vh - r.vl) * r.ih, 6);
      expect(r.induced * 1000).toBeCloseTo(r.vl * r.shared, 6);
      expect(r.induced + r.conducted).toBeCloseTo(r.input.kva, 9);
    }
  });

  it('stepping up or down between the same voltages is the same machine', () => {
    const [up, down] = [run({ v1: '220', v2: '275' }), run({ v1: '275', v2: '220' })];
    expect([up.stepUp, down.stepUp]).toEqual([true, false]);
    expect([up.ih, up.il, up.copper]).toEqual([down.ih, down.il, down.copper]);
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseAutoXfmr({ ...base, ...t }).error;
    expect(bad({ v1: '0' })).toBe('The supply voltage is a number from 1 to 1000000 V.');
    expect(bad({ v2: 'x' })).toBe('The load voltage is a number from 1 to 1000000 V.');
    expect(bad({ v2: '250' })).toBe('The two voltages are equal, so no transformer is needed.');
    expect(bad({ v1: '1000', v2: '9' })).toBe('Keep one voltage within 100 times the other.');
    expect(bad({ kva: '' })).toBe('The load is a number from 0.01 to 1000000 kVA.');
    expect(bad({ turns: '5.5' })).toBe('The winding has 10 to 100000 turns (a whole number).');
  });
});
