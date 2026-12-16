import { describe, expect, it } from 'vitest';
import { evalQuadForm, parseQuadForm, showQf, solveQuadForm } from '../src/quadform';

const run = (text: string) => {
  const p = parseQuadForm(text);
  if (!p.values) throw new Error(p.error);
  return solveQuadForm(p.values);
};

describe('Quadratic forms', () => {
  it('reduces the textbook 3×3 form to 15y₁² + 3y₂² (positive semidefinite)', () => {
    const r = run('8x² + 7y² + 3z² − 12xy + 4xz − 8yz');
    expect(r.input.a).toEqual([[8, -6, 2], [-6, 7, -4], [2, -4, 3]]);
    expect(r.eigen.map(showQf)).toEqual(['15', '3', '0']);
    expect([r.rank, r.index, r.signature, r.nature, r.canonical]).toEqual([2, 2, 2, 'positive semidefinite', '15y₁² + 3y₂²']);
    expect(r.minors).toEqual([8, 20, 0]);
    expect(r.sylvester).toBe('D₁ = 8, D₂ = 20, D₃ = 0: a leading minor is 0, so these minors alone cannot decide; the eigenvalues do.');
    expect(r.vectors[0]!.map((x) => showQf(x))).toEqual(['0.6667', '−0.6667', '0.3333']);
    expect(r.answer).toBe('The form is positive semidefinite: eigenvalues 15, 3, 0, canonical form 15y₁² + 3y₂², rank 2, index 2, signature 2.');
  });

  it('finds positive definite, indefinite and negative definite forms', () => {
    const pd = run('3x^2 + 5y^2 + 3z^2 - 2xy + 2xz - 2yz');
    expect([pd.eigen.map(showQf).join(' '), pd.nature, pd.sylvester]).toEqual(['6 3 2', 'positive definite', "D₁ = 3, D₂ = 14, D₃ = 36: all positive, so the form is positive definite (Sylvester's test)."]);
    const ind = run('x² + 4xy + y²');
    expect([ind.eigen.map(showQf).join(' '), ind.nature, ind.canonical, ind.signature]).toEqual(['3 −1', 'indefinite', '3y₁² − y₂²', 0]);
    expect(ind.steps[0]).toBe('Q = x² + y² + 4xy = XᵀAX, where A holds the square coefficients on its diagonal and half of each product coefficient off it.');
    const nd = run('-2x² - 3y² - 4z² + 2xy');
    expect(nd.nature).toBe('negative definite');
    expect(nd.sylvester).toBe("D₁ = −2, D₂ = 5, D₃ = −20: the signs alternate −, +, −, so the form is negative definite (Sylvester's test).");
    const nsd = run('-x² - 2xy - y²');
    expect([nsd.nature, nsd.rank, nsd.canonical]).toEqual(['negative semidefinite', 1, '−2y₂²']);
    expect(nsd.answer).toBe('The form is negative semidefinite: eigenvalues 0, −2, canonical form −2y₂², rank 1, index 0, signature −1.');
    expect(run('5x² − 4xy + 8y²').canonical).toBe('9y₁² + 4y₂²');
  });

  it('accepts fractions, yx order, repeated terms and implicit coefficients', () => {
    expect(run('1/2x² + yx + 0.5y²').input.a).toEqual([[0.5, 0.5], [0.5, 0.5]]);
    expect(run('x² + x² + 2xy').input.a).toEqual([[2, 1], [1, 0]]);
    expect(run('xz').input.n).toBe(3);
  });

  it('agrees with trace, determinant, Av = λv and the canonical form at random points', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const ri = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let t = 0; t < 400; t++) {
      const n = rnd() < 0.5 ? 2 : 3;
      const v = ['x', 'y', 'z'].slice(0, n);
      const parts: string[] = [];
      for (let i = 0; i < n; i++) for (let j = i; j < n; j++) parts.push(`${ri(-6, 6)}${v[i]}${i === j ? '²' : v[j]}`);
      const text = parts.join(' + ').replace(/\+ -/g, '- ');
      const p = parseQuadForm(text);
      if (!p.values) continue;
      const r = solveQuadForm(p.values);
      const a = r.input.a;
      const tr = a.reduce((s, row, i) => s + row[i]!, 0);
      expect(r.eigen.reduce((s, x) => s + x, 0)).toBeCloseTo(tr, 8);
      for (let k = 0; k < n; k++) {
        const x = r.vectors[k]!;
        const ax = a.map((row) => row.reduce((s, c, j) => s + c * x[j]!, 0));
        ax.forEach((val, i) => expect(val).toBeCloseTo(r.eigen[k]! * x[i]!, 8));
        expect(x.reduce((s, c) => s + c * c, 0)).toBeCloseTo(1, 10);
      }
      expect(r.eigen.reduce((pr, x) => pr * x, 1)).toBeCloseTo(r.minors[n - 1]!, 6);
      // Q(X) = Σ λₖ yₖ² with Y = PᵀX.
      const X = v.map(() => ri(-5, 5));
      const y = r.vectors.map((col) => col.reduce((s, c, i) => s + c * X[i]!, 0));
      expect(r.eigen.reduce((s, l, k) => s + l * y[k]! ** 2, 0)).toBeCloseTo(evalQuadForm(a, X), 7);
      // Sylvester agrees with the eigenvalues when every leading minor is nonzero.
      if (r.minors.every((d) => d > 0)) expect(r.nature).toBe('positive definite');
      if (r.minors.every((d, k) => (k % 2 === 0 ? d < 0 : d > 0))) expect(r.nature).toBe('negative definite');
      if (r.minors.every((d) => d !== 0) && r.sylvester.includes('indefinite')) expect(r.nature).toBe('indefinite');
      expect(r.signature).toBe(r.eigen.filter((x) => x > 0).length - r.eigen.filter((x) => x < 0).length);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseQuadForm('  ').error).toBe('Type a quadratic form, such as 3x² + 2xy + 4y².');
    expect(parseQuadForm('3x² + 5').error).toBe('"+5" is a constant; a quadratic form has only squared and product terms.');
    expect(parseQuadForm('3x² - 2y').error).toBe('"-2y" is a linear term; a quadratic form has only squared and product terms.');
    expect(parseQuadForm('3x³').error).toBe('"3x³" is not a term such as 3x², −2xy or 4yz (variables x, y and z only).');
    expect(parseQuadForm('2xw').error).toBe('"2xw" is not a term such as 3x², −2xy or 4yz (variables x, y and z only).');
    expect(parseQuadForm('1/0x²').error).toBe('"1/0x^2" divides by zero.');
    expect(parseQuadForm('2000x²').error).toBe('Keep every coefficient between −1000 and 1000.');
    expect(parseQuadForm('2xy - 2yx').error).toBe('All the coefficients cancel: the form is 0 everywhere. Type a form with at least one nonzero term.');
  });
});
