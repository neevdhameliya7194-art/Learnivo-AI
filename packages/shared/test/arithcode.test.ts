import { describe, expect, it } from 'vitest';
import { arithCodeDecimal, parseArithCode, solveArithCode } from '../src/arithcode';

const run = (m: string, p: string) => {
  const q = parseArithCode(m, p);
  if (!q.values) throw new Error(q.error);
  return solveArithCode(q.values);
};

describe('Arithmetic coding', () => {
  it('BACA with probabilities 1/2, 1/4, 1/4', () => {
    const r = run('BACA', 'A 0.5, B 0.25, C 0.25');
    expect(r.rows.map((x) => [x.low, x.high])).toEqual([
      ['0.5', '0.75'],
      ['0.5', '0.625'],
      ['0.59375', '0.625'],
      ['0.59375', '0.609375'],
    ]);
    expect([r.bits, r.info, r.fixedBits]).toEqual(['100110', 6, 8]);
    expect(r.answer).toBe('BACA becomes the interval [0.59375, 0.609375). Its code is 100110 (6 bits), which is 0.59375.');
  });

  it('the textbook sequence 1 3 2 1 with 0.8, 0.02, 0.18 ends in [0.7712, 0.773504)', () => {
    const r = run('1321', '1 0.8; 2 0.02; 3 0.18');
    expect([r.low, r.high, r.width]).toEqual(['0.7712', '0.773504', '0.002304']);
    expect(r.rows[1]!.low).toBe('0.656');
  });

  it('weights are scaled to probabilities', () => {
    expect(run('BACA', 'A 2, B 1, C 1').bits).toBe('100110');
    expect(run('AB', 'A=1, B:2').slices[1]).toEqual({ symbol: 'B', from: 1 / 3, to: 1 });
  });

  it('decodes back, stays inside the interval and is the shortest safe code, on random messages', () => {
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    for (let t = 0; t < 300; t++) {
      const n = 2 + rnd(5);
      const syms = 'ABCDEF'.slice(0, n).split('');
      const w = syms.map(() => 1 + rnd(20));
      const total = w.reduce((a, b) => a + b, 0);
      const msg = Array.from({ length: 1 + rnd(7) }, () => syms[rnd(n)]).join('');
      const r = run(msg, syms.map((s, i) => `${s} ${w[i]}`).join(', '));
      expect(r.decode.map((d) => d.symbol).join('')).toBe(msg);
      // A plain floating-point coder agrees.
      let lo = 0;
      let wd = 1;
      for (const ch of msg) {
        const i = syms.indexOf(ch);
        lo += (wd * w.slice(0, i).reduce((a, b) => a + b, 0)) / total;
        wd *= w[i]! / total;
      }
      expect(r.widthValue).toBeCloseTo(wd, 12);
      const fits = (k: number, m: number) => m / 2 ** k >= lo - 1e-13 && (m + 1) / 2 ** k <= lo + wd + 1e-13;
      const k = r.bits.length;
      expect(fits(k, parseInt(r.bits, 2))).toBe(true);
      for (let j = 1; j < k; j++) for (const m of [Math.floor(lo * 2 ** j), Math.ceil(lo * 2 ** j)]) expect(m / 2 ** j >= lo + 1e-13 && (m + 1) / 2 ** j <= lo + wd - 1e-13).toBe(false);
      expect(k).toBeGreaterThanOrEqual(r.info - 1e-9);
      expect(k).toBeLessThan(r.info + 2 + 1e-9);
    }
  });

  it('writes exact decimals and handles a long, narrow message', () => {
    expect(arithCodeDecimal(1n, 3n, 4)).toBe('0.3333');
    expect(arithCodeDecimal(2n, 3n, 4)).toBe('0.6667');
    expect(arithCodeDecimal(1n, 1n, 4)).toBe('1');
    const r = run('BBBBBBBBBBBB', 'A 0.99, B 0.01');
    expect(r.decode.map((d) => d.symbol).join('')).toBe('BBBBBBBBBBBB');
    expect(r.width).toBe('0.000000000000000000000001');
  });

  it('clear mistakes', () => {
    const e = (m: string, p: string) => parseArithCode(m, p).error;
    expect(e('', 'A 1, B 1')).toBe('Type a short message, such as BACA.');
    expect(e('A B', 'A 1, B 1')).toBe('Use only letters and digits in the message, with no spaces.');
    expect(e('ABABABABABABA', 'A 1, B 1')).toBe('Use at most 12 symbols in the message.');
    expect(e('A', 'A 1')).toBe('Give at least two symbols with their probabilities, such as A 0.5, B 0.25, C 0.25.');
    expect(e('A', 'A 1, B 1, C 1, D 1, E 1, F 1, G 1')).toBe('Use at most 6 different symbols.');
    expect(e('A', 'A 1, B half')).toBe('"B half" is not a symbol with a probability. Write each one like A 0.5.');
    expect(e('A', 'A 1, A 2')).toBe('A is listed twice.');
    expect(e('A', 'A 0.12345, B 1')).toBe('Use at most 4 decimal places in a probability.');
    expect(e('A', 'A 0, B 1')).toBe('The probability of A must be more than 0.');
    expect(e('AZ', 'A 1, B 1')).toBe('Z is in the message but has no probability.');
  });
});
