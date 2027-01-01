import { describe, expect, it } from 'vitest';
import { parseHit, solveHit } from '../src/restitution';

const run = (m1: number | string, u1: number | string, m2: number | string, u2: number | string, e: number | string) => {
  const p = parseHit({ m1: String(m1), u1: String(u1), m2: String(m2), u2: String(u2), e: String(e) });
  if (!p.values) throw new Error(p.error);
  return solveHit(p.values);
};

describe('Collision and restitution', () => {
  it('a worked example: 2 kg at 6 m/s hits 4 kg at rest, e = 0.5', () => {
    const r = run(2, 6, 4, 0, 0.5);
    expect([r.common, r.v1, r.v2]).toEqual([2, 0, 3]);
    expect(r.impulse).toBeCloseTo(12, 12);
    expect([r.before, r.after, r.lost]).toEqual([36, 18, 18]);
    expect(r.answer).toBe('After the impact body 1: at rest; body 2: 3 m/s to the right. 18 J of 36 J kinetic energy are lost, 50%.');
  });

  it('equal masses with e = 1 exchange their velocities', () => {
    const r = run(3, 5, 3, -2, 1);
    expect(r.v1).toBeCloseTo(-2, 12);
    expect(r.v2).toBeCloseTo(5, 12);
    expect(r.answer).toContain('No kinetic energy is lost');
  });

  it('e = 0: they stay together', () => {
    const r = run(1500, 20, 1000, 0, 0);
    expect([r.v1, r.v2]).toEqual([12, 12]);
    expect(r.answer).toBe('After the impact both move together: 12 m/s to the right. 120000 J of 300000 J kinetic energy are lost, 40%.');
  });

  it('a very heavy body acts like a wall', () => {
    const r = run(0.1, 10, 100000, 0, 0.8);
    expect(r.v1).toBeCloseTo(-8, 4);
  });

  it('momentum, restitution, energy and impulse hold on random impacts', () => {
    let seed = 31;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const [m1, m2] = [Number((0.1 + rnd() * 20).toFixed(2)), Number((0.1 + rnd() * 20).toFixed(2))];
      const u2 = Number((rnd() * 40 - 20).toFixed(1));
      const u1 = Number((u2 + 0.1 + rnd() * 20).toFixed(1));
      const e = Number(rnd().toFixed(2));
      const r = run(m1, u1, m2, u2, e);
      expect(m1 * r.v1 + m2 * r.v2).toBeCloseTo(m1 * u1 + m2 * u2, 8);
      expect(r.v2 - r.v1).toBeCloseTo(e * (u1 - u2), 9);
      expect((m1 * r.v1 ** 2 + m2 * r.v2 ** 2) / 2).toBeCloseTo(r.after, 7);
      expect(m2 * (r.v2 - u2)).toBeCloseTo(r.impulse, 8);
      expect(m1 * (u1 - r.v1)).toBeCloseTo(r.impulse, 8);
      expect(r.lost).toBeGreaterThanOrEqual(0);
    }
  });

  it('clear mistakes', () => {
    const ok = { m1: '1', u1: '2', m2: '1', u2: '0', e: '0.5' };
    expect(parseHit({ ...ok, m2: '0' }).error).toBe('Each mass must be 0.001 to 100000 kg.');
    expect(parseHit({ ...ok, u1: 'fast' }).error).toBe('Each velocity must be a number from −1000 to 1000 m/s.');
    expect(parseHit({ ...ok, e: '1.2' }).error).toBe('The coefficient of restitution e must be 0 to 1.');
    expect(parseHit({ ...ok, u2: '2' }).error).toBe('Body 1 is on the left, so it only catches body 2 if u1 is larger than u2.');
    expect(parseHit({ ...ok, u2: '−3' }).values?.u2).toBe(-3);
  });
});
