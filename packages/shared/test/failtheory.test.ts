import { describe, expect, it } from 'vitest';
import { FAILTHEORY_EXAMPLES, FAILTHEORY_IDS, failEnvelope, failEquivalent, failPrincipal, parseFailTheory, solveFailTheory, type FailTheoryMode } from '../src/failtheory';

const run = (mode: FailTheoryMode, a: string, b: string, c: string, sy: string, nu: string, n: string) => {
  const p = parseFailTheory(mode, a, b, c, sy, nu, n);
  if (!p.values) throw new Error(p.error);
  return solveFailTheory(p.values);
};
const ex = (i: number) => {
  const e = FAILTHEORY_EXAMPLES[i]!;
  return run(e.mode, e.a, e.b, e.c, e.sy, e.nu, e.n);
};
const fos = (r: ReturnType<typeof run>, id: string) => r.rows.find((x) => x.id === id)!.fos;
const dia = (r: ReturnType<typeof run>, id: string) => r.rows.find((x) => x.id === id)!.diameter!;

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('Theories of failure', () => {
  it('tension with shear: σe = √(σ² + 3τ²) and √(σ² + 4τ²)', () => {
    const r = ex(0);
    expect(r.answer).toBe('σ1 = 112.1 MPa, σ2 = −32.11 MPa (σ3 = 0). Factor of safety 1.906 by von Mises and 1.733 by Tresca; the smallest of the five is 1.733 (Tresca), so the part meets the required 1.5 by every theory.');
    expect(fos(r, 'mises')).toBeCloseTo(250 / Math.sqrt(80 ** 2 + 3 * 60 ** 2), 10);
    expect(fos(r, 'tresca')).toBeCloseTo(250 / Math.sqrt(80 ** 2 + 4 * 60 ** 2), 10);
  });

  it('pure shear: Tresca gives τ = Sy/2, von Mises τ = Sy/√3, St Venant τ = Sy/(1 + ν)', () => {
    const r = ex(1);
    expect(fos(r, 'tresca')).toBeCloseTo(1.5, 12);
    expect(fos(r, 'mises')).toBeCloseTo(3 / Math.sqrt(3), 12);
    expect(fos(r, 'venant')).toBeCloseTo(300 / (100 * 1.3), 12);
    expect(fos(r, 'haigh')).toBeCloseTo(300 / (100 * Math.sqrt(2 * 1.3)), 12);
    expect(r.answer).toBe('σ1 = 100 MPa, σ2 = −100 MPa (σ3 = 0). Factor of safety 1.732 by von Mises and 1.5 by Tresca; the smallest of the five is 1.5 (Tresca), so the part fails the required 2 by Tresca, Haigh and von Mises.');
  });

  it('equal biaxial tension: only the energy and strain theories differ', () => {
    const r = ex(2);
    expect(r.rows.map((x) => Number(x.sigmaE.toFixed(3)))).toEqual([120, 120, 90, 146.969, 120]);
    expect(r.strictest).toBe('haigh');
  });

  it('sizes a shaft under bending and torque with the textbook formulas', () => {
    const r = ex(3);
    expect(r.answer).toBe('Least shaft diameter for n = 2: 43.67 mm by von Mises and 44.36 mm by Tresca; the largest of the five is 44.36 mm (Tresca).');
    const k = (32 * 2) / (Math.PI * 350);
    expect(dia(r, 'tresca')).toBeCloseTo(Math.cbrt(k * Math.hypot(1200, 900) * 1000), 9);
    expect(dia(r, 'mises')).toBeCloseTo(Math.cbrt(k * Math.sqrt(1200 ** 2 + 0.75 * 900 ** 2) * 1000), 9);
    expect(dia(r, 'rankine')).toBeCloseTo(Math.cbrt(k * 0.5 * (1200 + Math.hypot(1200, 900)) * 1000), 9);
  });

  it('agrees with direct formulas, the energy definitions and the envelopes on random states', () => {
    const r = rng(5);
    for (let t = 0; t < 300; t++) {
      const sx = (r() - 0.5) * 400;
      const sy = (r() - 0.5) * 400;
      const txy = (r() - 0.5) * 300;
      const nu = r() * 0.5;
      const out = run('stress', String(sx), String(sy), String(txy), '300', String(nu), '1');
      const [s1, s2] = failPrincipal(sx, sy, txy);
      expect(s1 + s2).toBeCloseTo(sx + sy, 8);
      expect(s1 * s2).toBeCloseTo(sx * sy - txy * txy, 6);
      expect(out.rows.find((x) => x.id === 'mises')!.sigmaE).toBeCloseTo(Math.sqrt(sx * sx - sx * sy + sy * sy + 3 * txy * txy), 8);
      // Haigh: strain energy (σ1² + σ2² − 2νσ1σ2)/2E equals Sy²/2E at failure.
      expect(out.rows.find((x) => x.id === 'haigh')!.sigmaE ** 2).toBeCloseTo(s1 * s1 + s2 * s2 - 2 * nu * s1 * s2, 6);
      // Tresca against the largest of the three Mohr circle radii, doubled.
      expect(out.rows.find((x) => x.id === 'tresca')!.sigmaE).toBeCloseTo(Math.max(Math.abs(s1), Math.abs(s2), Math.abs(s1 - s2)), 8);
      // Ordering always seen in the plane stress envelopes.
      const e = Object.fromEntries(out.rows.map((x) => [x.id, x.sigmaE]));
      expect(e.tresca!).toBeGreaterThanOrEqual(e.mises! - 1e-9);
      expect(e.mises!).toBeGreaterThanOrEqual((Math.sqrt(3) / 2) * e.tresca! - 1e-9);
      expect(e.tresca!).toBeGreaterThanOrEqual(e.rankine! - 1e-9);
    }
    for (const id of FAILTHEORY_IDS) for (const [u, v] of failEnvelope(id, 0.3, 36)) expect(failEquivalent(id, u, v, 0.3)).toBeCloseTo(1, 10);
    // A random shaft: at the diameter found, σe equals Sy/n.
    for (let t = 0; t < 100; t++) {
      const M = 1 + r() * 5000;
      const T = r() * 5000;
      const out = run('shaft', String(M), String(T), '', '400', '0.3', '2.5');
      for (const row of out.rows) {
        const d = row.diameter!;
        const [p1, p2] = failPrincipal((32 * M * 1000) / (Math.PI * d ** 3), 0, (16 * T * 1000) / (Math.PI * d ** 3));
        expect(failEquivalent(row.id, p1, p2, 0.3)).toBeCloseTo(400 / 2.5, 6);
      }
    }
  });

  it('explains every mistake', () => {
    expect(parseFailTheory('stress', '1', '0', '0', '0', '0.3', '2').error).toBe('The yield strength Sy is a number of MPa above 0 and up to 5000.');
    expect(parseFailTheory('stress', '1', '0', '0', '', '0.3', '2').error).toBe('The yield strength Sy is a number of MPa above 0 and up to 5000.');
    expect(parseFailTheory('stress', '1', '0', '0', '250', '0.6', '2').error).toBe("Poisson's ratio ν is between 0 and 0.5 (about 0.3 for steel).");
    expect(parseFailTheory('stress', '1', '0', '0', '250', '0.3', '0.5').error).toBe('The required factor of safety n is between 1 and 10.');
    expect(parseFailTheory('stress', 'x', '0', '0', '250', '0.3', '2').error).toBe('σx is a number of MPa between −5000 and 5000.');
    expect(parseFailTheory('stress', '0', '0', '6000', '250', '0.3', '2').error).toBe('τxy is a number of MPa between −5000 and 5000.');
    expect(parseFailTheory('stress', '0', '', '0', '250', '0.3', '2').error).toBe('All three stresses are zero, so there is nothing to check.');
    expect(parseFailTheory('shaft', '−5', '0', '', '250', '0.3', '2').error).toBe('The bending moment M is a number of N·m from 0 to 1000000.');
    expect(parseFailTheory('shaft', '5', 'a', '', '250', '0.3', '2').error).toBe('The torque T is a number of N·m from 0 to 1000000.');
    expect(parseFailTheory('shaft', '0', '0', '', '250', '0.3', '2').error).toBe('M and T are both zero, so the shaft carries no load.');
    expect(parseFailTheory('stress', '−40', '', '', '250', '0.3', '2').values).toMatchObject({ sx: -40, sy: 0, txy: 0 });
  });
});
