import { describe, expect, it } from 'vitest';
import { eqAreaGain, parseEqArea, showEqArea, solveEqArea, type EqAreaInput } from '../src/equalarea';

const deg = (r: number) => (r * 180) / Math.PI;
const text = { pm: '1', p1: '2.1', p2: '0.808', p3: '1.5', h: '5', f: '60', tc: '0.2' };
const run = (o: Partial<typeof text> = {}) => {
  const p = parseEqArea({ ...text, ...o });
  if (!p.values) throw new Error(p.error);
  return solveEqArea(p.values);
};

describe('Equal-area criterion', () => {
  it('textbook values: a fault that stops all power, and one on a parallel line', () => {
    const a = run({ p2: '0', p3: '2.1' });
    expect(deg(a.delta0)).toBeCloseTo(28.44, 2);
    expect(deg(a.deltaCr!)).toBeCloseTo(81.7, 1);
    expect(a.tCr!).toBeCloseTo(0.222, 3);
    const b = run();
    expect(deg(b.deltaMax)).toBeCloseTo(138.19, 2);
    // By hand: cos δcr = (1.9155 − 1.1180 − 0.7105) / 0.692 = 0.126.
    expect(deg(b.deltaCr!)).toBeCloseTo(82.78, 1);
  });

  it('the critical time from energy agrees with trying clearing times on the swing curve', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const seen = { angle: 0, always: 0, never: 0 };
    for (let n = 0; n < 60; n++) {
      const pm = 0.3 + rnd();
      const p3 = pm * (1.05 + rnd());
      const base: EqAreaInput = { pm, p1: p3 * (1 + rnd()), p2: p3 * rnd() * 0.95, p3, h: 2 + rnd() * 6, f: 50, tc: 0.1 };
      const r = solveEqArea(base);
      seen[r.limit]++;
      // Independent simulation (symplectic Euler, small step): does the angle pass deltaMax?
      const lost = (tc: number) => {
        let [d, w] = [Math.asin(pm / base.p1), 0];
        for (let t = 0; t < 6; t += 0.0002) {
          w += 0.0002 * ((Math.PI * 50) / base.h) * (pm - (t < tc ? base.p2 : p3) * Math.sin(d));
          d += 0.0002 * w;
          if (d > r.deltaMax + 0.05 && t > tc) return true;
        }
        return false;
      };
      if (r.limit === 'angle') {
        expect(r.deltaCr!).toBeGreaterThan(r.delta0);
        expect(r.deltaCr!).toBeLessThan(r.deltaMax);
        if (r.tCr! < 3) {
          expect(lost(r.tCr! * 0.97)).toBe(false);
          expect(lost(r.tCr! * 1.03 + 0.001)).toBe(true);
        }
      } else expect([lost(0.02), lost(0.3), lost(1)]).toEqual(Array(3).fill(r.limit === 'never'));
    }
    expect(Math.min(seen.angle, seen.always, seen.never)).toBeGreaterThan(0);
  }, 30_000);

  it('areas balance at the peak, and the drawn curve reaches it', () => {
    const r = run({ tc: '0.25' });
    expect(r.stable).toBe(true);
    expect(r.gained + eqAreaGain(1, 1.5, r.deltaC, r.peak!)).toBeCloseTo(0, 9);
    expect(r.gained).toBeLessThan(r.available);
    expect(Math.max(...r.swing.map((p) => p.d))).toBeCloseTo(r.peak!, 2);
    const late = run({ tc: '0.6' });
    expect(late.stable).toBe(false);
    expect(late.gained).toBeGreaterThan(late.available);
    expect(late.answer).toMatch(/falls out of step\.$/);
  });

  it('time grows with the root of H, and shows a real minus', () => {
    expect(run({ h: '20' }).tCr! / run({ h: '5' }).tCr!).toBeCloseTo(2, 3);
    expect(showEqArea(-0.5)).toBe('−0.5');
  });

  it('clear mistakes', () => {
    const e = (o: Partial<typeof text>) => parseEqArea({ ...text, ...o }).error;
    expect(e({ pm: '0' })).toBe('The turbine power must be 0.05 to 10 per unit.');
    expect(e({ p1: '1' })).toBe('Before the fault the line must be able to carry more than the turbine power (at most 20 per unit).');
    expect(e({ p3: '2.2' })).toBe('After the fault the peak must be above the turbine power and not above the peak before the fault.');
    expect(e({ p2: '1.5' })).toBe('During the fault the peak must be 0 or more, and below the peak after the fault.');
    expect(e({ h: 'x' })).toBe('The inertia constant H must be 0.5 to 20 MJ/MVA.');
    expect(e({ f: '5' })).toBe('The frequency must be 10 to 100 Hz.');
    expect(e({ tc: '2' })).toBe('The clearing time must be 0.01 to 1 s.');
  });
});
