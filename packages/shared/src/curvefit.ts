/**
 * Curve fitting by the method of least squares, as taught in engineering mathematics:
 *   straight line   y = a + bx          normal equations Σy = na + bΣx, Σxy = aΣx + bΣx²
 *   parabola        y = a + bx + cx²    three normal equations up to Σx⁴ and Σx²y
 *   exponential     y = a·e^(bx)        fit Y = ln y = A + bx, then a = e^A
 *   power           y = a·x^b           fit Y = ln y = A + b·X with X = ln x, then a = e^A
 * The normal equations are solved by elimination. Deterministic, no AI.
 */

export const CURVEFIT_LIMITS = { maxPoints: 20 } as const;

export type CurveFitModel = 'line' | 'parabola' | 'exp' | 'power';

export interface CurveFitInput {
  model: CurveFitModel;
  xs: number[];
  ys: number[];
  /** Optional x at which to estimate y. */
  at: number | null;
}

export interface CurveFitResult {
  input: CurveFitInput;
  /** a, b and (parabola only) c of the fitted curve. */
  a: number;
  b: number;
  c: number | null;
  equation: string;
  /** Column names and rows of the table of sums (the last row is the Σ row). */
  header: string[];
  rows: string[][];
  normal: string[];
  steps: string[];
  fitted: number[];
  residuals: number[];
  sse: number;
  r2: number;
  estimate: number | null;
  answer: string;
}

/** Four significant figures with a real minus sign. */
export function showFit(v: number): string {
  const n = Number(v.toPrecision(4));
  if (Object.is(n, -0) || n === 0) return '0';
  return String(n).replace('-', '−');
}

const MODEL_NAME: Record<CurveFitModel, string> = { line: 'straight line', parabola: 'parabola', exp: 'exponential curve', power: 'power curve' };
const MODEL_A: Record<CurveFitModel, string> = { line: 'A straight line', parabola: 'A parabola', exp: 'An exponential curve', power: 'A power curve' };

function parseList(text: string, name: string): { v?: number[]; error?: string } {
  const parts = text
    .replace(/[−–]/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (!parts.length) return { error: `Type the ${name} values, separated by spaces or commas.` };
  const v = parts.map(Number);
  const bad = parts.find((p, i) => !Number.isFinite(v[i]!) || !/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(p));
  if (bad !== undefined) return { error: `"${bad}" in the ${name} values is not a number.` };
  return { v };
}

export function parseCurveFit(model: CurveFitModel, xText: string, yText: string, atText: string): { values?: CurveFitInput; error?: string } {
  const px = parseList(xText, 'x');
  if (px.error) return { error: px.error };
  const py = parseList(yText, 'y');
  if (py.error) return { error: py.error };
  const xs = px.v!;
  const ys = py.v!;
  if (xs.length !== ys.length) return { error: `There are ${xs.length} x values but ${ys.length} y values; give one y for every x.` };
  if (xs.length > CURVEFIT_LIMITS.maxPoints) return { error: `Use at most ${CURVEFIT_LIMITS.maxPoints} points.` };
  const need = model === 'parabola' ? 3 : 2;
  if (new Set(xs).size < need) return { error: `${MODEL_A[model]} needs at least ${need} different x values.` };
  if ((model === 'exp' || model === 'power') && ys.some((y) => y <= 0)) return { error: `${MODEL_A[model]} takes ln y, so every y must be greater than 0.` };
  if (model === 'power' && xs.some((x) => x <= 0)) return { error: 'A power curve takes ln x, so every x must be greater than 0.' };
  let at: number | null = null;
  const t = atText.trim().replace(/[−–]/g, '-');
  if (t) {
    at = Number(t);
    if (!Number.isFinite(at) || !/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return { error: 'The x to estimate at must be a number, or leave it empty.' };
    if (model === 'power' && at <= 0) return { error: 'A power curve is only defined for x greater than 0, so estimate at a positive x.' };
  }
  return { values: { model, xs, ys, at } };
}

/** Solve a small linear system by Gaussian elimination with partial pivoting. */
function solveSystem(m: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const A = m.map((row, i) => [...row, rhs[i]!]);
  for (let col = 0; col < n; col++) {
    let p = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r]![col]!) > Math.abs(A[p]![col]!)) p = r;
    [A[col], A[p]] = [A[p]!, A[col]!];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r]![col]! / A[col]![col]!;
      for (let k = col; k <= n; k++) A[r]![k]! -= f * A[col]![k]!;
    }
  }
  return A.map((row, i) => row[n]! / row[i]!);
}

const par = (v: number) => (v < 0 ? `(${showFit(v)})` : showFit(v));
const signed = (v: number, unit: string) => `${v < 0 ? '−' : '+'} ${showFit(Math.abs(v))}${unit}`;

export function solveCurveFit(input: CurveFitInput): CurveFitResult {
  const { model, xs, ys, at } = input;
  const n = xs.length;
  const logY = model === 'exp' || model === 'power';
  const X = model === 'power' ? xs.map(Math.log) : xs;
  const Y = logY ? ys.map(Math.log) : ys;
  const sum = (f: (i: number) => number) => xs.reduce((s, _, i) => s + f(i), 0);
  const Xn = model === 'power' ? 'X' : 'x';
  const Yn = logY ? 'Y' : 'y';
  const steps: string[] = [];
  if (model === 'exp') steps.push('Take logs: ln y = ln a + bx, a straight line Y = A + bx in Y = ln y, with A = ln a.');
  if (model === 'power') steps.push('Take logs: ln y = ln a + b·ln x, a straight line Y = A + bX in X = ln x and Y = ln y, with A = ln a.');
  let a: number;
  let b: number;
  let c: number | null = null;
  let header: string[];
  let rows: string[][];
  let normal: string[];
  const Sx = sum((i) => X[i]!);
  const Sy = sum((i) => Y[i]!);
  const Sxx = sum((i) => X[i]! ** 2);
  const Sxy = sum((i) => X[i]! * Y[i]!);
  if (model === 'parabola') {
    const Sx3 = sum((i) => X[i]! ** 3);
    const Sx4 = sum((i) => X[i]! ** 4);
    const Sx2y = sum((i) => X[i]! ** 2 * Y[i]!);
    header = ['x', 'y', 'x²', 'x³', 'x⁴', 'xy', 'x²y'];
    rows = xs.map((x, i) => [x, ys[i]!, x ** 2, x ** 3, x ** 4, x * ys[i]!, x ** 2 * ys[i]!].map(showFit));
    rows.push(['Σ ' + showFit(Sx), showFit(Sy), showFit(Sxx), showFit(Sx3), showFit(Sx4), showFit(Sxy), showFit(Sx2y)]);
    normal = [
      `Σy = na + bΣx + cΣx²:  ${showFit(Sy)} = ${n}a + ${showFit(Sx)}b + ${showFit(Sxx)}c`,
      `Σxy = aΣx + bΣx² + cΣx³:  ${showFit(Sxy)} = ${showFit(Sx)}a + ${showFit(Sxx)}b + ${showFit(Sx3)}c`,
      `Σx²y = aΣx² + bΣx³ + cΣx⁴:  ${showFit(Sx2y)} = ${showFit(Sxx)}a + ${showFit(Sx3)}b + ${showFit(Sx4)}c`,
    ];
    [a, b, c] = solveSystem(
      [
        [n, Sx, Sxx],
        [Sx, Sxx, Sx3],
        [Sxx, Sx3, Sx4],
      ],
      [Sy, Sxy, Sx2y],
    ) as [number, number, number];
    steps.push(`Solving the three equations: a = ${showFit(a)}, b = ${showFit(b)}, c = ${showFit(c)}.`);
  } else {
    header = model === 'line' ? ['x', 'y', 'x²', 'xy'] : model === 'exp' ? ['x', 'y', 'Y = ln y', 'x²', 'xY'] : ['x', 'y', 'X = ln x', 'Y = ln y', 'X²', 'XY'];
    rows = xs.map((x, i) => {
      const y = ys[i]!;
      if (model === 'line') return [x, y, x * x, x * y].map(showFit);
      if (model === 'exp') return [x, y, Y[i]!, x * x, x * Y[i]!].map(showFit);
      return [x, y, X[i]!, Y[i]!, X[i]! ** 2, X[i]! * Y[i]!].map(showFit);
    });
    const sigmaRow = model === 'line' ? [Sx, Sy, Sxx, Sxy] : model === 'exp' ? [Sx, sum((i) => ys[i]!), Sy, Sxx, Sxy] : [sum((i) => xs[i]!), sum((i) => ys[i]!), Sx, Sy, Sxx, Sxy];
    rows.push(sigmaRow.map((v, k) => (k === 0 ? 'Σ ' : '') + showFit(v)));
    const A0 = model === 'line' ? 'a' : 'A';
    normal = [`Σ${Yn} = n${A0} + bΣ${Xn}:  ${showFit(Sy)} = ${n}${A0} + ${showFit(Sx)}b`, `Σ${Xn}${Yn} = ${A0}Σ${Xn} + bΣ${Xn}²:  ${showFit(Sxy)} = ${showFit(Sx)}${A0} + ${showFit(Sxx)}b`];
    const den = n * Sxx - Sx * Sx;
    b = (n * Sxy - Sx * Sy) / den;
    const A = (Sy - b * Sx) / n;
    steps.push(`b = (nΣ${Xn}${Yn} − Σ${Xn}Σ${Yn}) / (nΣ${Xn}² − (Σ${Xn})²) = (${n} × ${showFit(Sxy)} − ${par(Sx)} × ${par(Sy)}) / (${n} × ${showFit(Sxx)} − ${par(Sx)}²) = ${showFit(b)}.`);
    steps.push(`${A0} = (Σ${Yn} − bΣ${Xn}) / n = (${showFit(Sy)} − ${par(b)} × ${par(Sx)}) / ${n} = ${showFit(A)}.`);
    if (logY) {
      a = Math.exp(A);
      steps.push(`a = e^A = e^${showFit(A)} = ${showFit(a)}.`);
    } else a = A;
  }
  const f = (x: number) => (model === 'line' ? a + b * x : model === 'parabola' ? a + b * x + c! * x * x : model === 'exp' ? a * Math.exp(b * x) : a * x ** b);
  const equation =
    model === 'line'
      ? `y = ${showFit(a)} ${signed(b, 'x')}`
      : model === 'parabola'
        ? `y = ${showFit(a)} ${signed(b, 'x')} ${signed(c!, 'x²')}`
        : model === 'exp'
          ? `y = ${showFit(a)}·e^(${showFit(b)}x)`
          : `y = ${showFit(a)}·x^${showFit(b)}`;
  const fitted = xs.map(f);
  const residuals = ys.map((y, i) => y - fitted[i]!);
  const sse = residuals.reduce((s, e) => s + e * e, 0);
  const mean = ys.reduce((s, y) => s + y, 0) / n;
  const sst = ys.reduce((s, y) => s + (y - mean) ** 2, 0);
  const r2 = sst === 0 ? 1 : 1 - sse / sst;
  steps.push(`Sum of squared errors Σ(y − ŷ)² = ${showFit(sse)}; R² = 1 − SSE/SST = ${showFit(r2)}${logY ? ' (on y itself, not on ln y)' : ''}.`);
  const estimate = at === null ? null : f(at);
  if (estimate !== null) steps.push(`At x = ${showFit(at!)}: ŷ = ${showFit(estimate)}${at! < Math.min(...xs) || at! > Math.max(...xs) ? ' (outside the data, so an extrapolation: trust it less)' : ''}.`);
  return {
    input,
    a,
    b,
    c,
    equation,
    header,
    rows,
    normal,
    steps,
    fitted,
    residuals,
    sse,
    r2,
    estimate,
    answer: `Best ${MODEL_NAME[model]}: ${equation} (R² = ${showFit(r2)})${estimate === null ? '' : `; y(${showFit(at!)}) ≈ ${showFit(estimate)}`}`,
  };
}
