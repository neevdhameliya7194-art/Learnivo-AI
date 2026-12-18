/**
 * AdaBoost with decision stumps on points along one axis, each labelled + or −. Every round:
 *   1. the stump "x > θ → s, else −s" with the least weighted error ε is chosen (θ halfway between
 *      neighbouring values, or just outside them; ties go to the smaller θ, then s = +);
 *   2. α = ½ ln((1 − ε)/ε);
 *   3. w_i ← w_i·exp(−α·y_i·h(x_i)), then the weights are rescaled to add up to 1, so the points
 *      this stump got wrong now hold exactly half the weight.
 * The boosted classifier is sign(Σ α_t h_t(x)) (a score of exactly 0 counts as +). A stump with
 * ε = 0 ends boosting (it is already perfect); ε = ½ also ends it (no stump helps). Deterministic,
 * no AI.
 */

export const ADABOOST_LIMITS = { maxPoints: 16, maxRounds: 10 } as const;

export interface AdaPoint {
  x: number;
  /** +1 or −1. */
  y: 1 | -1;
}

export interface AdaInput {
  points: AdaPoint[];
  rounds: number;
}

export interface AdaRound {
  round: number;
  /** Weights before this round (they add up to 1). */
  weights: number[];
  theta: number;
  /** Prediction for x > θ (the other side gets the opposite). */
  sign: 1 | -1;
  error: number;
  alpha: number;
  /** Indices the stump gets wrong. */
  wrong: number[];
  /** Weights after the update and rescaling. */
  after: number[];
  /** Boosted score Σ α h(x) at each point after this round. */
  score: number[];
  /** Training points the boosted classifier gets wrong after this round. */
  ensembleWrong: number;
}

export interface AdaResult {
  input: AdaInput;
  rounds: AdaRound[];
  /** Why boosting stopped before the requested rounds, or ''. */
  stopped: string;
  /** ∏ 2√(ε(1 − ε)), the bound on the training error. */
  bound: number;
  answer: string;
}

/** 4 significant figures, "−" for negatives. */
export const adaSig = (v: number) => {
  if (Math.abs(v) < 1e-12) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

export function parseAdaboost(pointsText: string, roundsText: string): { values?: AdaInput; error?: string } {
  const tokens = pointsText
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length < 2) return { error: 'Type at least two points such as 1+ 2+ 3− 4+, a value then + or −.' };
  if (tokens.length > ADABOOST_LIMITS.maxPoints) return { error: `Use at most ${ADABOOST_LIMITS.maxPoints} points.` };
  const points: AdaPoint[] = [];
  for (const t of tokens) {
    const m = /^([−-]?\d+(?:\.\d+)?)([+−-])$/.exec(t);
    if (!m) return { error: `"${t}" is not a point. Write the value then its label, such as 2.5+ or 4−.` };
    const x = Number(m[1]!.replace('−', '-'));
    if (Math.abs(x) > 1000) return { error: 'Keep values between −1000 and 1000.' };
    points.push({ x, y: m[2] === '+' ? 1 : -1 });
  }
  const xs = new Set(points.map((p) => p.x));
  if (xs.size < points.length) return { error: 'Each value can appear only once.' };
  if (points.every((p) => p.y === points[0]!.y)) return { error: 'Give both + and − points, or there is nothing to learn.' };
  const rounds = Number(roundsText.trim());
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > ADABOOST_LIMITS.maxRounds) return { error: `Rounds is a whole number from 1 to ${ADABOOST_LIMITS.maxRounds}.` };
  return { values: { points, rounds } };
}

/** Stump prediction. */
export function adaStump(theta: number, sign: 1 | -1, x: number): 1 | -1 {
  return x > theta ? sign : ((-sign) as 1 | -1);
}

/** The stump with least weighted error, ties to the smaller θ and then s = +. */
export function bestStump(points: AdaPoint[], w: number[]): { theta: number; sign: 1 | -1; error: number } {
  const xs = [...new Set(points.map((p) => p.x))].sort((a, b) => a - b);
  const thetas = [xs[0]! - 0.5, ...xs.slice(1).map((x, i) => (x + xs[i]!) / 2), xs[xs.length - 1]! + 0.5];
  let best = { theta: thetas[0]!, sign: 1 as 1 | -1, error: Infinity };
  for (const theta of thetas) {
    for (const sign of [1, -1] as const) {
      let e = 0;
      points.forEach((p, i) => {
        if (adaStump(theta, sign, p.x) !== p.y) e += w[i]!;
      });
      if (e < best.error - 1e-12) best = { theta, sign, error: e };
    }
  }
  return best;
}

export function solveAdaboost(input: AdaInput): AdaResult {
  const { points } = input;
  const n = points.length;
  let w = Array<number>(n).fill(1 / n);
  const score = Array<number>(n).fill(0);
  const rounds: AdaRound[] = [];
  let stopped = '';
  let bound = 1;
  for (let t = 1; t <= input.rounds; t++) {
    const s = bestStump(points, w);
    const error = Math.max(0, s.error);
    const wrong = points.flatMap((p, i) => (adaStump(s.theta, s.sign, p.x) !== p.y ? [i] : []));
    if (error < 1e-12) {
      // A perfect stump: it alone classifies every point, so boosting ends with it.
      points.forEach((p, i) => (score[i] = adaStump(s.theta, s.sign, p.x)));
      rounds.push({ round: t, weights: w, theta: s.theta, sign: s.sign, error: 0, alpha: Infinity, wrong, after: w, score: score.slice(), ensembleWrong: 0 });
      bound = 0;
      stopped = `Round ${t}'s stump makes no mistakes (ε = 0, α would be infinite), so boosting stops: that stump is the classifier.`;
      break;
    }
    if (error >= 0.5 - 1e-12) {
      stopped = `In round ${t} the best stump has ε = ½, no better than guessing, so boosting stops.`;
      break;
    }
    const alpha = 0.5 * Math.log((1 - error) / error);
    bound *= 2 * Math.sqrt(error * (1 - error));
    const raw = points.map((p, i) => w[i]! * Math.exp(-alpha * p.y * adaStump(s.theta, s.sign, p.x)));
    const z = raw.reduce((a, b) => a + b, 0);
    const after = raw.map((v) => v / z);
    points.forEach((p, i) => (score[i]! += alpha * adaStump(s.theta, s.sign, p.x)));
    const ensembleWrong = points.filter((p, i) => (score[i]! >= 0 ? 1 : -1) !== p.y).length;
    rounds.push({ round: t, weights: w, theta: s.theta, sign: s.sign, error, alpha, wrong, after, score: score.slice(), ensembleWrong });
    w = after;
  }
  const last = rounds[rounds.length - 1];
  const used = rounds.length;
  const answer = !last
    ? `No stump beats guessing on these points, so AdaBoost cannot start.`
    : `After ${used} round${used === 1 ? '' : 's'} the boosted classifier gets ${n - last.ensembleWrong} of ${n} training points right (training error ${adaSig(last.ensembleWrong / n)}); the bound ∏2√(ε(1 − ε)) is ${adaSig(bound)}.`;
  return { input, rounds, stopped, bound, answer };
}

/** "x > 2.5 → +, else −" for a stump. */
export function adaStumpText(theta: number, sign: 1 | -1): string {
  return `x > ${adaSig(theta)} → ${sign === 1 ? '+' : '−'}, else ${sign === 1 ? '−' : '+'}`;
}
