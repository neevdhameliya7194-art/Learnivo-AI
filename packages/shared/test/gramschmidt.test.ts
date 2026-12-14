import { describe, expect, it } from 'vitest';
import { parseGramSchmidt, showGs, showGsVector, solveGramSchmidt } from '../src/gramschmidt';

const run = (t: string) => {
  const p = parseGramSchmidt(t);
  if (!p.values) throw new Error(p.error);
  return solveGramSchmidt(p.values);
};
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);

/** Seeded random numbers so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Rank by Gaussian elimination of up to 4 vectors in 2 or 3 dimensions, written separately. */
function rankByElimination(vs: number[][]): number {
  const m = vs.map((v) => [...v]);
  let rank = 0;
  const cols = m[0]!.length;
  for (let c = 0; c < cols && rank < m.length; c++) {
    let p = rank;
    for (let i = rank; i < m.length; i++) if (Math.abs(m[i]![c]!) > Math.abs(m[p]![c]!)) p = i;
    if (Math.abs(m[p]![c]!) < 1e-9) continue;
    [m[rank], m[p]] = [m[p]!, m[rank]!];
    for (let i = 0; i < m.length; i++) {
      if (i === rank) continue;
      const f = m[i]![c]! / m[rank]![c]!;
      const pivot = m[rank]!;
      m[i] = m[i]!.map((x, k) => x - f * pivot[k]!);
    }
    rank++;
  }
  return rank;
}

describe('Gram–Schmidt orthogonalisation', () => {
  it('two vectors in the plane', () => {
    const r = run('3 1; 2 2');
    expect(r.answer).toBe('The 2 vectors are independent, so they give 2 orthonormal vectors: e1 = (0.9487, 0.3162), e2 = (−0.3162, 0.9487).');
    expect(r.steps[1]!.note).toBe('u2 = v2 − 0.8 u1 = (−0.4, 1.2) (v2·u1 ÷ u1·u1 = 0.8); ‖u2‖ = 1.265, so e2 = (−0.3162, 0.9487).');
    expect(r.r![0]![0]).toBeCloseTo(Math.sqrt(10), 12);
    expect(r.r![0]![1]).toBeCloseTo(8 / Math.sqrt(10), 12);
    expect(r.r![1]![0]).toBe(0);
  });

  it('the textbook three vectors (1,1,0), (1,0,1), (0,1,1)', () => {
    const r = run('(1, 1, 0); (1, 0, 1); (0, 1, 1)');
    const s2 = Math.SQRT2;
    const s6 = Math.sqrt(6);
    const s3 = Math.sqrt(3);
    const expected = [
      [1 / s2, 1 / s2, 0],
      [1 / s6, -1 / s6, 2 / s6],
      [-1 / s3, 1 / s3, 1 / s3],
    ];
    r.basis.forEach((e, i) => e.forEach((x, d) => expect(x).toBeCloseTo(expected[i]![d]!, 12)));
    expect(r.steps[2]!.note).toBe('u3 = v3 − 0.5 u1 − 0.3333 u2 = (−0.6667, 0.6667, 0.6667) (v3·u1 ÷ u1·u1 = 0.5, v3·u2 ÷ u2·u2 = 0.3333); ‖u3‖ = 1.155, so e3 = (−0.5774, 0.5774, 0.5774).');
    expect(r.rank).toBe(3);
  });

  it('a dependent vector is dropped and the e numbers follow the basis', () => {
    const r = run('1 2 0; 2 4 0; 0 1 1');
    expect(r.answer).toBe('Only 2 of the 3 vectors are independent (v2 adds no new direction), so the orthonormal basis has 2 vectors: e1 = (0.4472, 0.8944, 0), e2 = (−0.3651, 0.1826, 0.9129).');
    expect(r.steps[1]!.e).toBeNull();
    expect(r.steps[1]!.note).toBe('u2 = v2 − 2 u1 = (0, 0, 0) (v2·u1 ÷ u1·u1 = 2): the zero vector, so v2 is a combination of the earlier vectors, adds no new direction and is dropped.');
    expect(r.steps[2]!.note).toBe('u3 = v3 − 0.4 u1 = (−0.4, 0.2, 1) (v3·u1 ÷ u1·u1 = 0.4); ‖u3‖ = 1.095, so e2 = (−0.3651, 0.1826, 0.9129).');
    expect(r.kept).toEqual([1, 3]);
    expect(r.q).toBeNull();
    expect(r.r).toBeNull();
  });

  it('a negative coefficient is shown as a plus', () => {
    const r = run('1 0; -1 1');
    expect(r.steps[1]!.note).toBe('u2 = v2 + 1 u1 = (0, 1) (v2·u1 ÷ u1·u1 = −1); ‖u2‖ = 1, so e2 = (0, 1).');
  });

  it('zero vectors, one vector and three vectors in the plane', () => {
    expect(run('0 0; 0 0').answer).toBe('Every vector is zero, so they span only the zero vector and there is no basis.');
    expect(run('0 0 0').answer).toBe('The vector is zero, so it spans only the zero vector and there is no basis.');
    expect(run('2 0').answer).toBe('One non-zero vector: normalising it gives e1 = (1, 0).');
    const z = run('0 0; 3 4');
    expect(z.answer).toBe('Only 1 of the 2 vectors is independent (v1 adds no new direction), so the orthonormal basis has 1 vector: e1 = (0.6, 0.8).');
    expect(z.steps[0]!.note).toBe('v1 is the zero vector, so it gives no direction and is dropped.');
    expect(z.steps[1]!.note).toBe('v2 = (3, 4) starts the basis: u2 = v2, ‖u2‖ = 5, so e1 = u2 ÷ ‖u2‖ = (0.6, 0.8).');
    const three = run('1 0; 0 1; 1 1');
    expect(three.answer).toBe('Only 2 of the 3 vectors are independent (v3 adds no new direction), so the orthonormal basis has 2 vectors: e1 = (1, 0), e2 = (0, 1).');
    expect(run('1 1; 2 2; 3 3').answer).toContain('(v2 and v3 add no new direction), so the orthonormal basis has 1 vector: e1 = (0.7071, 0.7071).');
  });

  it('random vectors: orthonormal, same span, A = QR and the rank matches elimination', () => {
    const r = rng(42);
    for (let t = 0; t < 300; t++) {
      const dim = r() < 0.5 ? 2 : 3;
      const n = 1 + Math.floor(r() * 4);
      const vs = Array.from({ length: n }, () => Array.from({ length: dim }, () => Math.floor(r() * 11) - 5));
      // Sometimes force a dependent vector.
      if (n >= 2 && r() < 0.3) vs[n - 1] = vs[0]!.map((x, d) => 2 * x - vs[1]![d]!);
      const out = solveGramSchmidt({ vectors: vs });
      expect(out.rank).toBe(rankByElimination(vs));
      for (const [i, a] of out.basis.entries()) {
        for (const [j, b] of out.basis.entries()) expect(dot(a, b)).toBeCloseTo(i === j ? 1 : 0, 9);
      }
      // Every v is rebuilt from its components along the basis.
      for (const v of vs) {
        const back = v.map((_, d) => out.basis.reduce((s, e) => s + dot(v, e) * e[d]!, 0));
        back.forEach((x, d) => expect(x).toBeCloseTo(v[d]!, 8));
      }
      if (out.q && out.r) {
        for (let row = 0; row < dim; row++)
          for (let col = 0; col < n; col++) expect(out.q[row]!.reduce((s, x, k) => s + x * out.r![k]![col]!, 0)).toBeCloseTo(vs[col]![row]!, 9);
        out.r.forEach((row, a) => {
          row.forEach((x, b) => (b < a ? expect(x).toBe(0) : undefined));
          expect(row[a]!).toBeGreaterThan(0);
        });
      }
    }
  });

  it('formats numbers with four significant figures and a real minus', () => {
    expect(showGs(-0.31622776)).toBe('−0.3162');
    expect(showGs(-0)).toBe('0');
    expect(showGs(1e-14)).toBe('0');
    expect(showGsVector([1, -2.5])).toBe('(1, −2.5)');
  });

  it('every error message', () => {
    expect(parseGramSchmidt('  ').error).toBe('Type at least one vector, such as 3 1; 2 2.');
    expect(parseGramSchmidt('1 0; 0 1; 1 1; 2 2; 3 3').error).toBe('Use at most 4 vectors.');
    expect(parseGramSchmidt('1 x').error).toBe('"x" is not a number.');
    expect(parseGramSchmidt('1 2000').error).toBe('Keep each component between −1000 and 1000.');
    expect(parseGramSchmidt('1 2 3 4').error).toBe('Use vectors with 2 or 3 components, separated by spaces or commas.');
    expect(parseGramSchmidt('5').error).toBe('Use vectors with 2 or 3 components, separated by spaces or commas.');
    expect(parseGramSchmidt('1 2; 1 2 3').error).toBe('Every vector needs the same number of components: v1 has 2, v2 has 3.');
    expect(parseGramSchmidt('1 −2\n3 4').values).toEqual({ vectors: [[1, -2], [3, 4]] });
  });
});
