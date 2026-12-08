/**
 * k-nearest neighbours by hand: the distance from the new point to every training point,
 * the k nearest, and the majority class among them. Deterministic, no AI.
 */
import { distance, showCoord, type Metric } from './kmeans';

export const KNN_LIMITS = { maxRows: 16, maxFeatures: 4, maxValue: 100000 } as const;

export interface KnnRow {
  x: number[];
  label: string;
}

const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)$/;

/** One training example per line: the feature values, then the class. "7, 7, Bad". */
export function parseTraining(text: string): { rows?: KnnRow[]; error?: string } {
  const lines = text.replace(/[−–]/g, '-').split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return { error: 'Type at least 2 training examples, one per line, like 7, 7, Bad.' };
  if (lines.length > KNN_LIMITS.maxRows) return { error: `Use at most ${KNN_LIMITS.maxRows} training examples.` };
  const rows: KnnRow[] = [];
  const canon = new Map<string, string>();
  for (let i = 0; i < lines.length; i++) {
    const cells = lines[i]!.replace(/[()]/g, ' ').split(/[\s,|]+/).filter(Boolean);
    if (cells.length < 2) return { error: `Line ${i + 1} needs at least one number and a class, like 7, 7, Bad.` };
    const label = cells[cells.length - 1]!;
    const nums = cells.slice(0, -1);
    if (NUMBER.test(label)) return { error: `Line ${i + 1} ends with a number. End each line with the class, like Good or Bad.` };
    const bad = nums.find((c) => !NUMBER.test(c));
    if (bad !== undefined) return { error: `Line ${i + 1}: "${bad.slice(0, 16)}" is not a number. Only the last item on a line is the class.` };
    if (nums.length > KNN_LIMITS.maxFeatures) return { error: `Use at most ${KNN_LIMITS.maxFeatures} features.` };
    if (rows.length && nums.length !== rows[0]!.x.length) return { error: `Line ${i + 1} has ${nums.length} number${nums.length === 1 ? '' : 's'}; line 1 has ${rows[0]!.x.length}.` };
    const x = nums.map(Number);
    if (x.some((v) => Math.abs(v) > KNN_LIMITS.maxValue)) return { error: `Keep the values between −${KNN_LIMITS.maxValue} and ${KNN_LIMITS.maxValue}.` };
    // The same class in different capitals is one class.
    const key = label.toLowerCase();
    if (!canon.has(key)) canon.set(key, label);
    rows.push({ x, label: canon.get(key)! });
  }
  if (canon.size < 2) return { error: 'Every example has the same class, so there is nothing to decide.' };
  return { rows };
}

/** "3, 7": the new point, with as many numbers as the training examples have. */
export function parseKnnPoint(text: string, features: number): { point?: number[]; error?: string } {
  const cells = text.replace(/[−–]/g, '-').replace(/[()]/g, ' ').split(/[\s,;]+/).filter(Boolean);
  if (!cells.length) return { error: 'Type the new point to classify.' };
  const bad = cells.find((c) => !NUMBER.test(c));
  if (bad !== undefined) return { error: `"${bad.slice(0, 16)}" is not a number.` };
  if (cells.length !== features) return { error: `The new point needs ${features} number${features === 1 ? '' : 's'}, like the training examples.` };
  const point = cells.map(Number);
  if (point.some((v) => Math.abs(v) > KNN_LIMITS.maxValue)) return { error: `Keep the values between −${KNN_LIMITS.maxValue} and ${KNN_LIMITS.maxValue}.` };
  return { point };
}

export function parseK(text: string, rows: number): { k?: number; error?: string } {
  if (!/^\s*\d+\s*$/.test(text)) return { error: 'k must be a whole number, like 3.' };
  const k = Number(text);
  if (k < 1) return { error: 'k must be at least 1.' };
  if (k > rows) return { error: `k cannot be more than the ${rows} training examples.` };
  return { k };
}

export interface KnnNeighbour extends KnnRow {
  /** Position in the training list, from 1. */
  index: number;
  d: number;
  /** How the distance is worked out, e.g. "√((7 − 3)² + (7 − 7)²)". */
  sum: string;
  /** 1 for the nearest. */
  rank: number;
  chosen: boolean;
}
export interface KnnResult {
  k: number;
  /** Every training example, in the order typed. */
  neighbours: KnnNeighbour[];
  /** The k nearest, nearest first. */
  nearest: KnnNeighbour[];
  votes: { label: string; count: number }[];
  predicted: string;
  notes: string[];
}

/**
 * Plain (unweighted) kNN. Equal distances keep the order typed. A tied vote goes to the tied
 * class whose nearest member is closest.
 */
export function knn(rows: readonly KnnRow[], point: readonly number[], k: number, metric: Metric): KnnResult {
  const sign = (v: number) => (v < 0 ? `(${showCoord(v)})` : showCoord(v));
  const base = rows.map((r, i) => {
    const terms = r.x.map((v, j) => (metric === 'manhattan' ? `|${showCoord(v)} − ${sign(point[j]!)}|` : `(${showCoord(v)} − ${sign(point[j]!)})²`));
    return { ...r, x: [...r.x], index: i + 1, d: distance(r.x, point, metric), sum: metric === 'manhattan' ? terms.join(' + ') : `√(${terms.join(' + ')})` };
  });
  const order = [...base].sort((a, b) => a.d - b.d || a.index - b.index);
  const rankOf = new Map(order.map((r, i) => [r.index, i + 1]));
  const neighbours: KnnNeighbour[] = base.map((r) => ({ ...r, rank: rankOf.get(r.index)!, chosen: rankOf.get(r.index)! <= k }));
  const nearest = neighbours.filter((r) => r.chosen).sort((a, b) => a.rank - b.rank);
  const notes: string[] = [];
  if (k < order.length && Math.abs(order[k - 1]!.d - order[k]!.d) < 1e-9) notes.push(`Examples ${order[k - 1]!.index} and ${order[k]!.index} are equally far (${showCoord(order[k]!.d)}), and only one fits in the ${k} nearest. The one typed first is used; your book may choose differently.`);
  const labels = [...new Set(rows.map((r) => r.label))];
  const votes = labels.map((label) => ({ label, count: nearest.filter((r) => r.label === label).length })).sort((a, b) => b.count - a.count);
  const top = votes.filter((v) => v.count === votes[0]!.count);
  let predicted = top[0]!.label;
  if (top.length > 1) {
    predicted = nearest.find((r) => top.some((v) => v.label === r.label))!.label;
    notes.push(`${top.map((v) => v.label).join(' and ')} each have ${top[0]!.count} vote${top[0]!.count === 1 ? '' : 's'}. The tie goes to ${predicted}, the class of the nearest of them; choosing an odd k avoids ties with two classes.`);
  }
  if (k === 1) notes.push('With k = 1 the answer is simply the class of the single nearest example, so one odd example can decide it.');
  if (k === rows.length) notes.push('With k equal to the number of examples every example votes, so the answer is just the most common class.');
  return { k, neighbours, nearest, votes, predicted, notes };
}

