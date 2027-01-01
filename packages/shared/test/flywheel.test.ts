import { describe, expect, it } from 'vitest';
import { FLYWHEEL_LIMITS, flywheelSigned, fmtFlywheel, parseFlywheel, solveFlywheel } from '../src/flywheel';

const run = (...a: Parameters<typeof parseFlywheel>) => {
  const p = parseFlywheel(...a);
  if (!p.values) throw new Error(p.error);
  return solveFlywheel(p.values);
};

describe('Flywheel from a turning moment diagram', () => {
  it('finds the greatest and least energy and sizes the flywheel', () => {
    const r = run('300', '+600 −1000 +800 −700 +900 −600', '2', '1');
    expect(r.points.map((p) => `${p.name}${flywheelSigned(p.energy)}`)).toEqual(['A0', 'B+600', 'C−400', 'D+400', 'E−300', 'F+600']);
    expect(r.maxNames).toEqual(['B', 'F']);
    expect(r.minNames).toEqual(['C']);
    expect(r.dE).toBe(1000);
    expect(r.omega).toBeCloseTo(31.4159, 4);
    expect(r.I).toBeCloseTo(1000 / (((2 * Math.PI * 300) / 60) ** 2 * 0.02), 9);
    expect(fmtFlywheel(r.I)).toBe('50.66');
    expect(r.mass).toBeCloseTo(r.I, 12);
    expect(r.N1).toBeCloseTo(303, 9);
    expect(r.N2).toBeCloseTo(297, 9);
    expect(r.answer).toBe(
      'The energy is greatest at B and F (+600 J relative to A) and least at C (−400 J relative to A), so ΔE = 1000 J. With ω = 31.42 rad/s and Cs = 0.02, I = ΔE/(ω²·Cs) = 50.66 kg·m², and a rim of radius 1 m needs a mass of 50.66 kg. The speed swings between 297 and 303 rpm.',
    );
  });

  it('matches a hand-worked textbook case (ΔE = 16 kJ at 150 rpm, ±1%)', () => {
    // Areas in J; cumulative: 0, −8000, 0, +8000 … greatest − least = 16 000 J.
    const r = run('150', '-8000 8000 8000 -8000', '2', '0.8');
    expect(r.dE).toBe(16000);
    const w = (2 * Math.PI * 150) / 60;
    expect(r.I).toBeCloseTo(16000 / (w * w * 0.02), 8);
    expect(r.mass).toBeCloseTo(r.I / 0.64, 8);
    expect(r.ke * 2 * r.cs).toBeCloseTo(r.dE, 6);
  });

  it('ΔE equals the largest absolute partial sum between two points (brute force, random cycles)', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 9);
      const a = Array.from({ length: n - 1 }, () => (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 900)));
      const last = -a.reduce((s, x) => s + x, 0);
      if (last === 0) continue;
      a.push(last);
      const r = solveFlywheel({ N: 600, areas: a, csPercent: 3, R: 0.5 });
      let best = 0;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j <= n; j++) best = Math.max(best, Math.abs(a.slice(i, j).reduce((s, x) => s + x, 0)));
      }
      // Any stretch of the cycle (including one wrapping past A) is a difference of two point energies.
      expect(r.dE).toBeCloseTo(best, 9);
      expect(r.I * r.omega ** 2 * r.cs).toBeCloseTo(r.dE, 6);
      expect(r.N1 - r.N2).toBeCloseTo(600 * 0.03, 9);
    }
  });

  it('a heavier flywheel is needed for a tighter speed band, and I scales with 1/N²', () => {
    const a = run('300', '+500 -500', '2', '1');
    const b = run('300', '+500 -500', '1', '1');
    const c = run('600', '+500 -500', '2', '1');
    expect(b.I).toBeCloseTo(2 * a.I, 9);
    expect(c.I).toBeCloseTo(a.I / 4, 9);
    expect(a.maxNames).toEqual(['B']);
    expect(a.minNames).toEqual(['A']);
  });

  it('accepts commas, decimals and the plain hyphen', () => {
    const r = run('250', '120.5, -60.25, -60.25', '1.5', '0.75');
    expect(r.input.areas).toEqual([120.5, -60.25, -60.25]);
    expect(r.dE).toBeCloseTo(120.5, 9);
  });

  it('rejects every kind of mistake with a friendly message', () => {
    expect(parseFlywheel('0', '+1 -1', '2', '1').error).toBe('The mean speed is a number of rpm, more than 0 and at most 100000.');
    expect(parseFlywheel('abc', '+1 -1', '2', '1').error).toContain('mean speed');
    expect(parseFlywheel('300', '  ', '2', '1').error).toBe('Type the areas between the turning moment curve and the mean torque line in joules, in order round the cycle, such as +600 −1000 +800 −400.');
    expect(parseFlywheel('300', '+600 -x', '2', '1').error).toBe('"−x" is not a number of joules. Write gains with + and losses with −.');
    expect(parseFlywheel('300', '+600 0 -600', '2', '1').error).toBe('An area cannot be 0: leave it out.');
    expect(parseFlywheel('300', '+2e9 -2e9', '2', '1').error).toContain('not a number');
    expect(parseFlywheel('300', '+2000000000 -2000000000', '2', '1').error).toBe(`Each area is at most ${FLYWHEEL_LIMITS.maxArea} J.`);
    expect(parseFlywheel('300', '+600', '2', '1').error).toBe('Use 2 to 12 areas.');
    expect(parseFlywheel('300', Array.from({ length: 13 }, (_, i) => (i % 2 ? '-1' : '+1')).join(' '), '2', '1').error).toBe('Use 2 to 12 areas.');
    expect(parseFlywheel('300', '+600 -500', '2', '1').error).toBe('Over one cycle the energy gained must equal the energy lost, but these areas add up to +100 J. Change one so they add up to 0.');
    expect(parseFlywheel('300', '+600 -700', '2', '1').error).toContain('add up to −100 J');
    expect(parseFlywheel('300', '+600 -600', '0', '1').error).toBe('The total fluctuation of speed is a percentage of the mean speed, more than 0 and at most 20.');
    expect(parseFlywheel('300', '+600 -600', '25', '1').error).toContain('at most 20');
    expect(parseFlywheel('300', '+600 -600', '2', '0').error).toBe('The mean radius of the rim is a number of metres, more than 0 and at most 10.');
    expect(parseFlywheel('300', '+600 -600', '2', '11').error).toContain('rim');
  });

  it('formats with 4 significant figures and a real minus sign', () => {
    expect(fmtFlywheel(-1234.567)).toBe('−1235');
    expect(fmtFlywheel(0)).toBe('0');
    expect(flywheelSigned(5)).toBe('+5');
    expect(flywheelSigned(-5)).toBe('−5');
  });
});
