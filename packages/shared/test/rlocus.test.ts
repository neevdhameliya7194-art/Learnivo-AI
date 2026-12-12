import { describe, expect, it } from 'vitest';
import { parseRlocus, rlocusCx, solveRlocus, type Cx } from '../src/rlocus';

const run = (p: string, z = '', k = '1') => {
  const x = parseRlocus(p, z, k);
  if (!x.values) throw new Error(x.error);
  return solveRlocus(x.values);
};

const mul = (a: Cx, b: Cx): Cx => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const prodDiff = (s: Cx, rs: Cx[]) => rs.reduce<Cx>((acc, r) => mul(acc, { re: s.re - r.re, im: s.im - r.im }), { re: 1, im: 0 });

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Root locus', () => {
  it('K/(s(s+2)(s+4)): textbook rules', () => {
    const r = run('0, -2, -4', '', '10');
    expect(r.centroid).toBeCloseTo(-2, 12);
    expect(r.angles).toEqual([60, 180, 300]);
    expect(r.segments).toEqual([
      [-Infinity, -4],
      [-2, 0],
    ]);
    expect(r.breakaway).toHaveLength(1);
    expect(r.breakaway[0]!.s).toBeCloseTo(-2 + 2 / Math.sqrt(3), 6);
    expect(r.crossings).toHaveLength(1);
    expect(r.crossings[0]!.w).toBeCloseTo(Math.sqrt(8), 6);
    expect(r.crossings[0]!.k).toBeCloseTo(48, 6);
    expect(r.stable).toBe(true);
    expect(r.answer).toBe('3 branches; asymptotes at 60°, 180°, 300° from −2; breakaway at −0.8453; crosses the imaginary axis at ±2.828j when K = 48.');
  });

  it('stability changes exactly at the crossing gain', () => {
    expect(run('0, -2, -4', '', '47.5').stable).toBe(true);
    expect(run('0, -2, -4', '', '48.5').stable).toBe(false);
    expect(run('0, -1±1j', '', '3.9').stable).toBe(true);
    expect(run('0, -1±1j', '', '4.1').stable).toBe(false);
  });

  it('K(s+2)/(s(s+1)): breakaway and break-in on a circle', () => {
    const r = run('0 -1', '-2');
    expect(r.breakaway.map((b) => b.s)).toEqual([expect.closeTo(-2 + Math.sqrt(2), 6), expect.closeTo(-2 - Math.sqrt(2), 6)]);
    // Every complex point of the locus lies on the circle |s + 2| = √2.
    for (const b of r.branches) for (const p of b) if (Math.abs(p.im) > 1e-3) expect(Math.hypot(p.re + 2, p.im)).toBeCloseTo(Math.sqrt(2), 4);
  });

  it('angle of departure from complex poles', () => {
    expect(run('0, -1±1j').departures[0]!.angle).toBeCloseTo(-45, 6);
    expect(run('-1±2j, -4', '-6').departures[0]!.angle).toBeCloseTo(180 + (Math.atan2(2, 5) - Math.PI / 2 - Math.atan2(2, 3)) * (180 / Math.PI), 6);
  });

  it('an unstable open-loop pole: the locus crosses at the origin', () => {
    const r = run('1, -3', '-1', '5');
    expect(r.crossings[0]).toEqual({ w: 0, k: 3 });
    expect(r.answer).toContain('crosses the imaginary axis at s = 0 when K = 3');
    expect(run('1, -3', '-1', '2.9').stable).toBe(false);
    expect(r.stable).toBe(true);
  });

  it('every traced point satisfies the magnitude and angle conditions', () => {
    const g = rng(9);
    for (let t = 0; t < 20; t++) {
      const poles: Cx[] = Array.from({ length: 2 + Math.floor(g() * 3) }, () => ({ re: Math.round(-8 * g() * 4) / 4, im: 0 }));
      if (new Set(poles.map((p) => p.re)).size !== poles.length) continue;
      const zeros: Cx[] = g() < 0.5 ? [] : [{ re: -9.5, im: 0 }];
      const r = run(poles.map((p) => p.re).join(','), zeros.map((z) => z.re).join(','));
      for (const b of r.branches)
        for (const s of b.slice(1)) {
          const d = prodDiff(s, poles);
          const n = prodDiff(s, zeros);
          const k = -(d.re * n.re + d.im * n.im) / (n.re * n.re + n.im * n.im);
          const kim = -(d.im * n.re - d.re * n.im) / (n.re * n.re + n.im * n.im);
          // K = −D/N is real and positive on the locus.
          expect(Math.abs(kim)).toBeLessThan(1e-5 * Math.max(1, Math.abs(k)));
          expect(k).toBeGreaterThan(-1e-6);
        }
      // Breakaway gain is the local maximum of K on its real segment.
      for (const bp of r.breakaway) {
        const kOf = (x: number) => -prodDiff({ re: x, im: 0 }, poles).re / prodDiff({ re: x, im: 0 }, zeros).re;
        expect(kOf(bp.s)).toBeCloseTo(bp.k, 6);
      }
    }
  }, 30_000); // Brute-force check: slow on a busy laptop, so not the 5 s default.

  it('formats complex numbers', () => {
    expect(rlocusCx({ re: -1, im: 2 })).toBe('−1 + 2j');
    expect(rlocusCx({ re: 0, im: -1.5 })).toBe('−1.5j');
    expect(rlocusCx({ re: 3, im: 0 })).toBe('3');
    expect(parseRlocus('-1 ± 2 j', '', '1').values!.poles).toEqual([
      { re: -1, im: 2 },
      { re: -1, im: -2 },
    ]);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseRlocus('', '', '1').error).toBe('Type at least one open-loop pole, such as 0, −2, −4.');
    expect(parseRlocus('0 1 2 3 4 5 6', '', '1').error).toBe('Use at most 6 poles (a ± pair counts as two).');
    expect(parseRlocus('0 -1', '-2 -3', '1').error).toBe('Use fewer zeros than poles, so that G(s)H(s) is strictly proper.');
    expect(parseRlocus('0 -1 -2', '-1', '1').error).toBe('A zero at −1 cancels a pole there; remove both.');
    expect(parseRlocus('0 x', '', '1').error).toBe('"x" in the poles is not a number.');
    expect(parseRlocus('0 2j', '', '1').error).toBe('Write complex poles as a conjugate pair with ±, such as −1±2j.');
    expect(parseRlocus('0 -1±0j', '', '1').error).toBe('In the poles, "-1±0j" has no imaginary part; write it as a real number.');
    expect(parseRlocus('0 -60', '', '1').error).toBe('Keep the poles within 50 of the origin.');
    expect(parseRlocus('0 -1', '', '-2').error).toBe('Type a gain K of 0 or more for the closed-loop poles.');
    expect(parseRlocus('0 -1', '', '2e7').error).toBe('Keep K at or below 1,000,000.');
  });
});
