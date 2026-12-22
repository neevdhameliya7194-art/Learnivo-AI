/**
 * Gradient descent, momentum, RMSProp and Adam on the same bowl f(x, y) = (a·x² + b·y²)/2 from the
 * same start, step by step. Momentum adds up gradients without the (1 − β) factor, as PyTorch does.
 * Deterministic, no AI.
 */

export const OPTIMISER_LIMITS = { maxSteps: 200, maxCurve: 1000, maxStart: 100, maxRate: 10 } as const;
export const OPTIMISER_KEYS = ['sgd', 'momentum', 'rmsprop', 'adam'] as const;
export type OptimiserKey = (typeof OPTIMISER_KEYS)[number];
export const OPTIMISER_NAMES: Record<OptimiserKey, string> = { sgd: 'Gradient descent', momentum: 'Momentum', rmsprop: 'RMSProp', adam: 'Adam' };
/** Decay of the squared gradients in RMSProp and in Adam, and the small number that avoids dividing by 0. */
export const OPTIMISER_DECAY = { rho: 0.9, beta2: 0.999, eps: 1e-8 } as const;

export interface OptimiserInput {
  a: number;
  b: number;
  x0: number;
  y0: number;
  rate: number;
  beta: number;
  steps: number;
}

export interface OptimiserRow {
  x: number;
  y: number;
  f: number;
  /** Gradient at the previous point, and the move it led to (absent on the starting row). */
  gx?: number;
  gy?: number;
  dx?: number;
  dy?: number;
}

export interface OptimiserRun {
  key: OptimiserKey;
  rows: OptimiserRow[];
  /** True once f has grown past a million times its first value; the run stops there. */
  diverged: boolean;
}

export interface OptimiserResult {
  input: OptimiserInput;
  runs: Record<OptimiserKey, OptimiserRun>;
  best: OptimiserKey;
  /** Plain gradient descent converges only below this rate, 2 / the larger curvature. */
  limit: number;
  condition: number;
  answer: string;
}

export const showOptimiser = (x: number): string => {
  if (x === 0) return '0';
  const t = Math.abs(x) < 1e-3 || Math.abs(x) >= 1e6 ? x.toExponential(2).replace('e+', ' × 10^').replace('e', ' × 10^') : String(Number(x.toPrecision(4)));
  return t.replaceAll('-', '−');
};

export function parseOptimisers(f: { a: string; b: string; x0: string; y0: string; rate: string; beta: string; steps: string }): { values?: OptimiserInput; error?: string } {
  const L = OPTIMISER_LIMITS;
  const num = (s: string) => {
    const t = s.trim().replace('−', '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  };
  const [a, b, x0, y0, rate, beta, steps] = [f.a, f.b, f.x0, f.y0, f.rate, f.beta, f.steps].map(num) as [number, number, number, number, number, number, number];
  if (!(a > 0 && a <= L.maxCurve && b > 0 && b <= L.maxCurve)) return { error: `Both curvatures must be above 0 and at most ${L.maxCurve}.` };
  if (!(Math.abs(x0) <= L.maxStart && Math.abs(y0) <= L.maxStart)) return { error: `The start must have x and y between −${L.maxStart} and ${L.maxStart}.` };
  if (x0 === 0 && y0 === 0) return { error: 'The start is already at the minimum, (0, 0). Start somewhere else.' };
  if (!(rate > 0 && rate <= L.maxRate)) return { error: `The learning rate must be above 0 and at most ${L.maxRate}.` };
  if (!(beta >= 0 && beta < 1)) return { error: 'β must be at least 0 and less than 1. The usual value is 0.9.' };
  if (!(Number.isInteger(steps) && steps >= 1 && steps <= L.maxSteps)) return { error: `The number of steps must be a whole number from 1 to ${L.maxSteps}.` };
  return { values: { a, b, x0, y0, rate, beta, steps } };
}

function runOptimiser(key: OptimiserKey, input: OptimiserInput): OptimiserRun {
  const { a, b, x0, y0, rate, beta, steps } = input;
  const { rho, beta2, eps } = OPTIMISER_DECAY;
  const f = (x: number, y: number) => (a * x * x + b * y * y) / 2;
  const rows: OptimiserRow[] = [{ x: x0, y: y0, f: f(x0, y0) }];
  const m = [0, 0];
  const s = [0, 0];
  let diverged = false;
  for (let t = 1; t <= steps; t++) {
    const at = rows.at(-1)!;
    const g = [a * at.x, b * at.y];
    const d = g.map((gi, i) => {
      if (key === 'sgd') return -rate * gi;
      if (key === 'momentum') {
        m[i] = beta * m[i]! + gi;
        return -rate * m[i]!;
      }
      if (key === 'rmsprop') {
        s[i] = rho * s[i]! + (1 - rho) * gi * gi;
        return (-rate * gi) / (Math.sqrt(s[i]!) + eps);
      }
      m[i] = beta * m[i]! + (1 - beta) * gi;
      s[i] = beta2 * s[i]! + (1 - beta2) * gi * gi;
      return (-rate * (m[i]! / (1 - beta ** t))) / (Math.sqrt(s[i]! / (1 - beta2 ** t)) + eps);
    });
    const [x, y] = [at.x + d[0]!, at.y + d[1]!];
    rows.push({ x, y, f: f(x, y), gx: g[0], gy: g[1], dx: d[0], dy: d[1] });
    if (f(x, y) > 1e6 * rows[0]!.f) {
      diverged = true;
      break;
    }
  }
  return { key, rows, diverged };
}

export function solveOptimisers(input: OptimiserInput): OptimiserResult {
  const runs = Object.fromEntries(OPTIMISER_KEYS.map((k) => [k, runOptimiser(k, input)])) as Record<OptimiserKey, OptimiserRun>;
  const end = (k: OptimiserKey) => (runs[k].diverged ? Infinity : runs[k].rows.at(-1)!.f);
  const best = OPTIMISER_KEYS.reduce((p, k) => (end(k) < end(p) ? k : p));
  const top = Math.max(input.a, input.b);
  const list = OPTIMISER_KEYS.map((k) => `${OPTIMISER_NAMES[k]} ${runs[k].diverged ? 'blows up' : showOptimiser(end(k))}`).join(', ');
  return {
    input,
    runs,
    best,
    limit: 2 / top,
    condition: top / Math.min(input.a, input.b),
    answer: `After ${input.steps} step${input.steps === 1 ? '' : 's'} from f = ${showOptimiser(runs.sgd.rows[0]!.f)}: ${list}.${end(best) === Infinity ? '' : ` ${OPTIMISER_NAMES[best]} is lowest here.`}`,
  };
}
