/**
 * ROC curve and AUC for a scoring classifier, as in machine learning courses.
 * Every distinct score is tried as a threshold (predict positive when score ≥ threshold):
 *   TPR = TP/P (recall), FPR = FP/N; the ROC curve joins (FPR, TPR) from (0, 0) to (1, 1).
 *   AUC = area under the curve by trapezoids = the chance that a random positive scores above a
 *   random negative (ties count half; the Mann–Whitney statistic divided by P·N).
 *   Youden's J = TPR − FPR picks the threshold farthest above the diagonal.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const ROC_LIMITS = { maxExamples: 40 } as const;

export interface RocInput {
  examples: { score: number; label: 0 | 1 }[];
  threshold: number;
}

export interface RocPoint {
  /** Predict positive when score ≥ threshold; Infinity is the "predict nothing positive" corner. */
  threshold: number;
  tp: number;
  fp: number;
  tpr: number;
  fpr: number;
}

export interface RocResult {
  input: RocInput;
  P: number;
  N: number;
  points: RocPoint[];
  auc: number;
  /** Pairs (positive, negative) ranked right, tied, and in all. */
  pairs: { right: number; ties: number; total: number };
  best: RocPoint;
  at: { tp: number; fp: number; fn: number; tn: number; tpr: number; fpr: number; precision: number | null; accuracy: number };
  steps: string[];
  answer: string;
}

export const ROC_EXAMPLES = [
  { label: 'Ten examples', data: '0.9 1, 0.8 1, 0.7 0, 0.6 1, 0.55 1, 0.54 0, 0.53 0, 0.52 1, 0.51 0, 0.505 0', threshold: '0.54' },
  { label: 'Perfect separation', data: '0.95 1, 0.85 1, 0.75 1, 0.4 0, 0.3 0, 0.2 0', threshold: '0.5' },
  { label: 'Tied scores', data: '0.8 1, 0.8 0, 0.6 1, 0.6 1, 0.6 0, 0.3 0, 0.3 1, 0.1 0', threshold: '0.6' },
  { label: 'Worse than chance', data: '0.2 1, 0.3 1, 0.4 0, 0.6 1, 0.7 0, 0.9 0', threshold: '0.5' },
] as const;

const S = (v: number) => sig4(v);

export function parseRoc(data: string, threshold: string): { values?: RocInput; error?: string } {
  const items = data
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!items.length) return { error: 'Type each example as a score and its true label (1 or 0), such as 0.9 1, 0.4 0.' };
  if (items.length > ROC_LIMITS.maxExamples) return { error: `Use at most ${ROC_LIMITS.maxExamples} examples.` };
  const examples: RocInput['examples'] = [];
  for (const it of items) {
    const parts = it.replace(/[−–]/g, '-').split(/[\s:]+/);
    if (parts.length !== 2 || !/^-?(\d+\.?\d*|\.\d+)$/.test(parts[0]!)) return { error: `"${it}" is not a score and label pair. Write the score, a space, then 1 or 0.` };
    if (parts[1] !== '0' && parts[1] !== '1') return { error: `The label in "${it}" must be 1 (positive) or 0 (negative).` };
    examples.push({ score: Number(parts[0]), label: parts[1] === '1' ? 1 : 0 });
  }
  if (!examples.some((e) => e.label === 1) || !examples.some((e) => e.label === 0)) return { error: 'Give at least one positive (1) and one negative (0) example.' };
  const t = threshold.trim().replace(/[−–]/g, '-');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return { error: 'The threshold must be a number.' };
  return { values: { examples, threshold: Number(t) } };
}

function countAt(examples: RocInput['examples'], th: number) {
  let tp = 0;
  let fp = 0;
  for (const e of examples) if (e.score >= th) e.label ? tp++ : fp++;
  return { tp, fp };
}

export function solveRoc(input: RocInput): RocResult {
  const { examples, threshold } = input;
  const P = examples.filter((e) => e.label === 1).length;
  const N = examples.length - P;
  const scores = [...new Set(examples.map((e) => e.score))].sort((a, b) => b - a);
  const points: RocPoint[] = [{ threshold: Infinity, tp: 0, fp: 0, tpr: 0, fpr: 0 }];
  for (const s of scores) {
    const { tp, fp } = countAt(examples, s);
    points.push({ threshold: s, tp, fp, tpr: tp / P, fpr: fp / N });
  }
  let auc = 0;
  for (let i = 1; i < points.length; i++) auc += ((points[i]!.fpr - points[i - 1]!.fpr) * (points[i]!.tpr + points[i - 1]!.tpr)) / 2;
  let right = 0;
  let ties = 0;
  for (const p of examples) if (p.label === 1) for (const n of examples) if (n.label === 0) p.score > n.score ? right++ : p.score === n.score ? ties++ : 0;
  const pairs = { right, ties, total: P * N };
  let best = points[1]!;
  for (const p of points.slice(1)) if (p.tpr - p.fpr > best.tpr - best.fpr + 1e-12) best = p;
  const c = countAt(examples, threshold);
  const at = {
    tp: c.tp,
    fp: c.fp,
    fn: P - c.tp,
    tn: N - c.fp,
    tpr: c.tp / P,
    fpr: c.fp / N,
    precision: c.tp + c.fp ? c.tp / (c.tp + c.fp) : null,
    accuracy: (c.tp + N - c.fp) / examples.length,
  };
  const verdict = auc >= 0.9 ? 'excellent' : auc >= 0.8 ? 'good' : auc >= 0.7 ? 'fair' : auc > 0.5 ? 'weak' : auc === 0.5 ? 'no better than chance' : 'worse than chance: the scores are mostly upside down';
  const steps = [
    `There are P = ${P} positives and N = ${N} negatives. Sort the ${scores.length} distinct scores from high to low and use each as a threshold: predict positive when score ≥ threshold.`,
    `Each threshold gives a point (FPR, TPR) = (FP/${N}, TP/${P}). Lowering the threshold moves up for a positive, right for a negative, and diagonally for a tie of both.`,
    `AUC by trapezoids under the ${points.length} points = ${S(auc)}.`,
    `Check by pairs: of the ${pairs.total} (positive, negative) pairs, ${right} ${right === 1 ? 'has' : 'have'} the positive scored higher${ties ? ` and ${ties} ${ties === 1 ? 'is' : 'are'} tied (half each)` : ''}: ${ties ? `(${right} + ${ties}/2)` : right}/${pairs.total} = ${S((right + ties / 2) / pairs.total)}.`,
    `Youden's J = TPR − FPR is largest, ${S(best.tpr - best.fpr)}, at threshold ${S(best.threshold)} (TPR ${S(best.tpr)}, FPR ${S(best.fpr)}).`,
    `At your threshold ${S(threshold)}: TP ${at.tp}, FP ${at.fp}, FN ${at.fn}, TN ${at.tn}, so TPR = ${S(at.tpr)}, FPR = ${S(at.fpr)}${at.precision === null ? ', nothing is predicted positive' : `, precision = ${S(at.precision)}`} and accuracy = ${S(at.accuracy)}.`,
  ];
  const answer = `AUC = ${S(auc)} (${verdict}). At threshold ${S(threshold)}, TPR = ${S(at.tpr)} and FPR = ${S(at.fpr)}.`;
  return { input, P, N, points, auc, pairs, best, at, steps, answer };
}
