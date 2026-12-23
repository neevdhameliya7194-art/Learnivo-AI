/**
 * Step size and stability for y′ = −λ·y + c with y(0) = y₀ (λ > 0), the usual test equation.
 * Exact: y = c/λ + (y₀ − c/λ)·e^(−λt). Every method below multiplies the distance to the final value
 * c/λ by the same factor R in each step, with z = hλ:
 *   forward Euler 1 − z, backward Euler 1/(1 + z), trapezium (1 − z/2)/(1 + z/2),
 *   RK4 1 − z + z²/2 − z³/6 + z⁴/24.
 * |R| < 1: the error dies out. The values are found by doing the steps, not from R. Deterministic, no AI.
 */

export const STIFF_LIMITS = { steps: 40 } as const;
/** RK4 is stable up to this hλ (the real root of z³ − 4z² + 12z − 24 = 0). */
export const STIFF_RK4 = 2.7852935634;

export type StiffMethod = 'forward' | 'backward' | 'trapezium' | 'rk4';
export const STIFF_METHODS: { id: StiffMethod; name: string }[] = [
  { id: 'forward', name: 'Forward Euler' },
  { id: 'backward', name: 'Backward Euler' },
  { id: 'trapezium', name: 'Trapezium rule' },
  { id: 'rk4', name: 'Runge–Kutta 4' },
];

export interface StiffInput {
  lambda: number;
  c: number;
  y0: number;
  h: number;
  steps: number;
}

export type StiffVerdict = 'smooth' | 'swings' | 'stuck' | 'grows';

export interface StiffRun {
  id: StiffMethod;
  name: string;
  factor: number;
  verdict: StiffVerdict;
  y: number[];
}

export interface StiffResult {
  input: StiffInput;
  z: number;
  final: number;
  exact: number[];
  runs: Record<StiffMethod, StiffRun>;
  /** Largest stable step of forward Euler and RK4. */
  maxForward: number;
  maxRk4: number;
  answer: string;
}

export const showStiff = (v: number): string => {
  if (v !== 0 && (Math.abs(v) >= 1e6 || Math.abs(v) < 1e-4)) return v.toExponential(2).replace('e+', 'e').replaceAll('-', '−');
  return String(Number(v.toPrecision(4)) + 0).replace('-', '−');
};

export function stiffFactor(id: StiffMethod, z: number): number {
  if (id === 'forward') return 1 - z;
  if (id === 'backward') return 1 / (1 + z);
  if (id === 'trapezium') return (1 - z / 2) / (1 + z / 2);
  return 1 - z + (z * z) / 2 - z ** 3 / 6 + z ** 4 / 24;
}

export function stiffStep(id: StiffMethod, y: number, { lambda, c, h }: Pick<StiffInput, 'lambda' | 'c' | 'h'>): number {
  const f = (v: number) => -lambda * v + c;
  if (id === 'forward') return y + h * f(y);
  // The new value stands on both sides; for this equation it can be solved for.
  if (id === 'backward') return (y + h * c) / (1 + h * lambda);
  if (id === 'trapezium') return (y + (h / 2) * (f(y) + c)) / (1 + (h * lambda) / 2);
  const k1 = f(y);
  const k2 = f(y + (h / 2) * k1);
  const k3 = f(y + (h / 2) * k2);
  const k4 = f(y + h * k3);
  return y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
}

export function solveStiff(input: StiffInput): StiffResult {
  const { lambda, c, y0, h, steps } = input;
  const z = h * lambda;
  const final = c / lambda;
  const exact = Array.from({ length: steps + 1 }, (_, i) => final + (y0 - final) * Math.exp(-lambda * h * i));
  const run = (id: StiffMethod): StiffRun => {
    const factor = stiffFactor(id, z);
    const y = [y0];
    for (let i = 0; i < steps; i++) y.push(stiffStep(id, y[i]!, input));
    const size = Math.abs(factor);
    const verdict: StiffVerdict = Math.abs(size - 1) < 1e-9 ? 'stuck' : size > 1 ? 'grows' : factor < 0 ? 'swings' : 'smooth';
    return { id, name: STIFF_METHODS.find((m) => m.id === id)!.name, factor, verdict, y };
  };
  const runs = { forward: run('forward'), backward: run('backward'), trapezium: run('trapezium'), rk4: run('rk4') };
  const s = showStiff;
  const text = {
    smooth: 'goes smoothly to the final value',
    swings: 'swings around the final value, but settles',
    stuck: 'swings for ever and never settles',
    grows: 'grows without limit',
  }[runs.forward.verdict];
  const answer = `hλ = ${s(z)}: forward Euler ${text}. Its step must be below 2/λ = ${s(2 / lambda)}; backward Euler is stable with every step.`;
  return { input, z, final, exact, runs, maxForward: 2 / lambda, maxRk4: STIFF_RK4 / lambda, answer };
}

export function parseStiff(t: Record<keyof StiffInput, string>): { values?: StiffInput; error?: string } {
  const num = (s: string) => {
    const v = s.trim().replace('−', '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(v) ? Number(v) : NaN;
  };
  const lambda = num(t.lambda);
  if (!(lambda >= 0.01 && lambda <= 10000)) return { error: 'λ must be 0.01 to 10000.' };
  const c = num(t.c);
  if (!(Math.abs(c) <= 1e5)) return { error: 'The constant c must be −100000 to 100000.' };
  const y0 = num(t.y0);
  if (!(Math.abs(y0) <= 1000)) return { error: 'The start value must be −1000 to 1000.' };
  if (Math.abs(y0 - c / lambda) < 1e-9) return { error: 'The start value is already the final value c/λ, so nothing would change.' };
  const h = num(t.h);
  if (!(h >= 0.00001 && h <= 100)) return { error: 'The step h must be 0.00001 to 100.' };
  if (h * lambda > 100) return { error: 'hλ must be at most 100. Use a smaller step.' };
  const steps = num(t.steps);
  if (!Number.isInteger(steps) || steps < 1 || steps > STIFF_LIMITS.steps) return { error: `Use 1 to ${STIFF_LIMITS.steps} steps.` };
  return { values: { lambda, c, y0, h, steps } };
}
