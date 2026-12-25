import { describe, expect, it } from 'vitest';
import { CURMIRROR_EXAMPLES, mirrorAmps, mirrorCurrent, mirrorOhms, parseCurMirror, solveCurMirror } from '../src/curmirror';

const base = CURMIRROR_EXAMPLES[0];
const run = (o: Partial<Record<keyof typeof base, string>> = {}) => {
  const p = parseCurMirror({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveCurMirror(p.values);
};

describe('Current mirror', () => {
  it('10 V, 9.3 kΩ: 1 mA reference, base-current error 1/(1 + 2/β), then the Early effect', () => {
    const r = run();
    expect(r.iref).toBeCloseTo(1e-3, 12);
    expect(r.afterBase).toBeCloseTo(1e-3 / 1.02, 12);
    expect(r.iout).toBeCloseTo((1e-3 / 1.02) * 1.043, 12);
    expect(r.ro).toBeCloseTo(102000, 6);
    expect(r.answer).toBe('The reference current is 1 mA and the output is 1.023 mA at 5 V, 2.255% above the ideal 1 mA.');
  });

  it('twice the area with a low β: N/(1 + 3/β)', () => {
    const r = run(CURMIRROR_EXAMPLES[1]);
    expect(r.ideal).toBeCloseTo(2e-3, 12);
    expect(r.iout).toBeCloseTo(2e-3 / 1.06, 12);
    expect(r.earlyPct).toBeCloseTo(0, 12);
  });

  it('agrees with solving the node by hand: IREF = IC1 + IB1 + IB2 for every β and N', () => {
    for (let beta = 5; beta <= 500; beta += 45)
      for (let n = 1; n <= 10; n++) {
        const r = run({ beta: String(beta), ratio: String(n), vout: '0.7' });
        // Bisection on the collector current of the reference transistor.
        let lo = 0;
        let hi = r.iref;
        for (let i = 0; i < 100; i++) {
          const ic = (lo + hi) / 2;
          if (ic + ic / beta + (n * ic) / beta < r.iref) lo = ic;
          else hi = ic;
        }
        expect(r.iout).toBeCloseTo(n * lo, 12);
      }
  });

  it('ro is the slope of the output curve, and the largest load just reaches 0.2 V', () => {
    const r = run();
    expect(1 / (mirrorCurrent(r.input, 6) - mirrorCurrent(r.input, 5))).toBeCloseTo(r.ro, 3);
    expect(10 - r.maxLoad * mirrorCurrent(r.input, 0.2)).toBeCloseTo(0.2, 9);
  });

  it('out of range, and no Early effect', () => {
    expect(run(CURMIRROR_EXAMPLES[3])).toMatchObject({ saturated: true });
    expect(run(CURMIRROR_EXAMPLES[3]).answer).toBe('The reference current is 1 mA, but at 0.1 V the output transistor is saturated (it needs at least 0.2 V), so it no longer copies the current. In range it would give about 980.4 µA.');
    const r = run(CURMIRROR_EXAMPLES[2]);
    expect(r.ro).toBe(Infinity);
    expect(r.earlyPct).toBe(0);
    expect(run({ vout: '0.2' }).saturated).toBe(false);
  });

  it('units and mistakes', () => {
    expect([mirrorAmps(1.5), mirrorAmps(1e-3), mirrorAmps(2.5e-5), mirrorAmps(3e-9)]).toEqual(['1.5 A', '1 mA', '25 µA', '3 nA']);
    expect([mirrorOhms(470), mirrorOhms(102000), mirrorOhms(2.2e6), mirrorOhms(Infinity)]).toEqual(['470 Ω', '102 kΩ', '2.2 MΩ', 'infinite']);
    const e = (o: Partial<Record<keyof typeof base, string>>) => parseCurMirror({ ...base, ...o }).error;
    expect(e({ vcc: '0' })).toBe('The supply is a number of volts above 0 and at most 100.');
    expect(e({ r: '9.3x' })).toBe('The resistor is 1 Ω to 10 MΩ, such as 9300 or 9.3k.');
    expect(e({ vbe: '2' })).toBe('VBE is a number of volts above 0.2 and at most 1, usually 0.7.');
    expect(e({ vcc: '0.5' })).toBe('The supply must be above VBE (0.7 V), or no reference current flows.');
    expect(e({ beta: '0' })).toBe('β is a number from 1 to 2000, such as 100.');
    expect(e({ va: '5' })).toBe('The Early voltage is at least 10 V, such as 100. Leave it empty to ignore the Early effect.');
    expect(e({ ratio: '1.5' })).toBe('The area ratio N is a whole number from 1 to 10.');
    expect(e({ vout: '11' })).toBe('The output voltage is a number from 0 to the supply (10 V).');
  });
});
