import { describe, expect, it } from 'vitest';
import { SKINEFF_EXAMPLES, parseSkineff, skinDensity, skinDepth, skinRatio, solveSkineff, type SkineffFields } from '../src/skineff';

const base = SKINEFF_EXAMPLES[0]!.fields;
const run = (t: Partial<SkineffFields>) => {
  const p = parseSkineff({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveSkineff(p.values);
};

/** The field equation J″ + J′ ÷ r = 2j·x²·J stepped outwards from the centre, with no Bessel functions. */
function integrate(x: number) {
  const N = 20000;
  const h = 1 / N;
  const g = (r: number, s: number[]): number[] => {
    const q = 2 * x * x;
    const d = [-q * s[1]!, q * s[0]!];
    return [s[2]!, s[3]!, r === 0 ? d[0]! / 2 : d[0]! - s[2]! / r, r === 0 ? d[1]! / 2 : d[1]! - s[3]! / r];
  };
  let s = [1, 0, 0, 0];
  let [re, im] = [0, 0];
  for (let i = 0; i < N; i++) {
    const r = i * h;
    const add = (k: number[], f: number) => s.map((v, j) => v + k[j]! * f);
    const k1 = g(r, s);
    const k2 = g(r + h / 2, add(k1, h / 2));
    const k3 = g(r + h / 2, add(k2, h / 2));
    const k4 = g(r + h, add(k3, h));
    const next = s.map((v, j) => v + (h / 6) * (k1[j]! + 2 * k2[j]! + 2 * k3[j]! + k4[j]!));
    re += (h / 2) * (r * s[0]! + (r + h) * next[0]!);
    im += (h / 2) * (r * s[1]! + (r + h) * next[1]!);
    s = next;
  }
  // Voltage per metre is ρ·J at the surface; the current is the sum over the section.
  return { ratio: (s[0]! * re + s[1]! * im) / (2 * (re * re + im * im)), centre: 1 / Math.hypot(s[0]!, s[1]!) };
}

describe('skin effect', () => {
  it('skin depth of copper', () => {
    expect(skinDepth(17.2, 1, 0.05)).toBeCloseTo(9.335, 3);
    expect(skinDepth(17.2, 1, 1000)).toBeCloseTo(0.066, 3);
    expect(skinDepth(17.2, 1, 4)).toBeCloseTo(skinDepth(17.2, 1, 1) / 2, 12);
  });

  it('agrees with the field equation solved step by step', () => {
    for (const x of [0.3, 1, 2, 3.5, 6, 12]) {
      const o = integrate(x);
      expect(skinRatio(x) / o.ratio).toBeCloseTo(1, 5);
      expect(skinDensity(x, 0) / o.centre).toBeCloseTo(1, 5);
    }
  });

  it('low and high frequency limits, and no jump where the method changes', () => {
    expect(skinRatio(0.01)).toBeCloseTo(1, 8);
    expect(skinRatio(0.5)).toBeCloseTo(1 + 0.5 ** 4 / 48, 4);
    expect(skinRatio(25.0001) / skinRatio(25)).toBeCloseTo(1, 4);
    for (const p of [0, 0.3, 0.7, 0.95]) expect(skinDensity(25.0001, p) / skinDensity(25, p)).toBeCloseTo(1, 1);
    let last = 1;
    for (let x = 0.1; x < 60; x += 0.1) {
      expect(skinRatio(x)).toBeGreaterThan(last);
      last = skinRatio(x);
    }
  });

  it('examples', () => {
    for (const e of SKINEFF_EXAMPLES) expect(parseSkineff(e.fields).error).toBeUndefined();
    const r = run({});
    expect(r.rdc).toBeCloseTo(21.9, 1);
    expect(r.profile[40]).toBeCloseTo(1, 12);
    expect(r.answer).toMatch(/^The skin depth is 0\.2087 mm\. The AC resistance is 1\.\d+ times the DC resistance\.$/);
    expect(run(SKINEFF_EXAMPLES[2]!.fields).answer).toBe('The skin depth is 9.335 mm. The wire is thin beside it, so the AC resistance is less than 1% above the DC value.');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<SkineffFields>) => parseSkineff({ ...base, ...t }).error;
    expect(bad({ rho: '0' })).toBe('The resistivity is from 1 to 10000 nΩ·m (copper 17.2).');
    expect(bad({ mu: '0.5' })).toBe('The relative permeability is from 1 to 10000 (copper 1).');
    expect(bad({ dia: 'x' })).toBe('The diameter is from 0.01 to 200 mm.');
    expect(bad({ khz: '0' })).toBe('The frequency is from 0.001 to 1000000 kHz.');
  });
});
