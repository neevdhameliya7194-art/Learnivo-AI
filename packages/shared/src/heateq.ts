/**
 * The one-dimensional heat equation u_t = α u_xx on 0 ≤ x ≤ L by finite differences,
 * with fixed end values u(0, t) = a and u(L, t) = b, on N equal intervals (h = L/N) and time
 * steps k, so r = αk/h².
 *  - Explicit (Schmidt): uᵢⁿ⁺¹ = r uᵢ₋₁ⁿ + (1 − 2r) uᵢⁿ + r uᵢ₊₁ⁿ, stable only for r ≤ ½;
 *    at r = ½ it is the Bender–Schmidt formula uᵢⁿ⁺¹ = (uᵢ₋₁ⁿ + uᵢ₊₁ⁿ)/2.
 *  - Crank–Nicolson: −(r/2)uᵢ₋₁ⁿ⁺¹ + (1 + r)uᵢⁿ⁺¹ − (r/2)uᵢ₊₁ⁿ⁺¹ = (r/2)uᵢ₋₁ⁿ + (1 − r)uᵢⁿ + (r/2)uᵢ₊₁ⁿ,
 *    solved each step by the Thomas (tridiagonal) algorithm; stable for every r.
 * Initial shapes: A sin(πx/L), x(L − x), or typed values at the interior nodes. With zero end
 * values the sine and parabola have exact series solutions, shown for comparison.
 * Deterministic, no AI.
 */

export const HEATEQ_LIMITS = { maxIntervals: 20, maxSteps: 50 } as const;

export type HeatEqMethod = 'explicit' | 'cn';
export type HeatEqShape = 'sin' | 'parabola' | 'values';

export interface HeatEqInput {
  length: number;
  alpha: number;
  intervals: number;
  dt: number;
  steps: number;
  left: number;
  right: number;
  shape: HeatEqShape;
  /** Amplitude A for the sine. */
  amplitude: number;
  /** Interior values (N − 1 of them) when shape = 'values'. */
  values: number[];
  method: HeatEqMethod;
}

export interface HeatEqResult {
  input: HeatEqInput;
  h: number;
  r: number;
  stable: boolean;
  xs: number[];
  /** u at every node, one row per time level (row 0 is t = 0). */
  rows: number[][];
  times: number[];
  /** Exact solution at the final time, when known. */
  exact: number[] | null;
  /** Node index reported in the answer (the middle, or just left of it). */
  mid: number;
  maxError: number | null;
  answer: string;
}

export function fmtHeatEq(v: number): string {
  if (!Number.isFinite(v)) return String(v);
  if (Math.abs(v) < 5e-12) return '0';
  const s = Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3 ? v.toExponential(3).replace(/\.?0+e/, 'e') : String(Number(v.toPrecision(4)));
  return s.replace(/-/g, '−');
}

const num = (t: string) => {
  const s = t.trim().replace('−', '-');
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN;
};

export function parseHeatEq(f: {
  length: string;
  alpha: string;
  intervals: string;
  dt: string;
  steps: string;
  left: string;
  right: string;
  amplitude: string;
  values: string;
  shape: HeatEqShape;
  method: HeatEqMethod;
}): { values?: HeatEqInput; error?: string } {
  const length = num(f.length);
  if (!(length > 0 && length <= 1000)) return { error: 'The length L must be a number above 0 (up to 1000).' };
  const alpha = num(f.alpha);
  if (!(alpha > 0 && alpha <= 1e6)) return { error: 'The diffusivity α (c²) must be a number above 0.' };
  const it = f.intervals.trim();
  if (!/^\d+$/.test(it) || Number(it) < 2 || Number(it) > HEATEQ_LIMITS.maxIntervals) return { error: `The number of intervals N must be a whole number from 2 to ${HEATEQ_LIMITS.maxIntervals}.` };
  const intervals = Number(it);
  const dt = num(f.dt);
  if (!(dt > 0)) return { error: 'The time step k must be a number above 0.' };
  const st = f.steps.trim();
  if (!/^\d+$/.test(st) || Number(st) < 1 || Number(st) > HEATEQ_LIMITS.maxSteps) return { error: `The number of time steps must be a whole number from 1 to ${HEATEQ_LIMITS.maxSteps}.` };
  const left = num(f.left);
  const right = num(f.right);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return { error: 'The end values u(0, t) and u(L, t) must be numbers.' };
  let amplitude = 1;
  let values: number[] = [];
  if (f.shape === 'sin') {
    amplitude = num(f.amplitude);
    if (!Number.isFinite(amplitude)) return { error: 'The amplitude A must be a number.' };
  }
  if (f.shape === 'values') {
    const parts = f.values
      .split(/[,\s]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    values = parts.map(num);
    if (values.some((v) => !Number.isFinite(v))) return { error: 'The starting values must be numbers separated by commas.' };
    if (values.length !== intervals - 1) return { error: `Give ${intervals - 1} starting values, one for each inside node (N − 1 = ${intervals - 1}); you gave ${values.length}.` };
  }
  return { values: { length, alpha, intervals, dt, steps: Number(st), left, right, shape: f.shape, amplitude, values, method: f.method } };
}

/** Solve a tridiagonal system (Thomas algorithm): sub[i]·x[i−1] + diag[i]·x[i] + sup[i]·x[i+1] = rhs[i]. */
export function heatThomas(sub: number[], diag: number[], sup: number[], rhs: number[]): number[] {
  const n = diag.length;
  const c = new Array<number>(n).fill(0);
  const d = new Array<number>(n).fill(0);
  c[0] = sup[0]! / diag[0]!;
  d[0] = rhs[0]! / diag[0]!;
  for (let i = 1; i < n; i++) {
    const m = diag[i]! - sub[i]! * c[i - 1]!;
    c[i] = sup[i]! / m;
    d[i] = (rhs[i]! - sub[i]! * d[i - 1]!) / m;
  }
  const x = new Array<number>(n).fill(0);
  x[n - 1] = d[n - 1]!;
  for (let i = n - 2; i >= 0; i--) x[i] = d[i]! - c[i]! * x[i + 1]!;
  return x;
}

/** Exact solution for the sine or parabola with zero end values (series for the parabola). */
export function heatExact(input: HeatEqInput, x: number, t: number): number | null {
  if (input.left !== 0 || input.right !== 0 || input.shape === 'values') return null;
  const { length: L, alpha } = input;
  if (input.shape === 'sin') return input.amplitude * Math.sin((Math.PI * x) / L) * Math.exp((-alpha * Math.PI * Math.PI * t) / (L * L));
  let s = 0;
  for (let n = 1; n < 400; n += 2) s += ((8 * L * L) / (n ** 3 * Math.PI ** 3)) * Math.sin((n * Math.PI * x) / L) * Math.exp((-alpha * n * n * Math.PI * Math.PI * t) / (L * L));
  return s;
}

export function solveHeatEq(input: HeatEqInput): HeatEqResult {
  const { length: L, alpha, intervals: N, dt: k, steps, left: a, right: b, method } = input;
  const h = L / N;
  const r = (alpha * k) / (h * h);
  const xs = Array.from({ length: N + 1 }, (_, i) => (i * L) / N);
  const first = xs.map((x, i) => {
    if (i === 0) return a;
    if (i === N) return b;
    if (input.shape === 'sin') return input.amplitude * Math.sin((Math.PI * x) / L);
    if (input.shape === 'parabola') return x * (L - x);
    return input.values[i - 1]!;
  });
  const rows = [first];
  for (let n = 0; n < steps; n++) {
    const u = rows[n]!;
    let next: number[];
    if (method === 'explicit') {
      next = u.map((v, i) => (i === 0 ? a : i === N ? b : r * u[i - 1]! + (1 - 2 * r) * v + r * u[i + 1]!));
    } else {
      const m = N - 1;
      const sub = Array.from({ length: m }, (_, i) => (i === 0 ? 0 : -r / 2));
      const sup = Array.from({ length: m }, (_, i) => (i === m - 1 ? 0 : -r / 2));
      const diag = new Array<number>(m).fill(1 + r);
      const rhs = Array.from({ length: m }, (_, j) => {
        const i = j + 1;
        let v = (r / 2) * u[i - 1]! + (1 - r) * u[i]! + (r / 2) * u[i + 1]!;
        if (i === 1) v += (r / 2) * a;
        if (i === N - 1) v += (r / 2) * b;
        return v;
      });
      next = [a, ...heatThomas(sub, diag, sup, rhs), b];
    }
    rows.push(next);
  }
  const times = rows.map((_, n) => n * k);
  const T = steps * k;
  const ex = xs.map((x) => heatExact(input, x, T));
  const exact = ex.every((v) => v !== null) ? (ex as number[]) : null;
  const last = rows[steps]!;
  const maxError = exact ? Math.max(...exact.map((v, i) => Math.abs(v - last[i]!))) : null;
  const mid = Math.floor(N / 2);
  const stable = method === 'cn' || r <= 0.5 + 1e-12;
  const name = method === 'cn' ? 'Crank–Nicolson' : Math.abs(r - 0.5) < 1e-9 ? 'Bender–Schmidt (explicit, r = ½)' : 'the explicit (Schmidt) scheme';
  const at = `u(${fmtHeatEq(xs[mid]!)}, ${fmtHeatEq(T)}) ≈ ${fmtHeatEq(last[mid]!)}`;
  const ext = exact ? `; the exact value is ${fmtHeatEq(exact[mid]!)}` : '';
  const warn = stable ? '' : ` Warning: r = ${fmtHeatEq(r)} is above ½, so the explicit scheme is unstable and errors grow every step.`;
  const answer = `With ${name}, r = αk/h² = ${fmtHeatEq(alpha)} × ${fmtHeatEq(k)}/${fmtHeatEq(h)}² = ${fmtHeatEq(r)}. After ${steps} step${steps === 1 ? '' : 's'}, ${at}${ext}.${warn}`;
  return { input, h, r, stable, xs, rows, times, exact, mid, maxError, answer };
}
