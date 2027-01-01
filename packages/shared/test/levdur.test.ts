import { describe, expect, it } from 'vitest';
import { LEVDUR_EXAMPLES, fmtLevdur, parseLevdur, solveLevdur, type LevdurFields } from '../src/levdur';

const base = LEVDUR_EXAMPLES[0]!.fields;
const run = (f: Partial<LevdurFields>) => {
  const p = parseLevdur({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveLevdur(p.values);
};

/** A second method: solve the normal equations Σ aj·r|i−j| = ri by Gaussian elimination. */
function normal(r: number[]) {
  const p = r.length - 1;
  const m = Array.from({ length: p }, (_, i) => [...Array.from({ length: p }, (_, j) => r[Math.abs(i - j)]!), r[i + 1]!]);
  for (let i = 0; i < p; i++) {
    let best = i;
    for (let q = i + 1; q < p; q++) if (Math.abs(m[q]![i]!) > Math.abs(m[best]![i]!)) best = q;
    [m[i], m[best]] = [m[best]!, m[i]!];
    for (let q = 0; q < p; q++) {
      if (q === i) continue;
      const f = m[q]![i]! / m[i]![i]!;
      for (let j = i; j <= p; j++) m[q]![j]! -= f * m[i]![j]!;
    }
  }
  return m.map((row, i) => row[p]! / row[i]!);
}

describe('Levinson–Durbin recursion', () => {
  it('second order by hand', () => {
    // k1 = 0.8, E1 = 0.36; k2 = (0.5 − 0.8 × 0.8) / 0.36 = −0.3889; a1 = 0.8 + 0.3889 × 0.8 = 1.1111.
    const r = run({});
    expect(r.rounds[0]).toMatchObject({ order: 1, k: 0.8 });
    expect(r.rounds[0]!.error).toBeCloseTo(0.36, 12);
    expect(r.rounds[1]!.k).toBeCloseTo(-0.14 / 0.36, 12);
    expect(r.a[0]).toBeCloseTo(10 / 9, 12);
    expect(r.error).toBeCloseTo(0.36 * (1 - (0.14 / 0.36) ** 2), 12);
    expect(r.next).toBeCloseTo((10 / 9) * 3 - (0.14 / 0.36) * 2, 12);
    expect(r.answer).toBe('Prediction leaves 30.56% of the power as error: 0.3056 instead of 1.');
  });

  it('a first-order signal needs one coefficient only, and white noise none', () => {
    const r = run(LEVDUR_EXAMPLES[1]!.fields);
    expect(r.a.map(fmtLevdur)).toEqual(['0.5', '0', '0']);
    expect(r.next).toBeCloseTo(3, 12);
    const w = run(LEVDUR_EXAMPLES[3]!.fields);
    expect(w.answer).toBe('Nothing can be predicted: the samples have no link with one another, so the best guess is always 0.');
    expect([w.gain, w.next]).toEqual([1, 0]);
  });

  it('agrees with the normal equations and with the error measured on real signals', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const x = Array.from({ length: 24 }, () => rnd() * 2 - 1);
      for (let i = 1; i < x.length; i++) x[i]! += 0.7 * x[i - 1]!;
      const p = 1 + Math.floor(rnd() * 6);
      const r = Array.from({ length: p + 1 }, (_, m) => x.reduce((s, v, i) => s + v * (x[i + m] ?? 0), 0));
      const o = solveLevdur({ r, recent: [] });
      normal(r).forEach((v, i) => expect(o.a[i]).toBeCloseTo(v, 8));
      // Run the predictor over the signal, with zeros before and after it.
      const at = (i: number) => x[i] ?? 0;
      let sum = 0;
      for (let n = 0; n < x.length + p; n++) sum += (at(n) - o.a.reduce((s, v, i) => s + v * at(n - 1 - i), 0)) ** 2;
      expect(o.error).toBeCloseTo(sum, 8);
      let before = r[0]!;
      for (const q of o.rounds) {
        expect(Math.abs(q.k)).toBeLessThan(1);
        expect(q.error).toBeLessThanOrEqual(before + 1e-12);
        before = q.error;
      }
    }
  });

  it('clear mistakes', () => {
    const err = (f: Partial<LevdurFields>) => parseLevdur({ ...base, ...f }).error;
    expect(err({ r: '1' })).toBe('Type 2 to 7 autocorrelation values, such as 1, 0.8, 0.5.');
    expect(err({ r: '1, x' })).toBe('"x" is not a number between −1000000 and 1000000.');
    expect(err({ r: '0, 0' })).toBe('r0 is the power of the signal, so it must be more than 0.');
    expect(err({ recent: '1' })).toBe('Give 2 latest samples, one for each coefficient, or leave the box empty.');
    expect(err({ r: '1, 1.2, 0' })).toBe('No signal has these values: k1 = 1.2, but it must lie between −1 and 1. Make r1 smaller.');
    expect(err({ r: '1, 0.9, 0' })).toBe('No signal has these values: k2 = −4.263, but it must lie between −1 and 1. Make r2 larger.');
    expect(run({ recent: '' }).next).toBeNull();
    for (const e of LEVDUR_EXAMPLES) expect(parseLevdur(e.fields).error).toBeUndefined();
  });
});
