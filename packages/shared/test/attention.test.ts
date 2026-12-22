import { describe, expect, it } from 'vitest';
import { parseAttention, solveAttention } from '../src/attention';

const run = (...a: Parameters<typeof parseAttention>) => {
  const p = parseAttention(...a);
  if (!p.values) throw new Error(p.error);
  return solveAttention(p.values);
};
const I2 = '1 0; 0 1';

describe('Scaled dot-product attention', () => {
  it('identity matrices give softmax(1/√2, 0)', () => {
    const r = run('a b', I2, I2, I2, false, true);
    const w = Math.exp(Math.SQRT1_2) / (Math.exp(Math.SQRT1_2) + 1);
    expect(r.rows[0]!.weights[0]).toBeCloseTo(w, 12);
    expect(r.rows[1]!.output[1]).toBeCloseTo(w, 12);
    expect(r.rows[0]!.note).toBe('a: q·k = [1, 0]; divided by √2 = [0.7071, 0]; softmax = [0.6698, 0.3302]; output = [0.6698, 0.3302].');
    expect(r.answer).toBe('The last token, “b”, attends mostly to “b” (weight 0.6698). Its output is [0.3302, 0.6698].');
  });

  it('scaled scores 14 and 12 give the well-known weights 0.88 and 0.12', () => {
    // d_k = 4, so scores of 28 and 24 become 14 and 12.
    const r = run('x y', '2 2 2 2; 0 0 0 0', '14 0 0 0; 12 0 0 0', '1; 0', false, true);
    expect(r.rows[0]!.scaledScores).toEqual([14, 12]);
    expect(r.rows[0]!.weights[0]).toBeCloseTo(0.8808, 4);
    expect(r.answer).toBe('The last token, “y”, attends equally to every token (weight 0.5 each). Its output is [0.5].');
  });

  it('the causal mask hides later tokens and leaves the last row unchanged', () => {
    const args = ['a b c', '1 2; 0 1; 1 1', '1 0; 2 1; 0 3', '1 0; 0 1; 5 5'] as const;
    const open = run(...args, false, true);
    const masked = run(...args, true, true);
    expect(masked.rows[0]!.weights).toEqual([1, 0, 0]);
    expect(masked.rows[0]!.output).toEqual([1, 0]);
    expect(masked.rows[1]!.weights[2]).toBe(0);
    expect(masked.rows[2]!.weights).toEqual(open.rows[2]!.weights);
    expect(masked.rows[0]!.note).toContain('q·k = [1, −∞, −∞]');
  });

  it('matches a direct calculation on random matrices; weights are positive and sum to 1', () => {
    let seed = 3;
    const rnd = () => {
      seed = (seed * 48271) % 2147483647;
      return Math.round((seed / 2147483647) * 80 - 40) / 10;
    };
    for (let t = 0; t < 100; t++) {
      const n = 2 + (t % 4);
      const dk = 1 + (t % 3);
      const mat = (cols: number) => Array.from({ length: n }, () => Array.from({ length: cols }, rnd));
      const [q, k, v] = [mat(dk), mat(dk), mat(2)];
      const text = (m: number[][]) => m.map((row) => row.join(' ')).join('; ');
      const r = run('a b c d e'.split(' ').slice(0, n).join(' '), text(q), text(k), text(v), false, true);
      const flat = run('a b c d e'.split(' ').slice(0, n).join(' '), text(q), text(k), text(v), false, false);
      for (let i = 0; i < n; i++) {
        const e = k.map((key) => Math.exp(key.reduce((s, x, d) => s + x * q[i]![d]!, 0) / Math.sqrt(dk)));
        const z = e.reduce((a, b) => a + b, 0);
        e.forEach((x, j) => expect(r.rows[i]!.weights[j]).toBeCloseTo(x / z, 10));
        expect(r.rows[i]!.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
        for (let d = 0; d < 2; d++) expect(r.rows[i]!.output[d]).toBeCloseTo(e.reduce((s, x, j) => s + (x / z) * v[j]![d]!, 0), 9);
        // Without scaling the largest weight never gets smaller.
        expect(Math.max(...flat.rows[i]!.weights)).toBeGreaterThanOrEqual(Math.max(...r.rows[i]!.weights) - 1e-12);
      }
    }
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseAttention>) => parseAttention(...a).error;
    expect(e('a', I2, I2, I2, false, true)).toBe('Type 2 to 5 tokens separated by spaces, such as the cat sat.');
    expect(e('a extraordinary', I2, I2, I2, false, true)).toBe('"extraordinary" is too long. Use tokens of at most 8 characters.');
    expect(e('a b', '1 0', I2, I2, false, true)).toBe('Q needs one row per token: 2 rows separated by semicolons, not 1.');
    expect(e('a b', I2, '1 x; 0 1', I2, false, true)).toBe('"x" in K is not a number.');
    expect(e('a b', I2, I2, '1; 99', false, true)).toBe('Keep the numbers in V between −20 and 20.');
    expect(e('a b', '1 1 1 1 1; 1 1 1 1 1', I2, I2, false, true)).toBe('Use at most 4 numbers in each row of Q.');
    expect(e('a b', '1 0; 1', I2, I2, false, true)).toBe('Every row of Q must have the same number of values.');
    expect(e('a b', I2, '1; 2', I2, false, true)).toBe('Q and K must have rows of the same length to be multiplied; Q has 2 and K has 1.');
  });
});
