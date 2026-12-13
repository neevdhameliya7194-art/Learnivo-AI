import { describe, expect, it } from 'vitest';
import { evalExpr, parseExpr } from '../src/mathlab';
import { parseVecField, solveVecField } from '../src/vecfield';

const run = (p: string, q: string, x: string, y: string) => {
  const r = parseVecField(p, q, x, y);
  if (!r.values) throw new Error(r.error);
  return solveVecField(r.values);
};

describe('Divergence and curl', () => {
  it('pure rotation −y i + x j: no divergence, curl 2 everywhere', () => {
    const r = run('-y', 'x', '1', '0');
    expect(r.div).toBe(0);
    expect(r.curl).toBe(2);
    expect(r.kind).toBe('none');
    expect(r.turn).toBe('anticlockwise');
    expect(r.divFreeOnGrid).toBe(true);
    expect(r.curlFreeOnGrid).toBe(false);
    expect(r.answer).toBe('At (1, 0): F = (0, 1), div F = 0, curl F = 2 k. The point is neither a source nor a sink and the field turns anticlockwise there.');
    expect(r.steps[0]).toBe('Partial derivatives: ∂P/∂x = 0, ∂P/∂y = −1, ∂Q/∂x = 1, ∂Q/∂y = 0.');
    expect(r.steps[2]).toBe('curl F = (∂Q/∂x − ∂P/∂y) k = 2; at (1, 0) it is 2: a small paddle wheel turns anticlockwise.');
  });

  it('x²y i + xy² j at (1, 2): div = 4xy = 8, curl = y² − x² = 3', () => {
    const r = run('x^2*y', 'x*y^2', '1', '2');
    expect(r.div).toBeCloseTo(8, 12);
    expect(r.curl).toBeCloseTo(3, 12);
    expect(r.pxText).toBe('2x·y');
    expect(r.qyText).toBe('x·2y');
    expect(r.kind).toBe('source');
    expect(r.circulation).toBeCloseTo(3, 3);
    expect(r.flux).toBeCloseTo(8, 3);
    expect(r.answer).toBe('At (1, 2): F = (2, 4), div F = 8, curl F = 3 k. The point is a source and the field turns anticlockwise there.');
    expect(r.steps[4]).toBe('The curl is not 0 everywhere on the plotted square, so the field is not conservative there.');
  });

  it('a gradient field is curl-free; an inward field is a sink turning clockwise', () => {
    const g = run('2x*y', 'x^2', '1', '1');
    expect(g.curl).toBe(0);
    expect(g.curlFreeOnGrid).toBe(true);
    expect(g.curlText).toBe('2x − 2x = 0');
    expect(g.steps[2]).toBe('curl F = (∂Q/∂x − ∂P/∂y) k = 2x − 2x = 0; at (1, 1) it is 0: no rotation.');
    expect(g.steps[4]).toBe('The curl is 0 at every grid point of the plotted square, so here the field behaves like a gradient (conservative): line integrals depend only on the end points.');
    const s = run('-x + y', '-x - y', '0', '0');
    expect(s.div).toBe(-2);
    expect(s.curl).toBe(-2);
    expect(s.kind).toBe('sink');
    expect(s.turn).toBe('clockwise');
    expect(s.answer).toBe('At (0, 0): F = (0, 0), div F = −2, curl F = −2 k. The point is a sink and the field turns clockwise there.');
  });

  it('random fields: symbolic results agree with finite differences and with Green’s theorem', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const terms = ['x', 'y', 'x^2', 'y^2', 'x*y', 'sin(x)', 'cos(y)', 'exp(x/3)', 'x*y^2', 'x^3'];
    for (let t = 0; t < 150; t++) {
      const poly = () =>
        Array.from({ length: 3 }, () => `${Math.floor(rnd() * 7) - 3}*${terms[Math.floor(rnd() * terms.length)]}`)
          .join(' + ');
      const pText = poly();
      const qText = poly();
      const x0 = Math.round((rnd() - 0.5) * 6 * 10) / 10;
      const y0 = Math.round((rnd() - 0.5) * 6 * 10) / 10;
      const r = solveVecField(parseVecField(pText, qText, String(x0), String(y0)).values!);
      const P = parseExpr(pText, true).expr!;
      const Q = parseExpr(qText, true).expr!;
      const e = 1e-5;
      const d = (f: typeof P, ax: number, ay: number) => (evalExpr(f, x0 + ax * e, y0 + ay * e) - evalExpr(f, x0 - ax * e, y0 - ay * e)) / (2 * e);
      const div = d(P, 1, 0) + d(Q, 0, 1);
      const curl = d(Q, 1, 0) - d(P, 0, 1);
      expect(r.div).toBeCloseTo(div, 4);
      expect(r.curl).toBeCloseTo(curl, 4);
      expect(r.circulation).toBeCloseTo(curl, 2);
      expect(r.flux).toBeCloseTo(div, 2);
      expect(r.arrows).toHaveLength(81);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseVecField('', 'x', '0', '0').error).toBe('Write P(x, y), for example x*y.');
    expect(parseVecField('x', ' ', '0', '0').error).toBe('Write Q(x, y), for example x^2 - y.');
    expect(parseVecField('x +', 'y', '0', '0').error).toBe('In P(x, y): The expression ends too early.');
    expect(parseVecField('x', 'z', '0', '0').error).toBe('In Q(x, y): "z" is not known. Use x, numbers, + - * / ^, brackets, pi, e and functions such as sin, cos, exp, ln, sqrt.');
    expect(parseVecField('x'.repeat(81), 'y', '0', '0').error).toBe('P(x, y) is too long: use at most 80 characters.');
    expect(parseVecField('x', 'y', 'a', '0').error).toBe('The point’s x must be a number between −100 and 100.');
    expect(parseVecField('x', 'y', '0', '101').error).toBe('The point’s y must be a number between −100 and 100.');
    expect(parseVecField('1/x', 'y', '0', '1').error).toBe('The field or its derivatives are not defined at (0, 1): choose another point.');
    expect(parseVecField('ln(x)', 'y', '−1', '1').error).toBe('The field or its derivatives are not defined at (−1, 1): choose another point.');
  });
});
