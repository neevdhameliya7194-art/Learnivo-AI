/**
 * Gradient boosting for regression with squared error and one split per tree (stumps). F₀ is the mean of y.
 * Each round fits a stump to the residuals y − F, by the split with the smallest sum of squares, and adds
 * rate × its leaf means. Splits lie midway between neighbouring x values; the leftmost of equally good splits
 * wins. Deterministic, no AI.
 */

export interface GbInput {
  x: number[];
  y: number[];
  rate: number;
  rounds: number;
}

export interface GbStump {
  split: number;
  /** Mean residual on each side (x < split goes left). */
  left: number;
  right: number;
  /** Sum of squares of the residuals after the stump alone. */
  sse: number;
}

export interface GbRound {
  /** Residuals this tree learns from. */
  residual: number[];
  stump: GbStump;
  /** Prediction after the tree is added. */
  pred: number[];
  mse: number;
}

export interface GbResult {
  input: GbInput;
  base: number;
  baseMse: number;
  rounds: GbRound[];
  answer: string;
}

export const GRADBOOST_LIMITS = { minPoints: 3, maxPoints: 12, maxRounds: 30 } as const;
export const showGb = (v: number, digits = 4): string => String(Number((Math.abs(v) < 1e-10 ? 0 : v).toPrecision(digits)) + 0).replace('-', '−');
const mean = (v: number[]) => v.reduce((s, a) => s + a, 0) / v.length;
const squares = (v: number[], m: number) => v.reduce((s, a) => s + (a - m) ** 2, 0);

/** Best single split for values v at the (sorted) places x. */
export function gbStump(x: number[], v: number[]): GbStump {
  let best: GbStump | null = null;
  for (let i = 1; i < x.length; i++) {
    if (x[i] === x[i - 1]) continue;
    const [l, r] = [v.slice(0, i), v.slice(i)];
    const [left, right] = [mean(l), mean(r)];
    const sse = squares(l, left) + squares(r, right);
    if (!best || sse < best.sse - 1e-9 * (1 + best.sse)) best = { split: (x[i]! + x[i - 1]!) / 2, left, right, sse };
  }
  return best!;
}

export function solveGb(input: GbInput): GbResult {
  const { x, y, rate } = input;
  const base = mean(y);
  let pred = y.map(() => base);
  const rounds: GbRound[] = [];
  for (let k = 0; k < input.rounds; k++) {
    const residual = y.map((v, i) => v - pred[i]!);
    const stump = gbStump(x, residual);
    pred = pred.map((p, i) => p + rate * (x[i]! < stump.split ? stump.left : stump.right));
    rounds.push({ residual, stump, pred, mse: squares(y.map((v, i) => v - pred[i]!), 0) / y.length });
  }
  const baseMse = squares(y, base) / y.length;
  const answer = `The mean alone has a mean squared error of ${showGb(baseMse)}. After ${input.rounds} tree${input.rounds === 1 ? '' : 's'} it is ${showGb(rounds.at(-1)!.mse)}.`;
  return { input, base, baseMse, rounds, answer };
}

/** Prediction at any place after the first k trees. */
export const gbPredict = (r: GbResult, at: number, k: number): number => r.rounds.slice(0, k).reduce((s, t) => s + r.input.rate * (at < t.stump.split ? t.stump.left : t.stump.right), r.base);

export function parseGb(t: { points: string; rate: string; rounds: string }): { values?: GbInput; error?: string } {
  const pts: [number, number][] = [];
  for (const s of t.points.split(/[\n;,]+/).map((p) => p.trim()).filter(Boolean)) {
    const m = /^([-−]?\d*\.?\d+)\s+([-−]?\d*\.?\d+)$/.exec(s);
    if (!m) return { error: `"${s.slice(0, 20)}" is not a point. Type x and y, such as 2 5.5, and a comma between points.` };
    const p: [number, number] = [Number(m[1]!.replace('−', '-')), Number(m[2]!.replace('−', '-'))];
    if (p.some((v) => Math.abs(v) > 10000)) return { error: 'Coordinates must be between −10000 and 10000.' };
    pts.push(p);
  }
  const { minPoints, maxPoints, maxRounds } = GRADBOOST_LIMITS;
  if (pts.length < minPoints || pts.length > maxPoints) return { error: `Use ${minPoints} to ${maxPoints} points.` };
  if (new Set(pts.map((p) => p[0])).size < 2) return { error: 'At least two points need different x values, or there is nothing to split.' };
  const rate = /^\d*\.?\d+$/.test(t.rate.trim()) ? Number(t.rate) : NaN;
  if (!(rate >= 0.01 && rate <= 1)) return { error: 'The learning rate must be 0.01 to 1.' };
  const rounds = /^\d{1,3}$/.test(t.rounds.trim()) ? Number(t.rounds) : NaN;
  if (!(rounds >= 1 && rounds <= maxRounds)) return { error: `The number of trees must be 1 to ${maxRounds}.` };
  pts.sort((a, b) => a[0] - b[0]);
  return { values: { x: pts.map((p) => p[0]), y: pts.map((p) => p[1]), rate, rounds } };
}
