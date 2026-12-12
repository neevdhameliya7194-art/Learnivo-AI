import { describe, expect, it } from 'vitest';
import { notchDischarge, parseNotch, solveNotch } from '../src/notch';

const run = (...a: Parameters<typeof parseNotch>) => {
  const p = parseNotch(...a);
  if (!p.values) throw new Error(p.error);
  return solveNotch(p.values);
};

describe('Notches and weirs', () => {
  it('textbook rectangular notch 2 m wide, 300 mm head, Cd 0.6 gives 0.582 m³/s', () => {
    const r = run('rectangular', '2', '', '0.6', '30', '0');
    expect(r.q).toBeCloseTo(0.5823, 4);
    expect(r.answer).toBe('Discharge 0.5823 m³/s (582.3 L/s) over the rectangular notch with 30 cm of head.');
    expect(r.sensitivity).toBe(1.5);
    expect(r.francis).toBeCloseTo(1.84 * 2 * 0.3 ** 1.5, 12);
  });

  it('textbook right-angled V-notch, 20 cm head, Cd 0.6 gives 25.36 L/s', () => {
    const r = run('triangular', '', '90', '0.6', '20', '');
    expect(r.q * 1000).toBeCloseTo(25.36, 2);
    expect(r.sensitivity).toBe(2.5);
    expect(r.surface).toBeCloseTo(0.4, 12);
    expect(r.francis).toBeUndefined();
  });

  it('a trapezoidal notch is a rectangular notch plus a V-notch', () => {
    const t = run('trapezoidal', '0.4', '90', '0.62', '20', '');
    const rect = run('rectangular', '0.4', '', '0.62', '20', '0');
    const vee = run('triangular', '', '90', '0.62', '20', '');
    expect(t.q).toBeCloseTo(rect.q + vee.q, 12);
    expect(t.surface).toBeCloseTo(0.8, 12);
    expect(t.sensitivity).toBeGreaterThan(1.5);
    expect(t.sensitivity).toBeLessThan(2.5);
  });

  it('matches strip-by-strip integration of b(y) √(2g(H − y)) on random notches', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const kinds = ['rectangular', 'triangular', 'trapezoidal'] as const;
    for (let t = 0; t < 60; t++) {
      const kind = kinds[t % 3]!;
      const b = 0.1 + rnd() * 2;
      const theta = 20 + rnd() * 140;
      const cd = 0.55 + rnd() * 0.4;
      const h = 2 + rnd() * 60;
      const r = run(kind, String(b), String(theta), String(cd), String(h), '0');
      const H = h / 100;
      const tanHalf = Math.tan((theta * Math.PI) / 360);
      const width = (y: number) => (kind === 'triangular' ? 0 : b) + (kind === 'rectangular' ? 0 : 2 * y * tanHalf);
      const N = 20000;
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const y = ((i + 0.5) / N) * H;
        sum += width(y) * Math.sqrt(2 * 9.81 * (H - y)) * (H / N);
      }
      expect(r.q / (cd * sum)).toBeCloseTo(1, 3);
      // Head doubled: Q × 2^1.5 for a rectangle, × 2^2.5 for a V-notch.
      const q2 = notchDischarge(r.input, 2 * H);
      if (kind === 'rectangular') expect(q2 / r.q).toBeCloseTo(2 ** 1.5, 9);
      if (kind === 'triangular') expect(q2 / r.q).toBeCloseTo(2 ** 2.5, 9);
    }
  });

  it('end contractions reduce the Francis discharge', () => {
    const r0 = run('rectangular', '1', '', '0.62', '25', '0');
    const r2 = run('rectangular', '1', '', '0.62', '25', '2');
    expect(r2.francis!).toBeLessThan(r0.francis!);
    expect(r2.francis).toBeCloseTo(1.84 * (1 - 0.05) * 0.25 ** 1.5, 12);
    expect(r2.lines.at(-2)).toBe('Francis check with n = 2 end contractions: Q = 1.84 (b − 0.1 n H) H^1.5 = 1.84 × 0.95 × 0.25^1.5 = 0.2185 m³/s');
  });

  it('clear mistakes', () => {
    expect(parseNotch('rectangular', '', '', '0.6', '30', '0').error).toBe('Enter the crest width b (m) as a number.');
    expect(parseNotch('trapezoidal', '0', '90', '0.6', '30', '').error).toBe('Keep the crest width b (m) between 0.01 and 50.');
    expect(parseNotch('triangular', '', '180', '0.6', '30', '').error).toBe('Keep the notch angle θ (degrees) between 1 and 170.');
    expect(parseNotch('triangular', '', 'x', '0.6', '30', '').error).toBe('Enter the notch angle θ (degrees) as a number.');
    expect(parseNotch('triangular', '', '90', '1.5', '30', '').error).toBe('Keep the coefficient of discharge between 0.3 and 1.');
    expect(parseNotch('triangular', '', '90', '0.6', '0', '').error).toBe('Keep the head H (cm) between 0.1 and 500.');
    expect(parseNotch('rectangular', '2', '', '0.6', '30', '3').error).toBe('The number of end contractions is 0, 1 or 2.');
    expect(parseNotch('rectangular', '0.05', '', '0.6', '300', '2').error).toBe('The head is too large for this narrow notch: b − 0.1 n H must stay above zero.');
    // The angle is ignored for a rectangular notch and the width for a V-notch.
    expect(parseNotch('rectangular', '2', 'junk', '0.6', '30', '0').error).toBeUndefined();
    expect(parseNotch('triangular', 'junk', '90', '0.6', '30', 'x').error).toBeUndefined();
  });
});
