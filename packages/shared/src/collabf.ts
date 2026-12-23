/**
 * User-based collaborative filtering on a small ratings table (rows = users, columns = items, '-' = not rated).
 * To predict the rating of user u for item i:
 *   1. Similarity of u with every other user v who rated i, over the items both have rated (at least 2):
 *        cosine:  Σ r_u·r_v / (√Σ r_u² · √Σ r_v²)
 *        Pearson: Σ (r_u − m_u)(r_v − m_v) / (√Σ (r_u − m_u)² · √Σ (r_v − m_v)²), m = mean over the co-rated items
 *   2. Keep the k most similar users with similarity above 0 (ties: lower user number first).
 *   3. cosine:  prediction = Σ s·r_v,i / Σ s
 *      Pearson: prediction = μ_u + Σ s·(r_v,i − μ_v) / Σ s, μ = the user's mean over all of their ratings
 * Deterministic, no AI.
 */

export const COLLAB_LIMITS = { minUsers: 2, maxUsers: 8, minItems: 2, maxItems: 8, maxRating: 10 } as const;

export type CollabMethod = 'cosine' | 'pearson';

export interface CollabInput {
  /** null = not rated. */
  ratings: (number | null)[][];
  method: CollabMethod;
  /** 0-based. */
  user: number;
  item: number;
  k: number;
}

export interface CollabNeighbour {
  /** 0-based user index. */
  user: number;
  /** Items both rated (0-based). */
  common: number[];
  /** null when it cannot be computed (fewer than 2 common items or no spread). */
  sim: number | null;
  rating: number;
  /** User's mean over all their ratings. */
  mean: number;
  used: boolean;
  why: string;
}

export interface CollabResult {
  input: CollabInput;
  means: number[];
  /** Every other user who rated the item. */
  neighbours: CollabNeighbour[];
  prediction: number | null;
  numerator: number;
  denominator: number;
  answer: string;
}

export function collabShow(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseCollab(table: string, method: string, userText: string, itemText: string, kText: string): { values?: CollabInput; error?: string } {
  if (method !== 'cosine' && method !== 'pearson') return { error: 'Choose cosine or Pearson similarity.' };
  const lines = table
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const { minUsers, maxUsers, minItems, maxItems, maxRating } = COLLAB_LIMITS;
  if (lines.length < minUsers || lines.length > maxUsers) return { error: `Type ${minUsers} to ${maxUsers} users, one row each (or separated by ;).` };
  const ratings: (number | null)[][] = [];
  for (let u = 0; u < lines.length; u++) {
    const cells = lines[u]!.split(/[\s,]+/).filter(Boolean);
    if (cells.length < minItems || cells.length > maxItems) return { error: `Row ${u + 1} needs ${minItems} to ${maxItems} items.` };
    if (u > 0 && cells.length !== ratings[0]!.length) return { error: `Row ${u + 1} has ${cells.length} items but row 1 has ${ratings[0]!.length}. Use - for a missing rating.` };
    const row: (number | null)[] = [];
    for (const c of cells) {
      if (c === '-' || c === '?') {
        row.push(null);
        continue;
      }
      const v = Number(c);
      if (!Number.isFinite(v) || v < 0 || v > maxRating) return { error: `"${c}" in row ${u + 1} is not a rating from 0 to ${maxRating} or - for missing.` };
      row.push(v);
    }
    ratings.push(row);
  }
  const n = ratings.length;
  const m = ratings[0]!.length;
  const user = Number(userText.trim());
  if (!Number.isInteger(user) || user < 1 || user > n) return { error: `The user is a whole number from 1 to ${n}.` };
  const item = Number(itemText.trim());
  if (!Number.isInteger(item) || item < 1 || item > m) return { error: `The item is a whole number from 1 to ${m}.` };
  const known = ratings[user - 1]![item - 1];
  if (known !== null && known !== undefined) return { error: `User ${user} has already rated item ${item} (${collabShow(known)}). Pick a cell with -.` };
  if (ratings[user - 1]!.every((x) => x === null)) return { error: `User ${user} has no ratings yet, so there is nothing to compare.` };
  const k = Number(kText.trim());
  if (!Number.isInteger(k) || k < 1 || k > n - 1) return { error: `k is a whole number from 1 to ${n - 1}.` };
  return { values: { ratings, method, user: user - 1, item: item - 1, k } };
}

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

export function collabSimilarity(a: (number | null)[], b: (number | null)[], method: CollabMethod): { common: number[]; sim: number | null } {
  const common: number[] = [];
  a.forEach((x, j) => {
    if (x !== null && b[j] !== null && b[j] !== undefined) common.push(j);
  });
  if (common.length < 2) return { common, sim: null };
  const xa = common.map((j) => a[j]!);
  const xb = common.map((j) => b[j]!);
  const ma = method === 'pearson' ? mean(xa) : 0;
  const mb = method === 'pearson' ? mean(xb) : 0;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let t = 0; t < common.length; t++) {
    num += (xa[t]! - ma) * (xb[t]! - mb);
    da += (xa[t]! - ma) ** 2;
    db += (xb[t]! - mb) ** 2;
  }
  if (da < 1e-12 || db < 1e-12) return { common, sim: null };
  return { common, sim: num / Math.sqrt(da * db) };
}

export function solveCollab(input: CollabInput): CollabResult {
  const { ratings, method, user, item, k } = input;
  const means = ratings.map((row) => {
    const xs = row.filter((x): x is number => x !== null);
    return xs.length ? mean(xs) : 0;
  });
  const neighbours: CollabNeighbour[] = [];
  ratings.forEach((row, v) => {
    if (v === user || row[item] === null) return;
    const { common, sim } = collabSimilarity(ratings[user]!, row, method);
    neighbours.push({ user: v, common, sim, rating: row[item]!, mean: means[v]!, used: false, why: '' });
  });
  const ranked = neighbours.filter((x) => x.sim !== null && x.sim > 1e-12).sort((a, b) => b.sim! - a.sim! || a.user - b.user);
  const chosen = new Set(ranked.slice(0, k).map((x) => x.user));
  for (const x of neighbours) {
    x.used = chosen.has(x.user);
    if (x.sim === null) x.why = x.common.length < 2 ? `only ${x.common.length} item${x.common.length === 1 ? '' : 's'} in common` : 'no spread in the common ratings';
    else if (x.sim <= 1e-12) x.why = 'not similar (≤ 0)';
    else x.why = x.used ? 'used' : `not in the top ${k}`;
  }
  let numerator = 0;
  let denominator = 0;
  for (const x of neighbours.filter((n) => n.used)) {
    numerator += x.sim! * (method === 'pearson' ? x.rating - x.mean : x.rating);
    denominator += x.sim!;
  }
  const who = `user ${user + 1}, item ${item + 1}`;
  let prediction: number | null = null;
  let answer: string;
  if (denominator <= 0) {
    answer = `No prediction for ${who}: no user who rated item ${item + 1} has a positive ${method === 'pearson' ? 'Pearson' : 'cosine'} similarity on 2 or more shared items.`;
  } else {
    prediction = method === 'pearson' ? means[user]! + numerator / denominator : numerator / denominator;
    const used = neighbours
      .filter((n) => n.used)
      .sort((a, b) => b.sim! - a.sim! || a.user - b.user)
      .map((n) => `U${n.user + 1} (${collabShow(n.sim!)})`)
      .join(', ');
    answer = `Predicted rating for ${who}: ${collabShow(prediction)}, from ${used} by ${method === 'pearson' ? 'Pearson' : 'cosine'} similarity.`;
  }
  return { input, means, neighbours, prediction, numerator, denominator, answer };
}
