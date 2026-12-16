import { describe, expect, it } from 'vitest';
import { parseSoftmax, solveSoftmax } from '../src/softmax';

const run = (z: string, k: string, t = '1') => {
  const p = parseSoftmax(z, k, t);
  expect(p.error).toBeUndefined();
  return solveSoftmax(p.values!);
};

describe('softmax and cross-entropy', () => {
  it('textbook logits 2, 1, 0.1 give 0.659, 0.2424, 0.0986', () => {
    const r = run('2, 1, 0.1', '1');
    expect(r.classes.map((c) => c.p)).toEqual([expect.closeTo(0.659001, 5), expect.closeTo(0.242433, 5), expect.closeTo(0.098566, 5)]);
    expect(r.loss).toBeCloseTo(0.417030, 5);
    expect(r.predicted).toBe(1);
    expect(r.classes.map((c) => c.grad)).toEqual([expect.closeTo(-0.340999, 5), expect.closeTo(0.242433, 5), expect.closeTo(0.098566, 5)]);
    expect(r.answer).toBe('Class 1 wins with p = 0.659. That is the true class, so the cross-entropy loss is 0.417.');
    expect(r.lines[0]).toBe('Subtract the largest logit, 2: 0, −1, −1.9 (this does not change the answer, it only stops e^z overflowing)');
  });

  it('a wrong prediction and a temperature', () => {
    const r = run('2 1 0.1', '3', '2');
    expect(r.predicted).toBe(1);
    expect(r.correct).toBe(false);
    // T = 2 halves the logits: softmax of 1, 0.5, 0.05.
    const e = [1, 0.5, 0.05].map(Math.exp);
    const s = e.reduce((a, b) => a + b, 0);
    expect(r.classes[2]!.p).toBeCloseTo(e[2]! / s, 12);
    expect(r.loss).toBeCloseTo(-Math.log(e[2]! / s), 12);
    expect(r.classes[0]!.grad).toBeCloseTo(e[0]! / s / 2, 12);
  });

  it('matches the naive formula, sums to 1, and the gradient matches finite differences', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let trial = 0; trial < 200; trial++) {
      const n = 2 + Math.floor(rnd() * 7);
      const z = Array.from({ length: n }, () => Number((rnd() * 20 - 10).toFixed(2)));
      const k = 1 + Math.floor(rnd() * n);
      const t = Number((0.2 + rnd() * 5).toFixed(2));
      const r = solveSoftmax({ logits: z, target: k, temperature: t });
      const e = z.map((v) => Math.exp(v / t));
      const s = e.reduce((a, b) => a + b, 0);
      for (const [i, c] of r.classes.entries()) expect(c.p).toBeCloseTo(e[i]! / s, 10);
      expect(r.classes.reduce((a, c) => a + c.p, 0)).toBeCloseTo(1, 12);
      expect(r.classes.reduce((a, c) => a + c.grad, 0)).toBeCloseTo(0, 12);
      expect(r.entropy).toBeLessThanOrEqual(Math.log(n) + 1e-12);
      const h = 1e-5;
      for (let i = 0; i < n; i++) {
        const up = [...z];
        const dn = [...z];
        up[i]! += h;
        dn[i]! -= h;
        const fd = (solveSoftmax({ logits: up, target: k, temperature: t }).loss - solveSoftmax({ logits: dn, target: k, temperature: t }).loss) / (2 * h);
        expect(r.classes[i]!.grad).toBeCloseTo(fd, 6);
      }
      // Adding a constant to every logit changes nothing.
      const moved = solveSoftmax({ logits: z.map((v) => v + 7), target: k, temperature: t });
      expect(moved.loss).toBeCloseTo(r.loss, 9);
    }
  });

  it('stays finite for huge logits and equal logits give a uniform answer', () => {
    const r = run('100 -100', '2');
    expect(r.classes[1]!.p).toBeGreaterThanOrEqual(0);
    expect(r.loss).toBeCloseTo(200, 9);
    const u = run('3 3 3 3', '2');
    for (const c of u.classes) expect(c.p).toBeCloseTo(0.25, 12);
    expect(u.predicted).toBe(1);
    expect(u.loss).toBeCloseTo(Math.log(4), 12);
    expect(u.entropy).toBeCloseTo(Math.log(4), 12);
  });

  it('clear mistakes', () => {
    const err = (z: string, k = '1', t = '1') => parseSoftmax(z, k, t).error;
    expect(err('')).toBe('Enter the logits (raw scores), for example 2, 1, 0.1.');
    expect(err('2 x')).toBe('"x" is not a number.');
    expect(err('2 101')).toBe('Keep each logit between −100 and 100.');
    expect(err('2')).toBe('Use 2 to 8 classes.');
    expect(err('1 2 3 4 5 6 7 8 9')).toBe('Use 2 to 8 classes.');
    expect(err('1 2 3', '4')).toBe('Enter the true class as a whole number from 1 to 3.');
    expect(err('1 2 3', '1.5')).toBe('Enter the true class as a whole number from 1 to 3.');
    expect(err('1 2 3', '1', '')).toBe('Enter the temperature T as a number (1 is plain softmax).');
    expect(err('1 2 3', '1', '0')).toBe('Keep the temperature between 0.05 and 100.');
    expect(err('1, −2; 3', '2', '0.5')).toBeUndefined();
  });
});
