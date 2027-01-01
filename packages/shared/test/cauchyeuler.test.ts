import { describe, expect, it } from 'vitest';
import { CAUCHY_EXAMPLES, cauchyAt, parseCauchy, solveCauchy } from '../src/cauchyeuler';

const run = (...a: Parameters<typeof parseCauchy>) => {
  const p = parseCauchy(...a);
  if (!p.values) throw new Error(p.error);
  return solveCauchy(p.values);
};

describe('Cauchy–Euler equation', () => {
  it('textbook cases', () => {
    const [real, twice, waves, damped] = CAUCHY_EXAMPLES.map((e) => run(e.a, e.b, e.y0, e.d0, e.x));
    expect(real!.general).toBe('y = C₁·x^4 + C₂·x^(−1)');
    expect(real!.answer).toBe('y = 0.5·x^4 + 0.5·x^(−1), so y(2) = 8.25.');
    expect(twice!.general).toBe('y = x^2·(C₁ + C₂·ln x)');
    expect(twice!.answer).toBe('y = x^2·(1 − 2·ln x), so y(2) = −1.545.');
    expect(waves!.general).toBe('y = C₁·cos(2 ln x) + C₂·sin(2 ln x)');
    expect(waves!.answer).toBe('y = cos(2 ln x), so y(20) = 0.9578.');
    expect(damped!.answer).toBe('y = x^(−0.5)·(cos(3 ln x) + 0.5·sin(3 ln x)), so y(20) = −0.1552.');
  });

  it('writes the roots 0 and 1 plainly', () => {
    expect(run('0', '0', '3', '2', '2').answer).toBe('y = 2·x + 1, so y(2) = 5.');
    expect(run('0', '0', '3', '2', '2').general).toBe('y = C₁·x + C₂');
    expect(run('1', '0', '0', '-1', '1').answer).toBe('y = −ln x, so y(1) = 0.');
    expect(run('1', '0', '0', '0', '3').answer).toBe('y = 0, so y(3) = 0.');
  });

  it('satisfies the equation and both starting values', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const seen = new Set<string>();
    for (let t = 0; t < 200; t++) {
      const n = (k: number) => Math.round((rnd() * 2 - 1) * k);
      const r = run(String(n(6)), String(n(9)), String(n(5)), String(n(5)), '2');
      seen.add(r.kind);
      const { a, b, y0, d0 } = r.input;
      const h = 1e-4;
      const at = (x: number) => cauchyAt(r, x);
      const d1 = (x: number) => (at(x + h) - at(x - h)) / (2 * h);
      const d2 = (x: number) => (at(x + h) - 2 * at(x) + at(x - h)) / h ** 2;
      expect(at(1)).toBeCloseTo(y0, 9);
      expect(d1(1)).toBeCloseTo(d0, 3);
      for (const x of [0.7, 1.6]) {
        const parts = [x * x * d2(x), a * x * d1(x), b * at(x)];
        const size = 1 + Math.max(...parts.map(Math.abs));
        expect(Math.abs(parts[0]! + parts[1]! + parts[2]!) / size).toBeLessThan(1e-3);
      }
    }
    expect([...seen].sort()).toEqual(['complex', 'double', 'real']);
  });

  it('clear mistakes', () => {
    expect(parseCauchy('x', '1', '1', '1', '1').error).toBe('a is a number from −20 to 20 and b from −100 to 100.');
    expect(parseCauchy('1', '1', '1', '500', '1').error).toBe('y(1) and y′(1) are numbers from −100 to 100.');
    expect(parseCauchy('1', '1', '1', '1', '0').error).toBe('x is a number from 0.1 to 50. The equation has no ordinary solution through x = 0.');
  });
});
