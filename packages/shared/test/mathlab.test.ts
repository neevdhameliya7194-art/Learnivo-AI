import { describe, expect, it } from 'vitest';
import { differentiate, evalExpr, findRoot, integrate, invertMatrix, parseExpr, parseQ, parseSquare, parseSystem, showExpr, showQ, solveOde, solveSystem } from '../src/mathlab';

const S = (t: string) => solveSystem(parseSystem(t).system!);
const X = (t: string, y = false) => parseExpr(t, y).expr!;
const D = (t: string) => showExpr(differentiate(X(t)));

describe('fractions', () => {
  it('reads whole numbers, decimals and fractions exactly', () => {
    expect(['3', '-1.25', '6/8', '-0.5/2', '+7'].map((t) => showQ(parseQ(t)!))).toEqual(['3', '-5/4', '3/4', '-1/4', '7']);
    expect(parseQ('1/0')).toBeNull();
    expect(parseQ('abc')).toBeNull();
  });
});

describe('parseSystem', () => {
  it('reads equations with terms on both sides and in any order', () => {
    const { system } = parseSystem('2x + 3y - z = 5\n y = 2x + 1\n-z + 1/2 x = 0');
    expect(system!.vars).toEqual(['x', 'y', 'z']);
    expect(system!.rows.map((r) => r.map(showQ))).toEqual([['2', '3', '-1', '5'], ['-2', '1', '0', '1'], ['1/2', '0', '-1', '0']]);
    expect(parseSystem('x1 + x2 = 3; x10 - x2 = 1').system!.vars).toEqual(['x1', 'x2', 'x10']);
  });
  it('reads an augmented matrix', () => {
    const { system } = parseSystem('1 2 5\n3, 4 | 6');
    expect(system!.vars).toEqual(['x', 'y']);
    expect(parseSystem('1 2 3 4 5\n1 2 3 4 5').system!.vars).toEqual(['x1', 'x2', 'x3', 'x4']);
  });
  it('explains mistakes', () => {
    expect(parseSystem('').error).toMatch(/one equation per line/);
    expect(parseSystem('x + y = 2 = 3').error).toBe('Line 1: an equation needs exactly one "=".');
    expect(parseSystem('2x + = 4').error).toMatch(/Line 1: could not read/);
    expect(parseSystem('x + y = ').error).toMatch(/one side of "=" is empty/);
    expect(parseSystem('1 2 3\n4 5').error).toMatch(/same number of values/);
    expect(parseSystem('1 a 3').error).toMatch(/Row 1: use numbers/);
    expect(parseSystem('5').error).toMatch(/coefficients and then the right-hand side/);
    expect(parseSystem('a+b+c+d+e+f+g=1').error).toMatch(/at most 6 unknowns/);
  });
});

describe('solveSystem', () => {
  it('unique solution with the row operations', () => {
    const r = S('2x + y - z = 8\n-3x - y + 2z = -11\n-2x + y + 2z = -3');
    expect(r).toMatchObject({ kind: 'unique', rankA: 3, solution: ['x = 2', 'y = 3', 'z = -1'] });
    expect(r.steps[0]!.op).toBe('R1 → R1 ÷ 2 (make the pivot 1)');
    expect(r.steps[0]!.matrix[0]).toEqual(['1', '1/2', '-1/2', '4']);
    expect(r.steps[1]!.op).toBe('R2 → R2 + 3R1, R3 → R3 + 2R1 (clear the rest of column 1)');
    expect(r.steps.at(-1)!.matrix).toEqual([['1', '0', '0', '2'], ['0', '1', '0', '3'], ['0', '0', '1', '-1']]);
  });
  it('fractions stay exact, and a zero pivot is swapped', () => {
    expect(S('1 2 5\n3 4 6').solution).toEqual(['x = -4', 'y = 9/2']);
    const r = S('0 1 2\n1 1 3');
    expect(r.steps[0]!.op).toMatch(/^R1 ↔ R2/);
    expect(r.solution).toEqual(['x = 1', 'y = 2']);
    expect(S('0.5x + 0.25y = 1\nx - y = 0.5').solution).toEqual(['x = 3/2', 'y = 1']);
  });
  it('no solution', () => {
    const r = S('x + y = 2\nx + y = 3');
    expect(r).toMatchObject({ kind: 'none', rankA: 1, rankAugmented: 2, solution: [] });
    expect(r.reason).toMatch(/A row reads 0 = 1, which is impossible/);
  });
  it('infinitely many solutions in terms of free variables', () => {
    expect(S('x + y = 2\n2x + 2y = 4')).toMatchObject({ kind: 'infinite', rankA: 1, solution: ['x = 2 − t', 'y = t (free)'], freeVars: ['y'] });
    const r = S('x + 2y - z = 3\n2x + 4y + z = 9');
    expect(r.solution).toEqual(['x = 4 − 2t', 'y = t (free)', 'z = 1']);
    expect(r.reason).toMatch(/less than the 3 unknowns.*1 free variable.$/);
    expect(S('x - y = 0\nx - y = 0\n').solution).toEqual(['x = t', 'y = t (free)']);
    // More equations than unknowns, still consistent.
    expect(S('x + y = 3\nx - y = 1\n2x + 2y = 6').solution).toEqual(['x = 2', 'y = 1']);
  });
  it('every unique answer satisfies the original equations', () => {
    const { system } = parseSystem('3 -1 2 4 7\n1 5 -3 2 -2\n2 2 2 -1 5\n4 -3 1 1 1');
    const r = solveSystem(system!);
    expect(r.kind).toBe('unique');
    for (const row of system!.rows) {
      let n = 0n;
      let d = 1n;
      row.slice(0, 4).forEach((c, i) => {
        const v = r.values![i]!;
        n = n * (c.d * v.d) + c.n * v.n * d;
        d *= c.d * v.d;
      });
      expect(n * row[4]!.d).toBe(row[4]!.n * d);
    }
  });
});

describe('invertMatrix', () => {
  it('inverse and determinant in fractions', () => {
    const r = invertMatrix(parseSquare('4 7\n2 6').m!);
    expect(r).toMatchObject({ determinant: '10', rank: 2, inverse: [['3/5', '-7/10'], ['-1/5', '2/5']] });
    expect(invertMatrix(parseSquare('0 1\n1 0').m!)).toMatchObject({ determinant: '-1', inverse: [['0', '1'], ['1', '0']] });
    expect(invertMatrix(parseSquare('2 0 0\n0 3 0\n0 0 1/2').m!).determinant).toBe('3');
    expect(invertMatrix(parseSquare('1 2 3\n0 1 4\n5 6 0').m!)).toMatchObject({ determinant: '1', inverse: [['-24', '18', '5'], ['20', '-15', '-4'], ['-5', '4', '1']] });
  });
  it('a singular matrix has no inverse', () => {
    const r = invertMatrix(parseSquare('1 2\n2 4').m!);
    expect(r).toMatchObject({ determinant: '0', rank: 1, inverse: null });
    expect(r.reason).toMatch(/no inverse/);
  });
  it('explains mistakes', () => {
    expect(parseSquare('1 2\n3').error).toMatch(/must be square/);
    expect(parseSquare('1 x\n3 4').error).toMatch(/Row 1/);
    expect(parseSquare('').error).toMatch(/one row per line/);
  });
});

describe('parseExpr and evalExpr', () => {
  it('follows the usual precedence, with implied multiplication', () => {
    expect(evalExpr(X('x^3 - 2x - 5'), 2)).toBe(-1);
    expect(evalExpr(X('-x^2'), 3)).toBe(-9);
    expect(evalExpr(X('2^3^2'), 0)).toBe(512);
    expect(evalExpr(X('x(x+1)'), 3)).toBe(12);
    expect(evalExpr(X('2 sin(x) cos(x)'), 1)).toBeCloseTo(Math.sin(2));
    expect(evalExpr(X('e^x'), 1)).toBeCloseTo(Math.E);
    expect(evalExpr(X('2pi'), 0)).toBeCloseTo(2 * Math.PI);
    expect(evalExpr(X('1/(1+x^2)'), 1)).toBe(0.5);
    expect(evalExpr(X('x^-2'), 2)).toBe(0.25);
    expect(evalExpr(X('ln(e) + log(100) + sqrt(16) + abs(-3)'), 0)).toBeCloseTo(10);
    expect(evalExpr(X('x + y', true), 1, 2)).toBe(3);
    expect(evalExpr(X('3x**2'), 2)).toBe(12);
  });
  it('explains mistakes', () => {
    expect(parseExpr('').error).toMatch(/Write a function of x/);
    expect(parseExpr('x + ').error).toBe('The expression ends too early.');
    expect(parseExpr('sin x').error).toBe('Put the argument of sin in brackets, for example sin(x).');
    expect(parseExpr('(x + 1').error).toBe('A closing bracket ")" is missing.');
    expect(parseExpr('x + 1)').error).toBe('There is a ")" without a matching "(".');
    expect(parseExpr('x + q').error).toMatch(/"q" is not known/);
    expect(parseExpr('x + y').error).toBe('Only x can be used here.');
    expect(parseExpr('x $ 2').error).toBe('"$" is not understood.');
    expect(parseExpr('x * / 2').error).toMatch(/where a number or x was expected/);
  });
});

describe('differentiate', () => {
  it('gives tidy derivatives', () => {
    expect(D('x^3 - 2x - 5')).toBe('3x^2 - 2');
    expect(D('sin(x)')).toBe('cos(x)');
    expect(D('cos(x)')).toBe('-sin(x)');
    expect(D('ln(x)')).toBe('1/x');
    expect(D('e^x')).toBe('e^x');
    expect(D('x e^x')).toBe('e^x + x·e^x');
    expect(D('5')).toBe('0');
    expect(D('x^2 + 3x')).toBe('2x + 3');
    expect(D('sin(2x)')).toBe('2cos(2x)');
  });
  it('matches a numerical derivative for many functions', () => {
    for (const t of ['x^3 - 2x - 5', 'x sin(x)', 'sin(x)/x', 'e^(-x^2)', 'ln(x^2 + 1)', 'sqrt(x + 2)', 'tan(x)', 'atan(x)', 'x^x', '2^x', 'cosh(x) - sinh(2x)', 'log(x)', '(x + 1)^3/(x - 5)', 'asin(x/3)', 'acos(x/3)', 'tanh(x)', 'exp(3x)', 'abs(x)']) {
      const f = X(t);
      const d = differentiate(f);
      for (const x of [0.7, 1.3, 2.1]) {
        const h = 1e-6;
        const numeric = (evalExpr(f, x + h) - evalExpr(f, x - h)) / (2 * h);
        expect(evalExpr(d, x), `${t} at ${x}: ${showExpr(d)}`).toBeCloseTo(numeric, 4);
      }
    }
  });
  it('the printed derivative reads back as the same function', () => {
    for (const t of ['x^3 - 2x - 5', 'x sin(x)', 'sin(x)/x', 'e^(-x^2)', '(x + 1)^3/(x - 5)', 'x^x', '-x^2 + 1/x', 'x - (x - 1)^2', '2^x']) {
      const d = differentiate(X(t));
      const back = X(showExpr(d).replace(/·/g, '*'));
      for (const x of [0.7, 2.1]) expect(evalExpr(back, x), `${t}: ${showExpr(d)}`).toBeCloseTo(evalExpr(d, x), 9);
    }
  });
});

describe('findRoot', () => {
  const f = X('x^3 - 2x - 5');
  it('Newton–Raphson from 2 reaches 2.094551', () => {
    const r = findRoot(f, 'newton', 2, 0, 1e-6).result!;
    expect(r.root).toBeCloseTo(2.0945515, 6);
    expect(r.derivative).toBe('3x^2 - 2');
    expect(r.rows[0]).toEqual(['0', '2', '-1', '10', '2.1']);
    expect(r.rows[1]![4]).toBe('2.094568');
    expect(r.converged).toBe(true);
    expect(r.note).toMatch(/Root ≈ 2.094551/);
  });
  it('bisection and regula falsi on [2, 3]', () => {
    const b = findRoot(f, 'bisection', 2, 3, 1e-4).result!;
    expect(b.rows[0]).toEqual(['1', '2', '3', '2.5', '5.625']);
    expect(b.rows[1]!.slice(1, 4)).toEqual(['2', '2.5', '2.25']);
    expect(b.root).toBeCloseTo(2.0945, 3);
    expect(b.iterations).toBe(14);
    const rf = findRoot(f, 'falsi', 3, 2, 1e-6).result!;
    expect(rf.rows[0]!.slice(1, 4)).toEqual(['2', '3', '2.058824']);
    expect(rf.root).toBeCloseTo(2.094551, 4);
  });
  it('secant for x^2 - 2 from 1 and 2', () => {
    const r = findRoot(X('x^2 - 2'), 'secant', 1, 2, 1e-7).result!;
    expect(r.rows[0]).toEqual(['1', '1', '2', '2', '1.333333']);
    expect(r.root).toBeCloseTo(Math.SQRT2, 7);
  });
  it('explains what is wrong with the starting values', () => {
    expect(findRoot(f, 'bisection', 0, 1, 1e-4).error).toBe('f(a) and f(b) must have opposite signs, but f(0) = -5 and f(1) = -6. Choose an interval that contains the root.');
    expect(findRoot(X('x^2 - 4'), 'bisection', 2, 5, 1e-4).error).toMatch(/a = 2 is already a root/);
    expect(findRoot(X('x^2 + 1'), 'newton', 0, 0, 1e-4).error).toMatch(/f′\(0\) = 0/);
    expect(findRoot(X('1/x'), 'bisection', 0, 1, 1e-4).error).toBe('f(x) is not defined at x = 0.');
    expect(findRoot(f, 'secant', 2, 2, 1e-4).error).toMatch(/must be different/);
    expect(findRoot(f, 'newton', 2, 0, 0).error).toMatch(/tolerance/);
    expect(findRoot(X('x^2 + 1'), 'newton', 0.5, 0, 1e-9).result!.converged).toBe(false);
  });
});

describe('integrate', () => {
  const f = X('1/(1+x^2)');
  it('textbook: ∫₀⁶ dx/(1+x²) with 6 intervals', () => {
    expect(integrate(f, 'trapezoidal', 0, 6, 6).result!.value).toBeCloseTo(1.4108, 4);
    expect(integrate(f, 'simpson13', 0, 6, 6).result!.value).toBeCloseTo(1.3662, 4);
    expect(integrate(f, 'simpson38', 0, 6, 6).result!.value).toBeCloseTo(1.3571, 4);
    const r = integrate(f, 'simpson13', 0, 6, 6).result!;
    expect(r.rows[1]).toEqual(['1', '1', '0.5']);
    expect(r.steps[0]).toBe('h = (b − a) / n = (6 − 0) / 6 = 1.');
    expect(r.steps.at(-1)).toBe('∫ ≈ 1/3 · [1.027027 + 4(0.638462) + 2(0.258824)] = 1.366173.');
    expect(r.reference).toBeCloseTo(Math.atan(6), 6);
  });
  it('Simpson is exact for cubics; one trapezoid is the simple formula', () => {
    expect(integrate(X('x^3'), 'simpson13', 0, 2, 2).result!.value).toBeCloseTo(4, 12);
    expect(integrate(X('x^3'), 'simpson38', 0, 3, 3).result!.value).toBeCloseTo(20.25, 12);
    expect(integrate(X('x'), 'trapezoidal', 0, 4, 1).result!.value).toBe(8);
    expect(integrate(X('sin(x)'), 'trapezoidal', 0, 3.141592653589793, 6).result!.value).toBeCloseTo(1.954097, 5);
  });
  it('explains mistakes', () => {
    expect(integrate(f, 'simpson13', 0, 1, 5).error).toMatch(/even number of intervals; 5 is odd/);
    expect(integrate(f, 'simpson38', 0, 1, 4).error).toMatch(/divisible by 3; 4 is not/);
    expect(integrate(X('1/x'), 'trapezoidal', 0, 1, 4).error).toBe('f(x) is not defined at x = 0.');
    expect(integrate(f, 'trapezoidal', 1, 1, 4).error).toMatch(/must be different/);
    expect(integrate(f, 'trapezoidal', 0, 1, 0).error).toMatch(/from 1 to 60/);
  });
});

describe('solveOde', () => {
  const f = X('x + y', true);
  it('Euler, modified Euler and RK4 for y′ = x + y, y(0) = 1', () => {
    const e = solveOde(f, 'euler', 0, 1, 0.1, 0.2).result!;
    expect(e.rows).toEqual([['0', '0', '1', '1', '1.1'], ['1', '0.1', '1.1', '1.2', '1.22']]);
    expect(e.y).toBeCloseTo(1.22, 12);
    const h = solveOde(f, 'heun', 0, 1, 0.1, 0.1).result!;
    expect(h.rows[0]).toEqual(['0', '0', '1', '1', '1.1', '1.2', '1.11']);
    const k = solveOde(f, 'rk4', 0, 1, 0.1, 0.2).result!;
    expect(k.rows[0]).toEqual(['0', '0', '1', '0.1', '0.11', '0.1105', '0.12105', '1.110342']);
    // Exact solution: y = 2e^x − x − 1.
    expect(k.y).toBeCloseTo(2 * Math.exp(0.2) - 0.2 - 1, 5);
    expect(k.x).toBeCloseTo(0.2, 12);
  });
  it('explains mistakes', () => {
    expect(solveOde(f, 'euler', 0, 1, 0, 1).error).toMatch(/step size h must be positive/);
    expect(solveOde(f, 'euler', 0, 1, 0.1, 0).error).toMatch(/must be greater than x₀/);
    expect(solveOde(f, 'euler', 0, 1, 0.3, 1).error).toMatch(/whole number of steps/);
    expect(solveOde(f, 'euler', 0, 1, 0.001, 1).error).toMatch(/1000 steps; use at most 40/);
    expect(solveOde(X('y/x', true), 'euler', 0, 1, 0.1, 0.2).error).toMatch(/not defined near x = 0/);
  });
});
