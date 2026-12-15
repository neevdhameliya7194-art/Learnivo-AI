import { describe, expect, it } from 'vitest';
import { linearConvolution, parseCircConv, solveCircConv } from '../src/circconv';

const run = (x: string, h: string, N: string) => {
  const p = parseCircConv(x, h, N);
  if (!p.values) throw new Error(p.error);
  return solveCircConv(p.values);
};

/** Naive DFT, for an independent check through the convolution theorem. */
function dft(v: number[]): { re: number; im: number }[] {
  const N = v.length;
  return v.map((_, k) => {
    let re = 0;
    let im = 0;
    v.forEach((a, n) => {
      re += a * Math.cos((2 * Math.PI * k * n) / N);
      im -= a * Math.sin((2 * Math.PI * k * n) / N);
    });
    return { re, im };
  });
}

describe('Circular convolution', () => {
  it('{1, 2, 3, 4} ⊛ {1, 1, 1} with N = 4 wraps two samples', () => {
    const r = run('1 2 3 4', '1 1 1', '4');
    expect(r.y).toEqual([8, 7, 6, 9]);
    expect(r.linear).toEqual([1, 3, 6, 9, 7, 4]);
    expect(r.equal).toBe(false);
    expect(r.wraps).toEqual([
      { from: 4, to: 0, value: 7 },
      { from: 5, to: 1, value: 4 },
    ]);
    expect(r.matrix[0]).toEqual([1, 0, 1, 1]);
    expect(r.terms[0]).toBe('y[0] = 1×1 + 3×1 + 4×1 = 8');
    expect(r.answer).toBe('N = 4: y = x ⊛ h = {8, 7, 6, 9}. The linear convolution has L + M − 1 = 4 + 3 − 1 = 6 samples, {1, 3, 6, 9, 7, 4}; with N = 4 < 6, the last 2 samples wrap round and add to the first 2 (time aliasing). Use N ≥ 6 to get the linear result.');
  });

  it('textbook: {2, 1, 2, 1} ⊛ {1, 2, 3, 4} = {14, 16, 14, 16}', () => {
    expect(run('2 1 2 1', '1 2 3 4', '4').y).toEqual([14, 16, 14, 16]);
  });

  it('N ≥ L + M − 1 gives the linear result, with zeros after it', () => {
    const r = run('1 2 3 4', '1 1 1', '8');
    expect(r.equal).toBe(true);
    expect(r.y).toEqual([1, 3, 6, 9, 7, 4, 0, 0]);
    expect(r.terms[6]).toBe('y[6] = 0');
    expect(r.answer).toBe('N = 8: y = x ⊛ h = {1, 3, 6, 9, 7, 4, 0, 0}. The linear convolution has L + M − 1 = 4 + 3 − 1 = 6 samples, {1, 3, 6, 9, 7, 4}; since N ≥ 6, the circular result is the linear result followed by zeros: no time aliasing.');
    expect(run('1 2 3 4', '1 1 1', '6').answer).toContain('the circular result is the linear result: no time aliasing.');
  });

  it('one wrapped sample and negative values', () => {
    expect(run('1, 2, 3, 4', '{1, 1, 1}', '5').answer).toContain('the last sample wraps round and adds to y[0] (time aliasing)');
    const r = run('1 −1 2', '3 0 -2', '3');
    expect(r.y).toEqual([5, -7, 4]);
    expect(r.terms[1]).toBe('y[1] = (−1)×3 + 2×(−2) = −7');
  });

  it('matches the DFT product and the aliased linear result on random sequences', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 200; t++) {
      const x = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => Math.floor(rnd() * 11) - 5);
      const h = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => Math.floor(rnd() * 11) - 5);
      const N = Math.max(x.length, h.length) + Math.floor(rnd() * 10);
      const r = solveCircConv({ x, h, N });
      // Convolution theorem: DFT(y) = DFT(x)·DFT(h).
      const X = dft(r.xp);
      const H = dft(r.hp);
      const Y = dft(r.y);
      Y.forEach((v, k) => {
        expect(v.re).toBeCloseTo(X[k]!.re * H[k]!.re - X[k]!.im * H[k]!.im, 6);
        expect(v.im).toBeCloseTo(X[k]!.re * H[k]!.im + X[k]!.im * H[k]!.re, 6);
      });
      // Time aliasing: y[n] is the sum of linear samples at n, n + N, n + 2N…
      const lin = linearConvolution(x, h);
      const folded = new Array<number>(N).fill(0);
      lin.forEach((v, n) => (folded[n % N] = folded[n % N]! + v));
      expect(r.y).toEqual(folded);
      expect(r.equal).toBe(N >= x.length + h.length - 1);
      if (r.equal) expect(r.y.slice(0, lin.length)).toEqual(lin);
      // Circular convolution commutes.
      expect(solveCircConv({ x: h, h: x, N }).y).toEqual(r.y);
    }
  });

  it('clear mistakes', () => {
    const xs = 'Type x[n] as 1 to 12 numbers separated by spaces or commas, each between −1000 and 1000.';
    expect(parseCircConv('', '1', '2').error).toBe(xs);
    expect(parseCircConv('1 a 2', '1', '3').error).toBe(xs);
    expect(parseCircConv('1 2 3 4 5 6 7 8 9 10 11 12 13', '1', '13').error).toBe(xs);
    expect(parseCircConv('2000', '1', '1').error).toBe(xs);
    expect(parseCircConv('1 2', 'x', '2').error).toBe('Type h[n] as 1 to 12 numbers separated by spaces or commas, each between −1000 and 1000.');
    expect(parseCircConv('1 2 3', '1 1', '2').error).toBe('N is a whole number from 3 (the longer sequence) to 24.');
    expect(parseCircConv('1 2 3', '1 1', '25').error).toBe('N is a whole number from 3 (the longer sequence) to 24.');
    expect(parseCircConv('1 2 3', '1 1', '3.5').error).toBe('N is a whole number from 3 (the longer sequence) to 24.');
    expect(parseCircConv(' [1, 2.5] ', '-0 .5', ' 4 ').values).toEqual({ x: [1, 2.5], h: [0, 0.5], N: 4 });
  });
});
