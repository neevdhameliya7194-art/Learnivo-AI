/**
 * Gradient descent for a straight line y = w·x + b, one step at a time: predictions, errors,
 * the two gradients, the update and the cost. Deterministic, no AI.
 */

export const GD_LIMITS = { maxPoints: 12, maxSteps: 50, maxValue: 1000, maxRate: 10 } as const;

/** Cost convention: J = (1/2n) Σ(ŷ − y)², or the plain mean squared error (1/n) Σ(ŷ − y)². */
export type CostForm = 'half' | 'mean';
export const COST_INFO: Record<CostForm, { name: string; cost: string; gradient: string }> = {
  half: { name: 'J = (1/2n) Σ(ŷ − y)²', cost: '(1/2n) Σ(ŷ − y)²', gradient: '∂J/∂w = (1/n) Σ(ŷ − y)x,  ∂J/∂b = (1/n) Σ(ŷ − y)' },
  mean: { name: 'J = (1/n) Σ(ŷ − y)²', cost: '(1/n) Σ(ŷ − y)²', gradient: '∂J/∂w = (2/n) Σ(ŷ − y)x,  ∂J/∂b = (2/n) Σ(ŷ − y)' },
};

const NUMBER = '-?(?:\\d+\\.?\\d*|\\.\\d+)';

/** "(1, 2), (2, 4)" or one "x, y" pair per line. */
export function parseGdPoints(text: string): { pairs?: [number, number][]; error?: string } {
  const clean = text.replace(/[−–]/g, '-').trim();
  if (!clean) return { error: 'Type the data points, like (1, 2), (2, 4), (3, 6).' };
  const groups = clean.includes('(') ? [...clean.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!) : clean.split(/[;\n]+/);
  const pairs: [number, number][] = [];
  for (const g of groups.map((x) => x.trim()).filter(Boolean)) {
    const m = new RegExp(`^(${NUMBER})\\s*[,\\s]\\s*(${NUMBER})$`).exec(g);
    if (!m) return { error: `"${g.slice(0, 16)}" is not a point. Write each point as x, y.` };
    pairs.push([Number(m[1]), Number(m[2])]);
  }
  if (pairs.length < 2) return { error: 'Type at least 2 points.' };
  if (pairs.length > GD_LIMITS.maxPoints) return { error: `Use at most ${GD_LIMITS.maxPoints} points.` };
  if (pairs.flat().some((v) => Math.abs(v) > GD_LIMITS.maxValue)) return { error: `Keep the values between −${GD_LIMITS.maxValue} and ${GD_LIMITS.maxValue}.` };
  return { pairs };
}

export interface GdSettings {
  w: number;
  b: number;
  rate: number;
  steps: number;
  form: CostForm;
}
export function parseGdSettings(w: string, b: string, rate: string, steps: string, form: CostForm): { settings?: GdSettings; error?: string } {
  const num = (s: string) => (new RegExp(`^${NUMBER}$`).test(s.trim().replace(/[−–]/g, '-')) ? Number(s.trim().replace(/[−–]/g, '-')) : NaN);
  const [w0, b0, a] = [num(w), num(b), num(rate)];
  if (!Number.isFinite(w0)) return { error: 'The starting w must be a number, like 0.' };
  if (!Number.isFinite(b0)) return { error: 'The starting b must be a number, like 0.' };
  if (Math.abs(w0) > GD_LIMITS.maxValue || Math.abs(b0) > GD_LIMITS.maxValue) return { error: `Keep the starting values between −${GD_LIMITS.maxValue} and ${GD_LIMITS.maxValue}.` };
  if (!Number.isFinite(a)) return { error: 'The learning rate must be a number, like 0.1.' };
  if (a <= 0) return { error: 'The learning rate must be more than 0.' };
  if (a > GD_LIMITS.maxRate) return { error: `Keep the learning rate at ${GD_LIMITS.maxRate} or less.` };
  if (!/^\s*\d+\s*$/.test(steps)) return { error: 'The number of steps must be a whole number, like 3.' };
  const n = Number(steps);
  if (n < 1) return { error: 'Use at least 1 step.' };
  if (n > GD_LIMITS.maxSteps) return { error: `Use at most ${GD_LIMITS.maxSteps} steps.` };
  return { settings: { w: w0, b: b0, rate: a, steps: n, form } };
}

/** Up to 4 decimal places, with a real minus sign. */
export function showG(v: number): string {
  if (!Number.isFinite(v)) return v > 0 ? 'too large' : 'too small';
  if (Math.abs(v) >= 1e9) return v.toExponential(2).replace('-', '−').replace('e+', ' × 10^');
  const x = Number(v.toFixed(4));
  return String(Object.is(x, -0) ? 0 : x).replace('-', '−');
}

export interface GdStep {
  step: number;
  w: number;
  b: number;
  rows: { x: number; y: number; predicted: number; error: number }[];
  /** Cost at the start of the step, with (w, b). */
  cost: number;
  dw: number;
  db: number;
  newW: number;
  newB: number;
  working: string[];
}
export interface GdResult {
  steps: GdStep[];
  w: number;
  b: number;
  /** Cost after the last step. */
  cost: number;
  /** The least-squares line that gradient descent is heading for; null when every x is the same. */
  best: { w: number; b: number; cost: number } | null;
  diverged: boolean;
  notes: string[];
}

export function costOf(pairs: readonly [number, number][], w: number, b: number, form: CostForm): number {
  const sum = pairs.reduce((s, [x, y]) => s + (w * x + b - y) ** 2, 0);
  return sum / (form === 'half' ? 2 * pairs.length : pairs.length);
}

export function gradientDescent(pairs: readonly [number, number][], s: GdSettings): GdResult {
  const n = pairs.length;
  const k = s.form === 'half' ? 1 : 2;
  let [w, b] = [s.w, s.b];
  const steps: GdStep[] = [];
  let diverged = false;
  for (let step = 1; step <= s.steps; step++) {
    const rows = pairs.map(([x, y]) => ({ x, y, predicted: w * x + b, error: w * x + b - y }));
    const sumEx = rows.reduce((t, r) => t + r.error * r.x, 0);
    const sumE = rows.reduce((t, r) => t + r.error, 0);
    const dw = (k * sumEx) / n;
    const db = (k * sumE) / n;
    const [newW, newB] = [w - s.rate * dw, b - s.rate * db];
    const frac = k === 1 ? `1/${n}` : `2/${n}`;
    steps.push({
      step,
      w,
      b,
      rows,
      cost: costOf(pairs, w, b, s.form),
      dw,
      db,
      newW,
      newB,
      working: [
        `∂J/∂w = (${frac}) × Σ(ŷ − y)x = (${frac}) × ${showG(sumEx)} = ${showG(dw)}`,
        `∂J/∂b = (${frac}) × Σ(ŷ − y) = (${frac}) × ${showG(sumE)} = ${showG(db)}`,
        `w = ${showG(w)} − ${showG(s.rate)} × ${dw < 0 ? `(${showG(dw)})` : showG(dw)} = ${showG(newW)}`,
        `b = ${showG(b)} − ${showG(s.rate)} × ${db < 0 ? `(${showG(db)})` : showG(db)} = ${showG(newB)}`,
      ],
    });
    [w, b] = [newW, newB];
    if (!Number.isFinite(w) || !Number.isFinite(b) || Math.abs(w) > 1e12 || Math.abs(b) > 1e12) {
      diverged = true;
      break;
    }
  }
  const cost = costOf(pairs, w, b, s.form);
  const first = steps[0]!.cost;
  if (cost > first * (1 + 1e-9) && cost > 1e-12) diverged = true;
  // Closed-form least squares, for comparison.
  const mx = pairs.reduce((t, p) => t + p[0], 0) / n;
  const my = pairs.reduce((t, p) => t + p[1], 0) / n;
  const sxx = pairs.reduce((t, p) => t + (p[0] - mx) ** 2, 0);
  const best = sxx < 1e-12 ? null : (() => {
    const bw = pairs.reduce((t, p) => t + (p[0] - mx) * (p[1] - my), 0) / sxx;
    const bb = my - bw * mx;
    return { w: bw, b: bb, cost: costOf(pairs, bw, bb, s.form) };
  })();
  const notes: string[] = [];
  if (diverged) notes.push('The cost is going up, not down: the learning rate is too large for this data, so each step overshoots. Try a smaller rate.');
  else if (best && Math.abs(w - best.w) < 0.005 && Math.abs(b - best.b) < 0.005) notes.push('The line has reached the least-squares line (to 2 decimal places), so more steps change almost nothing.');
  else if (steps.length >= 2 && cost > 0 && (first - cost) / first < 0.01) notes.push('The cost has fallen by less than 1%: the learning rate is very small, so many more steps are needed.');
  if (!best) notes.push('Every x is the same, so many lines fit equally well and there is no single best line.');
  return { steps, w, b, cost, best, diverged, notes };
}
