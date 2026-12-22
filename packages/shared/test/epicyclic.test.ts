import { describe, expect, it } from 'vitest';
import { parseEpicyclic, solveEpicyclic, type EpicyclicMember } from '../src/epicyclic';

const run = (sun: string, ring: string, planets: string, find: EpicyclicMember, s: string, r: string, a: string, torque = '10') => {
  const p = parseEpicyclic(sun, ring, planets, find, { sun: s, ring: r, arm: a }, torque);
  if (!p.values) throw new Error(p.error);
  return solveEpicyclic(p.values);
};

describe('Epicyclic gear train', () => {
  it('ring held: the arm turns at N·S/(S + R)', () => {
    const r = run('30', '70', '4', 'arm', '1000', '0', '');
    expect(r.planet).toBe(20);
    expect(r.speeds.arm).toBe(300);
    expect(r.planetSpeed).toBe(-750);
    expect(r.answer).toBe('With the ring held, the arm turns at 300 rpm, the same way as the sun: a reduction of 3.333 to 1.');
    expect(r.table).toEqual([
      ['Arm held, sun turned', '0', '700', '−1050', '−300'],
      ['Turn everything', '300', '300', '300', '300'],
      ['Add', '300', '1000', '−750', '0'],
    ]);
  });

  it('arm held is a plain reversing train; sun held is an overdrive', () => {
    const rev = run('30', '70', '4', 'ring', '700', '', '0');
    expect(rev.speeds.ring).toBe(-300);
    expect(rev.answer).toBe('With the arm held, the ring turns at −300 rpm, the opposite way to the sun: a reduction of 2.333 to 1.');
    const over = run('30', '70', '4', 'ring', '0', '', '700');
    expect(over.speeds.ring).toBe(1000);
    expect(over.answer).toBe('With the sun held, the ring turns at 1000 rpm, the same way as the arm: a speed-up of 1 to 1.429.');
  });

  it('two driven members, a direct drive and an output that stands still', () => {
    expect(run('30', '70', '4', 'arm', '500', '500', '').speeds.arm).toBe(500);
    expect(run('30', '70', '4', 'arm', '500', '500', '').answer).toBe('The arm turns at 500 rpm.');
    expect(run('30', '70', '4', 'arm', '700', '-300', '').answer).toBe('The arm stands still with these two speeds.');
  });

  it('meshing teeth keep the same pitch-line speed; torques and powers balance, on random trains', () => {
    let seed = 17;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    for (let t = 0; t < 200; t++) {
      const S = 10 + rnd(60);
      const P = 8 + rnd(40);
      const R = S + 2 * P;
      const find = (['sun', 'ring', 'arm'] as const)[rnd(3)]!;
      const v = () => String(1 + rnd(4000) - 2000 || 5);
      const r = run(String(S), String(R), '3', find, v(), v(), v(), String(rnd(50) - 25));
      const { sun, ring, arm } = r.speeds;
      // Relative to the arm: sun–planet mesh reverses, planet–ring mesh does not.
      expect((sun - arm) * S).toBeCloseTo(-(r.planetSpeed - arm) * P, 5);
      expect((r.planetSpeed - arm) * P).toBeCloseTo((ring - arm) * R, 5);
      expect(r.torques.sun + r.torques.ring + r.torques.arm).toBeCloseTo(0, 8);
      expect(r.powers.sun + r.powers.ring + r.powers.arm).toBeCloseTo(0, 4);
    }
  });

  it('checks that the planets can be assembled and do not touch', () => {
    expect(run('30', '70', '3', 'arm', '1', '0', '').lines[4]).toBe('3 equally spaced planets cannot be fitted: (30 + 70)/3 is not a whole number.');
    expect(run('30', '70', '4', 'arm', '1', '0', '').lines[4]).toBe('4 equally spaced planets fit: (30 + 70)/4 = 25 is a whole number and their tips clear.');
    expect(run('20', '100', '5', 'arm', '1', '0', '').lines[4]).toBe('5 planets would touch each other: there is no room between their tips.');
    expect(run('30', '70', '1', 'arm', '1', '0', '').lines[4]).toBe('One planet fits: (30 + 70)/1 = 100 is a whole number.');
  });

  it('clear mistakes', () => {
    const e = (sun: string, ring: string, n: string, s = '1', r = '0', torque = '1') => parseEpicyclic(sun, ring, n, 'arm', { sun: s, ring: r, arm: '' }, torque).error;
    expect(e('5', '70', '3')).toBe('The sun needs a whole number of teeth, at least 10.');
    expect(e('30', '400', '3')).toBe('The ring needs a whole number of teeth, at most 300.');
    expect(e('30', '40', '3')).toBe('The ring is too small: a planet of at least 8 teeth must fit, so the ring needs 46 teeth or more.');
    expect(e('30', '71', '3')).toBe('Ring teeth minus sun teeth must be even, because the planet has half of that difference.');
    expect(e('30', '70', '0')).toBe('Use 1 to 8 planets.');
    expect(e('30', '70', '3', 'fast')).toBe('The sun speed must be a number from −20000 to 20000 rpm.');
    expect(e('30', '70', '3', '0', '0')).toBe('Both given speeds are 0, so nothing turns. Make one of them different from 0.');
    expect(e('30', '70', '3', '1', '0', '')).toBe('The torque on the sun must be a number up to 100000 N·m.');
  });
});
