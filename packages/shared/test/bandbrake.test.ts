import { describe, expect, it } from 'vitest';
import { parseBandBrake, solveBandBrake, type BandBrakeFields } from '../src/bandbrake';

const BASE: BandBrakeFields = { find: 'force', drum: '600', mu: '0.25', wrap: '270', a: '0', b: '125', lever: '750', given: '1671' };
const run = (f: Partial<BandBrakeFields>) => {
  const p = parseBandBrake({ ...BASE, ...f });
  if (!p.values) throw new Error(p.error);
  return solveBandBrake(p.values);
};

describe('Band brake', () => {
  it('simple band brake worked by hand: 35 kW at 200 rev/min', () => {
    // e^(0.25 × 4.712) = 3.248; T1 − T2 = 1671/0.3 = 5570 N; T2 = 2477.8 N, T1 = 8047.8 N.
    const r = run({});
    expect(r.ratio).toBeCloseTo(3.248, 3);
    const [cw, ccw] = r.sides;
    expect(cw.slack).toBeCloseTo(2477.8, 0);
    expect(cw.tight).toBeCloseTo(8047.8, 0);
    expect(cw.force).toBeCloseTo((2477.8 * 125) / 750, 0);
    expect(ccw.force).toBeCloseTo((8047.8 * 125) / 750, 0);
    expect(cw.locks || ccw.locks).toBe(false);
  });

  it('differential brake: less force one way, and locking at b = a·e^(μθ)', () => {
    const r = run({ a: '30', b: '150' });
    expect(r.sides[0].force!).toBeLessThan(r.sides[1].force!);
    expect(r.limit).toBeCloseTo(97.44, 1);
    expect(run({ a: '30', b: '98' }).sides[0].locks).toBe(false);
    const locked = run({ a: '30', b: '97' });
    expect(locked.sides[0]).toMatchObject({ locks: true, force: 0 });
    expect(locked.sides[1].locks).toBe(false);
    expect(run({ find: 'torque', given: '200', a: '30', b: '97' }).sides[0]).toMatchObject({ locks: true, torque: null, tight: null });
  });

  it('agrees with adding up the friction piece by piece round the drum, and the lever balances (300 random brakes)', () => {
    let seed = 9;
    const rnd = (lo: number, hi: number) => lo + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (hi - lo);
    for (let k = 0; k < 300; k++) {
      const a = rnd(0, 1) < 0.3 ? 0 : rnd(5, 60);
      const b = a + rnd(5, 200);
      const f = { drum: rnd(100, 900).toFixed(1), mu: rnd(0.1, 0.5).toFixed(3), wrap: rnd(90, 320).toFixed(1), a: a.toFixed(2), b: b.toFixed(2), lever: (b + rnd(50, 900)).toFixed(1), given: rnd(20, 800).toFixed(1) };
      const r = run({ ...f, find: 'torque' });
      const i = r.input;
      r.sides.forEach((s, n) => {
        if (s.locks) return;
        // Start at the slack end and let friction build the tension up in 2,000 pieces (midpoint rule).
        const step = (i.wrap * Math.PI) / 180 / 2000;
        let t = s.slack!;
        let torque = 0;
        for (let q = 0; q < 2000; q++) {
          const add = i.mu * step * t * (1 + (i.mu * step) / 2);
          t += add;
          torque += (add * i.drum) / 2000;
        }
        expect(t / s.tight!).toBeCloseTo(1, 5);
        expect(torque / s.torque!).toBeCloseTo(1, 5);
        const [left, right] = n === 0 ? [s.tight!, s.slack!] : [s.slack!, s.tight!];
        expect((i.given * i.lever + left * i.a) / (right * i.b)).toBeCloseTo(1, 9);
        // Going back from the torque gives the same force.
        expect(run({ ...f, find: 'force', given: String(Number(s.torque!.toPrecision(12))) }).sides[n]!.force! / i.given).toBeCloseTo(1, 6);
      });
    }
  });

  it('answers in words', () => {
    expect(run({ given: '400' }).answer).toMatch(/^For 400 N·m the hand needs [\d.]+ N when the drum turns clockwise, and [\d.]+ N when it turns anticlockwise\.$/);
    expect(run({ given: '400', a: '40', b: '100' }).answer).toMatch(/^For 400 N·m: turning clockwise the brake locks by itself, with no force\. Turning anticlockwise it needs [\d.]+ N\.$/);
  });

  it('clear mistakes', () => {
    const bad = (f: Partial<BandBrakeFields>) => parseBandBrake({ ...BASE, ...f }).error;
    expect(bad({ drum: '10' })).toBe('The drum diameter must be 50 to 5000 mm.');
    expect(bad({ mu: '1' })).toBe('The friction coefficient must be 0.05 to 0.8.');
    expect(bad({ wrap: '360' })).toBe('The band can touch 45° to 330° of the drum.');
    expect(bad({ a: 'x' })).toBe('The left distance a must be 0 to 2000 mm.');
    expect(bad({ b: '0' })).toBe('The right distance b must be 1 to 2000 mm.');
    expect(bad({ a: '125' })).toBe('b must be larger than a. Otherwise pushing the lever down loosens the band.');
    expect(bad({ lever: '100' })).toBe('The lever must reach at least to b, and be at most 5000 mm long.');
    expect(bad({ given: '0' })).toBe('The torque must be 1 to 1000000 N·m.');
    expect(bad({ find: 'torque', given: '' })).toBe('The hand force must be 1 to 1000000 N.');
  });
});
