import { describe, expect, it } from 'vitest';
import { parseSs, showSs, solveSs } from '../src/sserror';

describe('steady-state error', () => {
  it('a type 1 system follows a step exactly and a ramp with a fixed error', () => {
    const r = solveSs({ num: [10], den: [1, 2, 0], amplitude: 1 });
    expect(r.answer).toBe('Type 1: Kp = ∞, Kv = 5, Ka = 0');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Open loop: G(s) = (10)/(s² + 2s), with unity feedback',
      'Poles of G(s) at the origin: 1, so this is a type 1 system.',
      'Position constant: Kp = lim(s→0) G(s) = ∞',
      'Velocity constant: Kv = lim(s→0) s·G(s) = 10/2 = 5',
      'Acceleration constant: Ka = lim(s→0) s²·G(s) = 0',
      'Step input of size 1: e(ss) = A/(1 + Kp) = 0',
      'Ramp input of slope 1: e(ss) = A/Kv = 1/5 = 0.2',
      'Parabolic input At²/2 with A = 1: e(ss) = A/Ka = ∞ (the error keeps growing)',
      'Closed loop: s² + 2s + 10 = 0 has every root in the left half-plane, so the system is stable and these errors are reached.',
    ]);
    expect([r.stepError, r.rampError, r.parabolaError]).toEqual([0, 0.2, Infinity]);
  });

  it('type 0 and type 2 systems', () => {
    const zero = solveSs({ num: [20], den: [1, 7, 10], amplitude: 1 });
    expect(zero.answer).toBe('Type 0: Kp = 2, Kv = 0, Ka = 0');
    expect(zero.lines[5]!.text).toBe('Step input of size 1: e(ss) = A/(1 + Kp) = 1/(1 + 2) = 0.3333');
    expect(zero.rampError).toBe(Infinity);
    const two = solveSs({ num: [5, 5], den: [1, 3, 0, 0], amplitude: 2 });
    expect(two.answer).toBe('Type 2: Kp = ∞, Kv = ∞, Ka = 1.667');
    expect(two.lines[7]!.text).toBe('Parabolic input At²/2 with A = 2: e(ss) = A/Ka = 2/1.667 = 1.2');
    expect([two.stepError, two.rampError]).toEqual([0, 0]);
    expect(two.parabolaError).toBeCloseTo(1.2, 12);
  });

  it('an unstable closed loop is said plainly', () => {
    const r = solveSs({ num: [10], den: [1, 2, 3, 0], amplitude: 1 });
    expect(r.stable).toBe(false);
    expect(r.answer).toBe('Type 1, but the closed loop is not stable');
    expect(r.lines[8]!.text).toBe(
      'Closed loop: s³ + 2s² + 3s + 10 = 0 has a root on or to the right of the imaginary axis, so the system is not stable. The output never settles and the errors above do not apply.',
    );
    // A gain that cancels the loop exactly: Kp = −1.
    const edge = solveSs({ num: [-10], den: [1, 7, 10], amplitude: 1 });
    expect(edge.kp).toBe(-1);
    expect(edge.stepError).toBe(Infinity);
    expect(edge.stable).toBe(false);
  });

  it('a common factor of s cancels, and a zero at the origin gives no constants', () => {
    const cancel = solveSs({ num: [3, 0], den: [1, 4, 0, 0], amplitude: 1 });
    expect(cancel.type).toBe(1);
    expect(cancel.lines[0]!.text).toBe('Open loop: G(s) = (3s)/(s³ + 4s²), with unity feedback; s cancels top and bottom');
    expect(cancel.answer).toBe('Type 1: Kp = ∞, Kv = 0.75, Ka = 0');
    const zero = solveSs({ num: [1, 0], den: [1, 2], amplitude: 1 });
    expect(zero.answer).toBe('Type 0: Kp = 0, Kv = 0, Ka = 0');
    expect(zero.stepError).toBe(1);
  });

  it('a larger gain gives a smaller ramp error', () => {
    let last = Infinity;
    for (const k of [1, 2, 5, 8]) {
      const r = solveSs({ num: [k], den: [1, 6, 0], amplitude: 1 });
      expect(r.stable).toBe(true);
      expect(r.rampError).toBeCloseTo(6 / k, 12);
      expect(r.rampError).toBeLessThan(last);
      last = r.rampError;
    }
  });

  it('parsing and mistakes', () => {
    expect(parseSs('10', '1, 2, 0', '1').values).toEqual({ num: [10], den: [1, 2, 0], amplitude: 1 });
    expect(parseSs('5 5', '1 3 0 0', '2').values).toEqual({ num: [5, 5], den: [1, 3, 0, 0], amplitude: 2 });
    expect(parseSs('', '1 2', '1').error).toBe('Type the numerator coefficients from the highest power down, such as 10 for a gain of 10.');
    expect(parseSs('10', '', '1').error).toBe('Type the denominator coefficients from the highest power down, such as 1 2 0 for s² + 2s.');
    expect(parseSs('10', '0 0', '1').error).toBe('The denominator cannot be 0.');
    expect(parseSs('10', '0 1 2', '1').error).toBe('Denominator: the first coefficient (the highest power) cannot be 0.');
    expect(parseSs('10', '1 x', '1').error).toBe('Denominator: "x" is not a number.');
    expect(parseSs('10', '1 2', '0').error).toBe('Input size must be more than 0.');
    expect(parseSs('10', '1 2', '').error).toBe('Type the size of the input (1 for a unit input).');
    expect(parseSs('1 2 3 4 5 6 7 8 9', '1 2', '1').error).toBe('Numerator: use a polynomial of degree 7 or less.');
    expect([showSs(Infinity), showSs(0), showSs(-1.23456)]).toEqual(['∞', '0', '−1.235']);
  });
});
