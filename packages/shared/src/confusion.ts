/**
 * Classification metrics from a 2 × 2 confusion matrix: accuracy, precision, recall, specificity,
 * F1 and the rest, each with its fraction. The matrix can be typed as four counts or built from
 * a list of actual and predicted labels. Deterministic, no AI.
 */

export const CONFUSION_LIMITS = { maxCount: 1_000_000, maxLabels: 60 } as const;

export interface Confusion {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export function parseConfusion(tp: string, fp: string, fn: string, tn: string): { c?: Confusion; error?: string } {
  const names = ['TP', 'FP', 'FN', 'TN'];
  const values: number[] = [];
  for (const [i, text] of [tp, fp, fn, tn].entries()) {
    const t = text.trim().replace(/,/g, '');
    if (!t) return { error: `Type a count for ${names[i]}.` };
    if (!/^\d+$/.test(t)) return { error: `${names[i]} must be a whole number, 0 or more.` };
    const v = Number(t);
    if (v > CONFUSION_LIMITS.maxCount) return { error: `Keep ${names[i]} at ${CONFUSION_LIMITS.maxCount.toLocaleString('en-US')} or less.` };
    values.push(v);
  }
  if (values.every((v) => v === 0)) return { error: 'All four counts are 0, so there is nothing to measure.' };
  return { c: { tp: values[0]!, fp: values[1]!, fn: values[2]!, tn: values[3]! } };
}

/**
 * Two lists of labels of the same length. `positive` names the positive class; when it is empty
 * the usual names (1, yes, true, positive, spam...) are looked for, then the first actual label.
 */
export function confusionFromLabels(actualText: string, predictedText: string, positive = ''): { c?: Confusion; positive?: string; negative?: string; error?: string } {
  const read = (s: string) => s.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const actual = read(actualText);
  const predicted = read(predictedText);
  if (!actual.length) return { error: 'Type the actual labels, like 1 0 1 1 0.' };
  if (!predicted.length) return { error: 'Type the predicted labels, like 1 0 0 1 0.' };
  if (actual.length !== predicted.length) return { error: `There are ${actual.length} actual labels but ${predicted.length} predicted ones. The two lists must be the same length.` };
  if (actual.length > CONFUSION_LIMITS.maxLabels) return { error: `Use at most ${CONFUSION_LIMITS.maxLabels} labels.` };
  const key = (s: string) => s.toLowerCase();
  const labels = [...new Set([...actual, ...predicted].map(key))];
  if (labels.length > 2) return { error: `These lists have ${labels.length} different labels (${labels.slice(0, 4).join(', ')}${labels.length > 4 ? '...' : ''}). This lab handles two classes.` };
  const spelling = (k: string) => [...actual, ...predicted].find((x) => key(x) === k)!;
  let pos = key(positive.trim());
  if (pos && !labels.includes(pos)) return { error: `The positive class "${positive.trim().slice(0, 16)}" is not one of the labels (${labels.map(spelling).join(', ')}).` };
  if (!pos) pos = labels.find((l) => ['1', 'yes', 'y', 'true', 't', 'positive', 'pos', '+', 'spam'].includes(l)) ?? key(actual[0]!);
  const neg = labels.find((l) => l !== pos);
  const c: Confusion = { tp: 0, fp: 0, fn: 0, tn: 0 };
  actual.forEach((a, i) => {
    const [isPos, saysPos] = [key(a) === pos, key(predicted[i]!) === pos];
    if (isPos && saysPos) c.tp++;
    else if (!isPos && saysPos) c.fp++;
    else if (isPos && !saysPos) c.fn++;
    else c.tn++;
  });
  return { c, positive: spelling(pos), negative: neg === undefined ? 'other' : spelling(neg) };
}

export interface ClassMetric {
  id: 'accuracy' | 'error' | 'precision' | 'recall' | 'specificity' | 'fpr' | 'f1';
  name: string;
  formula: string;
  /** The numbers put in, e.g. "40 ÷ (40 + 10)". */
  working: string;
  /** null when the denominator is 0. */
  value: number | null;
  text: string;
}
export interface ConfusionResult {
  c: Confusion;
  total: number;
  actualPositive: number;
  actualNegative: number;
  metrics: ClassMetric[];
  notes: string[];
}

const r4 = (v: number) => String(Number(v.toFixed(4)));
const pct = (v: number) => `${Number((v * 100).toFixed(2))}%`;

export function classMetrics(c: Confusion): ConfusionResult {
  const { tp, fp, fn, tn } = c;
  const total = tp + fp + fn + tn;
  const make = (id: ClassMetric['id'], name: string, formula: string, top: number, bottomText: string, bottom: number): ClassMetric => {
    const value = bottom === 0 ? null : top / bottom;
    return { id, name, formula, working: `${top} ÷ ${bottomText}`, value, text: value === null ? 'not defined (division by 0)' : `${r4(value)} (${pct(value)})` };
  };
  const precision = tp + fp === 0 ? null : tp / (tp + fp);
  const recall = tp + fn === 0 ? null : tp / (tp + fn);
  const f1Value = 2 * tp + fp + fn === 0 ? null : (2 * tp) / (2 * tp + fp + fn);
  const metrics: ClassMetric[] = [
    make('accuracy', 'Accuracy', '(TP + TN) ÷ total', tp + tn, `${total}`, total),
    make('error', 'Error rate', '(FP + FN) ÷ total', fp + fn, `${total}`, total),
    make('precision', 'Precision', 'TP ÷ (TP + FP)', tp, `(${tp} + ${fp})`, tp + fp),
    make('recall', 'Recall (sensitivity)', 'TP ÷ (TP + FN)', tp, `(${tp} + ${fn})`, tp + fn),
    make('specificity', 'Specificity', 'TN ÷ (TN + FP)', tn, `(${tn} + ${fp})`, tn + fp),
    make('fpr', 'False positive rate', 'FP ÷ (FP + TN)', fp, `(${fp} + ${tn})`, fp + tn),
    {
      id: 'f1',
      name: 'F1 score',
      formula: '2 × precision × recall ÷ (precision + recall)',
      working: `2 × ${tp} ÷ (2 × ${tp} + ${fp} + ${fn})`,
      value: f1Value,
      text: f1Value === null ? 'not defined (division by 0)' : `${r4(f1Value)} (${pct(f1Value)})`,
    },
  ];
  const notes: string[] = [];
  if (tp + fp === 0) notes.push('Nothing was predicted positive, so precision has no value.');
  if (tp + fn === 0) notes.push('There are no actual positives, so recall has no value.');
  if (tn + fp === 0) notes.push('There are no actual negatives, so specificity and the false positive rate have no value.');
  const accuracy = (tp + tn) / total;
  const share = (tp + fn) / total;
  if (recall !== null && accuracy >= 0.8 && recall < 0.5 && share <= 0.25) notes.push(`Accuracy looks high (${pct(accuracy)}) only because ${pct(1 - share)} of the examples are negative. Recall shows the model misses most positives.`);
  if (precision !== null && recall !== null && Math.abs(precision - recall) >= 0.3) notes.push(precision > recall ? 'Precision is much higher than recall: when it says positive it is usually right, but it misses many positives.' : 'Recall is much higher than precision: it finds most positives, but many of its positive calls are wrong.');
  return { c, total, actualPositive: tp + fn, actualNegative: tn + fp, metrics, notes };
}
