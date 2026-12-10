/**
 * Logistic regression with one feature, trained by batch gradient descent on the average
 * cross-entropy loss: p = σ(w·x + b). Shows the loss falling, the S-curve, the decision boundary
 * x = −b/w, and the accuracy at threshold 0.5. Deterministic (starts at w = b = 0), no AI.
 */

export const LOGISTIC_LIMITS = { maxPoints: 40, maxEpochs: 5000, maxAbsX: 1000 } as const;

export interface LogisticPoint {
  x: number;
  y: 0 | 1;
}

export interface LogisticInput {
  points: LogisticPoint[];
  rate: number;
  epochs: number;
}

export interface LogisticSnapshot {
  epoch: number;
  w: number;
  b: number;
  loss: number;
}

export interface LogisticResult {
  input: LogisticInput;
  w: number;
  b: number;
  loss: number;
  /** Where p = 0.5; null when w is 0. */
  boundary: number | null;
  correct: number;
  /** Loss at about 30 evenly spaced epochs, for a curve and the step player. */
  history: LogisticSnapshot[];
  /** True when the classes can be split by one threshold (then w keeps growing). */
  separable: boolean;
  answer: string;
}

export const sigmoid = (z: number) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

export function crossEntropy(points: LogisticPoint[], w: number, b: number): number {
  let s = 0;
  for (const p of points) {
    const z = w * p.x + b;
    // log(1 + e^z) − y·z, computed without overflow.
    s += (z > 0 ? z + Math.log1p(Math.exp(-z)) : Math.log1p(Math.exp(z))) - p.y * z;
  }
  return s / points.length;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showLogistic = s4;

export function parseLogistic(pointsText: string, rateText: string, epochsText: string): { values?: LogisticInput; error?: string } {
  const lines = pointsText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { error: 'Type at least two points, one per line, as x and then 0 or 1 (such as 2.5 1).' };
  if (lines.length > LOGISTIC_LIMITS.maxPoints) return { error: `Use at most ${LOGISTIC_LIMITS.maxPoints} points.` };
  const points: LogisticPoint[] = [];
  for (const [i, line] of lines.entries()) {
    const m = /^(-?\d+\.?\d*|-?\.\d+)\s*[\s,]\s*([01])$/.exec(line);
    if (!m) return { error: `Line ${i + 1} ("${line}") should be a number x and a class 0 or 1, such as 2.5 1.` };
    const x = Number(m[1]);
    if (Math.abs(x) > LOGISTIC_LIMITS.maxAbsX) return { error: `Line ${i + 1}: keep x between −${LOGISTIC_LIMITS.maxAbsX} and ${LOGISTIC_LIMITS.maxAbsX}.` };
    points.push({ x, y: m[2] === '1' ? 1 : 0 });
  }
  if (!points.some((p) => p.y === 1) || !points.some((p) => p.y === 0)) return { error: 'Include at least one point of each class, 0 and 1.' };
  const rate = Number(rateText.trim());
  if (!rateText.trim() || !Number.isFinite(rate) || rate <= 0 || rate > 10) return { error: 'The learning rate must be more than 0 and at most 10, such as 0.1.' };
  const epochs = Number(epochsText.trim());
  if (!Number.isInteger(epochs) || epochs < 1 || epochs > LOGISTIC_LIMITS.maxEpochs) return { error: `Train for 1 to ${LOGISTIC_LIMITS.maxEpochs} epochs (a whole number).` };
  return { values: { points, rate, epochs } };
}

export function solveLogistic(input: LogisticInput): LogisticResult {
  const { points, rate, epochs } = input;
  const n = points.length;
  let w = 0;
  let b = 0;
  const every = Math.max(1, Math.round(epochs / 30));
  const history: LogisticSnapshot[] = [{ epoch: 0, w, b, loss: crossEntropy(points, w, b) }];
  for (let e = 1; e <= epochs; e++) {
    let gw = 0;
    let gb = 0;
    for (const p of points) {
      const err = sigmoid(w * p.x + b) - p.y;
      gw += err * p.x;
      gb += err;
    }
    w -= (rate * gw) / n;
    b -= (rate * gb) / n;
    if (e % every === 0 || e === epochs) history.push({ epoch: e, w, b, loss: crossEntropy(points, w, b) });
  }
  const loss = crossEntropy(points, w, b);
  const correct = points.filter((p) => (sigmoid(w * p.x + b) >= 0.5 ? 1 : 0) === p.y).length;
  const boundary = w === 0 ? null : -b / w;
  const ones = points.filter((p) => p.y === 1).map((p) => p.x);
  const zeros = points.filter((p) => p.y === 0).map((p) => p.x);
  const separable = Math.max(...zeros) < Math.min(...ones) || Math.max(...ones) < Math.min(...zeros);
  const answer = `After ${epochs} epochs: w = ${s4(w)}, b = ${s4(b)}, loss ${s4(loss)}. ${correct} of ${n} points classified correctly${boundary === null ? '.' : `; the boundary (p = 0.5) is at x = ${s4(boundary)}.`}`;
  return { input, w, b, loss, boundary, correct, history, separable, answer };
}
