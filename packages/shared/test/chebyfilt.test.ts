import { describe, expect, it } from 'vitest';
import { CHEB_EXAMPLES, chebLoss, chebT, parseChebFilt, solveChebFilt } from '../src/chebyfilt';

const run = (...a: Parameters<typeof parseChebFilt>) => {
  const p = parseChebFilt(...a);
  if (!p.values) throw new Error(p.error);
  return solveChebFilt(p.values);
};

describe('Chebyshev low-pass filter', () => {
  it('orders for 1 dB ripple and 40 dB at twice the edge', () => {
    const r = run('1', '40', '1', '2');
    expect(r.epsilon).toBeCloseTo(0.50885, 5);
    expect([r.order, r.butterOrder]).toEqual([5, 8]);
    expect(r.answer).toBe('A Chebyshev filter of order 5 is enough: it loses 45.31 dB at 2 kHz, where 40 dB is needed. A Butterworth filter would need order 8.');
  });

  it('the chosen order is the smallest that works, for both kinds', () => {
    for (const e of CHEB_EXAMPLES) {
      const r = run(e.ap, e.as, e.fp, e.fs);
      const w = r.input.fs / r.input.fp;
      expect(chebLoss(r.order, r.epsilon, w)).toBeGreaterThanOrEqual(r.input.as);
      expect(chebLoss(r.order - 1, r.epsilon, w)).toBeLessThan(r.input.as);
      expect(chebLoss(r.butterOrder, r.epsilon, w, 'butter')).toBeGreaterThanOrEqual(r.input.as);
      expect(chebLoss(r.butterOrder - 1, r.epsilon, w, 'butter')).toBeLessThan(r.input.as);
      expect(r.butterOrder).toBeGreaterThanOrEqual(r.order);
      expect(chebLoss(r.order, r.epsilon, r.f3 / r.input.fp)).toBeCloseTo(10 * Math.log10(2), 8);
    }
  });

  it('Tn follows T(n+1) = 2x·Tn − T(n−1), and the ripple never passes Ap', () => {
    for (const x of [0, 0.3, 0.9, 1, 1.4, 3]) {
      let [a, b] = [1, x];
      for (let n = 1; n < 9; n++) {
        expect(chebT(n, x) / Math.max(1, Math.abs(b))).toBeCloseTo(b / Math.max(1, Math.abs(b)), 9);
        [a, b] = [b, 2 * x * b - a];
      }
    }
    const r = run('1', '40', '1', '2');
    for (let i = 0; i <= 200; i++) expect(chebLoss(r.order, r.epsilon, i / 200)).toBeLessThanOrEqual(1 + 1e-9);
  });

  it('the poles give back the same loss', () => {
    for (const e of CHEB_EXAMPLES) {
      const r = run(e.ap, e.as, e.fp, e.fs);
      // |H(jw)|² = K ÷ Π|jw − p|², with K fixed by the value at the edge (loss Ap at w = 1).
      const prod = (w: number) => r.poles.reduce((s, p) => s * (p.re ** 2 + (w - p.im) ** 2), 1);
      for (const w of [0.2, 0.75, 1.3, 2.5]) expect(10 * Math.log10(prod(w) / prod(1)) + r.input.ap).toBeCloseTo(chebLoss(r.order, r.epsilon, w), 6);
      for (const p of r.poles) expect(p.re).toBeLessThan(0);
    }
  });

  it('clear mistakes', () => {
    expect(parseChebFilt('0', '40', '1', '2').error).toBe('The passband ripple is a number from 0.01 to 3 dB.');
    expect(parseChebFilt('1', '5', '1', '2').error).toBe('The stopband loss is a number from 10 to 100 dB.');
    expect(parseChebFilt('1', '40', '0', '2').error).toBe('The passband edge is a number from 0.001 to 1000000 kHz.');
    expect(parseChebFilt('1', '40', '2', '2').error).toBe('The stopband edge must be above the passband edge, and at most 100 times it.');
    expect(parseChebFilt('0.1', '80', '1', '1.05').error).toBe('This needs an order above 12. Move the edges apart or ask for less loss.');
  });
});
