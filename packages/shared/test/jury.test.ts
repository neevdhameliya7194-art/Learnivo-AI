import { describe, expect, it } from 'vitest';
import { juryPoly, parseJury, showJury, showJuryRoot, solveJury } from '../src/jury';

const run = (text: string) => {
  const p = parseJury(text);
  if (!p.values) throw new Error(p.error);
  return solveJury(p.values);
};

/** Multiply out (z − r₁)(z − r₂)… for real roots and conjugate pairs; returns highest power first. */
function fromRoots(real: number[], pairs: [number, number][]): number[] {
  let asc = [1];
  const mul = (f: number[]) => {
    const out = new Array(asc.length + f.length - 1).fill(0);
    asc.forEach((x, i) => f.forEach((y, j) => (out[i + j] += x * y)));
    asc = out;
  };
  for (const r of real) mul([-r, 1]);
  for (const [re, im] of pairs) mul([re * re + im * im, -2 * re, 1]);
  return [...asc].reverse();
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Jury stability test', () => {
  it("textbook quartic z⁴ − 1.2z³ + 0.07z² + 0.3z − 0.08 is stable (roots 0.8, ±0.5, 0.4)", () => {
    const r = run('1 -1.2 0.07 0.3 -0.08');
    expect(r.poly).toBe('z⁴ − 1.2z³ + 0.07z² + 0.3z − 0.08');
    expect(r.stable).toBe(true);
    expect(r.firstFail).toBeNull();
    expect(r.conditions.map((c) => c.label)).toEqual(['P(1) > 0', '(−1)⁴·P(−1) > 0', '|a₀| < a₄', '|b₀| > |b₃|', '|c₀| > |c₂|']);
    expect(r.conditions.map((c) => c.detail)).toEqual(['P(1) = 0.09', '(−1)⁴·P(−1) = 1.89', '|−0.08| = 0.08 against 1', '0.9936 against 0.204', '0.9456 against 0.315']);
    expect(r.table.map((t) => t.name)).toEqual(['a (z⁰ … z⁴)', 'a reversed', 'b (z⁰ … z³)', 'b reversed', 'c (z⁰ … z²)']);
    expect(r.table[2]!.values[0]).toBeCloseTo(-0.9936, 12);
    expect(r.table[2]!.values[3]).toBeCloseTo(-0.204, 12);
    expect(r.roots.map(showJuryRoot)).toEqual(['0.8', '0.5', '−0.5', '0.4']);
    expect(r.maxMag).toBeCloseTo(0.8, 9);
    expect(r.answer).toBe('Stable: all 5 Jury conditions hold, so every root of P(z) lies inside the unit circle.');
  });

  it('a second-order loop fails |a₀| < a₂ when the gain is too high', () => {
    const r = run('1 −0.264 1.16');
    expect(r.stable).toBe(false);
    expect(r.firstFail).toBe(3);
    expect(r.table).toHaveLength(2);
    expect(r.roots.map(showJuryRoot)).toEqual(['0.132 + 1.069j', '0.132 − 1.069j']);
    expect(r.answer).toBe('Not stable: condition 3, |a₀| < a₂, fails, so at least one root lies on or outside the unit circle.');
  });

  it('a real root at 1.2 makes P(1) negative', () => {
    const r = run('1, -1.3, -0.08, 0.24');
    expect(r.conditions[0]!.detail).toBe('P(1) = −0.14');
    expect(r.firstFail).toBe(1);
    expect(r.roots.map(showJuryRoot)).toEqual(['1.2', '0.5', '−0.4']);
  });

  it('complex roots outside the circle pass the first three tests but fail the table', () => {
    const r = run('1 0 1.17 -0.242');
    expect(r.conditions.slice(0, 3).every((c) => c.ok)).toBe(true);
    expect(r.conditions[3]).toEqual({ label: '|b₀| > |b₂|', detail: '0.9414 against 1.17', ok: false });
    expect(r.firstFail).toBe(4);
    expect(r.maxMag).toBeCloseTo(1.1, 9);
  });

  it('a negative leading coefficient is flipped; first order works', () => {
    const r = run('-2 1');
    expect(r.flipped).toBe(true);
    expect(r.poly).toBe('2z − 1');
    expect(r.stable).toBe(true);
    expect(r.table).toHaveLength(0);
    expect(r.roots.map(showJuryRoot)).toEqual(['0.5']);
    expect(run('1 -1.5').stable).toBe(false);
  });

  it('a root exactly on the unit circle is not counted as stable', () => {
    expect(run('1 -1').stable).toBe(false); // z = 1
    expect(run('1 0 1').stable).toBe(false); // z = ±j
    expect(run(fromRoots([0.5, -1], []).join(' ')).stable).toBe(false);
  });

  it('agrees with the roots on hundreds of random polynomials up to degree 6', () => {
    const r = rng(2026);
    let stableCount = 0;
    for (let t = 0; t < 600; t++) {
      const real: number[] = [];
      const pairs: [number, number][] = [];
      const degree = 1 + Math.floor(r() * 6);
      while (real.length + 2 * pairs.length < degree) {
        const mag = 0.1 + r() * 1.3;
        if (Math.abs(mag - 1) < 0.02) continue;
        if (degree - real.length - 2 * pairs.length >= 2 && r() < 0.5) {
          const th = r() * Math.PI;
          pairs.push([mag * Math.cos(th), mag * Math.sin(th)]);
        } else real.push(r() < 0.5 ? mag : -mag);
      }
      const expected = [...real.map(Math.abs), ...pairs.map(([a, b]) => Math.hypot(a, b))].every((m) => m < 1);
      const scale = r() < 0.5 ? 2 : -3;
      const coeffs = fromRoots(real, pairs).map((c) => c * scale);
      const res = solveJury({ coeffs });
      expect(res.stable, coeffs.join(' ')).toBe(expected);
      expect(res.roots).toHaveLength(degree);
      const largest = Math.max(...real.map(Math.abs), ...pairs.map(([a, b]) => Math.hypot(a, b)));
      expect(res.maxMag).toBeCloseTo(largest, 5);
      if (expected) stableCount++;
    }
    expect(stableCount).toBeGreaterThan(30);
  });

  it('formats numbers and polynomials', () => {
    expect(showJury(-0.0756)).toBe('−0.0756');
    expect(showJury(1e-13)).toBe('0');
    expect(showJury(1.23456)).toBe('1.235');
    expect(juryPoly([0.24, -0.08, -1.3, 1])).toBe('z³ − 1.3z² − 0.08z + 0.24');
    expect(juryPoly([-1, 0, 2.5])).toBe('2.5z² − 1');
    expect(showJuryRoot({ re: 0, im: -2, mag: 2 })).toBe('−2j');
  });

  it('explains every mistake', () => {
    expect(parseJury('  ').error).toBe('Type the coefficients of P(z) from the highest power down, such as 1 −1.3 −0.08 0.24.');
    expect(parseJury('1 x 2').error).toBe('"x" is not a number.');
    expect(parseJury('1 2e').error).toBe('"2e" is not a number.');
    expect(parseJury('1 2000').error).toBe('Keep each coefficient between −1000 and 1000.');
    expect(parseJury('3').error).toBe('Give 2 to 7 coefficients (a polynomial of degree 1 to 6).');
    expect(parseJury('1 1 1 1 1 1 1 1').error).toBe('Give 2 to 7 coefficients (a polynomial of degree 1 to 6).');
    expect(parseJury('0 1 0.5').error).toBe('The first coefficient (of the highest power of z) cannot be 0.');
    expect(parseJury('1 −0.5').values).toEqual({ coeffs: [1, -0.5] });
  });
});
