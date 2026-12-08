/**
 * Choosing the root of a decision tree: entropy of the class column, then for every attribute
 * the entropy after the split, the information gain, the gain ratio and the Gini index.
 * Deterministic, no AI. Works on a small table of categories typed as comma-separated rows.
 */

export const DTREE_LIMITS = { maxRows: 24, maxAttributes: 5, maxValues: 6 } as const;

export interface DataTable {
  /** Attribute names; the last column is the class. */
  attributes: string[];
  target: string;
  rows: string[][];
}

export const PLAY_TENNIS = `Outlook, Temperature, Humidity, Wind, Play
Sunny, Hot, High, Weak, No
Sunny, Hot, High, Strong, No
Overcast, Hot, High, Weak, Yes
Rain, Mild, High, Weak, Yes
Rain, Cool, Normal, Weak, Yes
Rain, Cool, Normal, Strong, No
Overcast, Cool, Normal, Strong, Yes
Sunny, Mild, High, Weak, No
Sunny, Cool, Normal, Weak, Yes
Rain, Mild, Normal, Weak, Yes
Sunny, Mild, Normal, Strong, Yes
Overcast, Mild, High, Strong, Yes
Overcast, Hot, Normal, Weak, Yes
Rain, Mild, High, Strong, No`;

/** First line: column names. Every other line: one example. The last column is the class. */
export function parseTable(text: string): { table?: DataTable; error?: string } {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 3) return { error: 'Type a line of column names and at least 2 rows, with commas between the values.' };
  const cells = lines.map((l) => l.split(/\s*[,\t|]\s*/).map((c) => c.trim()));
  const header = cells[0]!;
  if (header.length < 2) return { error: 'Use at least 2 columns: one attribute and the class. Put commas between the values.' };
  if (header.length - 1 > DTREE_LIMITS.maxAttributes) return { error: `Use at most ${DTREE_LIMITS.maxAttributes} attributes plus the class column.` };
  if (header.some((h) => !h)) return { error: 'Every column needs a name in the first line.' };
  if (new Set(header.map((h) => h.toLowerCase())).size !== header.length) return { error: 'Two columns have the same name.' };
  const rows = cells.slice(1);
  if (rows.length > DTREE_LIMITS.maxRows) return { error: `Use at most ${DTREE_LIMITS.maxRows} rows.` };
  for (let i = 0; i < rows.length; i++) {
    if (rows[i]!.length !== header.length) return { error: `Row ${i + 1} has ${rows[i]!.length} value${rows[i]!.length === 1 ? '' : 's'}; it needs ${header.length}, one for each column.` };
    if (rows[i]!.some((c) => !c)) return { error: `Row ${i + 1} has an empty value.` };
  }
  // The same word in different capitals is one category.
  const canon = new Map<string, string>();
  const tidy = rows.map((r) => r.map((c) => canon.get(c.toLowerCase()) ?? (canon.set(c.toLowerCase(), c), c)));
  for (let j = 0; j < header.length; j++) {
    const distinct = new Set(tidy.map((r) => r[j]!)).size;
    if (distinct > DTREE_LIMITS.maxValues) return { error: `"${header[j]}" has ${distinct} different values. Use at most ${DTREE_LIMITS.maxValues}; group numbers into ranges first.` };
  }
  if (new Set(tidy.map((r) => r[header.length - 1]!)).size < 2) return { error: `Every row has the same class, so there is nothing to split (entropy is 0).` };
  return { table: { attributes: header.slice(0, -1), target: header[header.length - 1]!, rows: tidy } };
}

const r3 = (v: number) => {
  const x = Number(v.toFixed(3));
  return Object.is(x, -0) ? 0 : x;
};
export const show3 = (v: number) => String(r3(v));

/** Entropy in bits of a list of class counts. */
export function entropy(counts: readonly number[]): number {
  const total = counts.reduce((s, c) => s + c, 0);
  if (!total) return 0;
  return counts.reduce((s, c) => (c ? s - (c / total) * Math.log2(c / total) : s), 0);
}
export function gini(counts: readonly number[]): number {
  const total = counts.reduce((s, c) => s + c, 0);
  if (!total) return 0;
  return 1 - counts.reduce((s, c) => s + (c / total) ** 2, 0);
}

const entropyText = (counts: readonly number[], total: number) =>
  counts
    .filter((c) => c > 0)
    .map((c, i) => (c === total ? '0' : `${i ? '− ' : '−'}(${c}/${total})log₂(${c}/${total})`))
    .join(' ');

export interface ValueSplit {
  value: string;
  /** Class counts in the same order as `classes`. */
  counts: number[];
  total: number;
  entropy: number;
  gini: number;
}
export interface AttributeScore {
  attribute: string;
  values: ValueSplit[];
  /** Weighted entropy after splitting on this attribute. */
  after: number;
  gain: number;
  splitInfo: number;
  /** Gain ÷ split information; 0 when the attribute has one value. */
  gainRatio: number;
  /** Weighted Gini index after the split. */
  giniAfter: number;
  steps: string[];
}
export interface TreeChoice {
  classes: string[];
  counts: number[];
  rows: number;
  entropy: number;
  gini: number;
  scores: AttributeScore[];
  /** Attribute with the largest information gain (ID3). */
  bestGain: string;
  /** Attribute with the largest gain ratio (C4.5). */
  bestRatio: string;
  /** Attribute with the smallest weighted Gini index (CART). */
  bestGini: string;
  steps: string[];
}

export function chooseRoot(t: DataTable): TreeChoice {
  const col = t.attributes.length;
  const classes = [...new Set(t.rows.map((r) => r[col]!))];
  const n = t.rows.length;
  const countOf = (rows: string[][]) => classes.map((c) => rows.filter((r) => r[col] === c).length);
  const counts = countOf(t.rows);
  const h = entropy(counts);
  const steps = [`${n} rows: ${classes.map((c, i) => `${counts[i]} ${c}`).join(', ')}.`, `Entropy(S) = ${entropyText(counts, n)} = ${show3(h)} ${r3(h) === 1 ? 'bit' : 'bits'}.`];
  const scores: AttributeScore[] = t.attributes.map((attribute, j) => {
    const names = [...new Set(t.rows.map((r) => r[j]!))];
    const values: ValueSplit[] = names.map((value) => {
      const subset = t.rows.filter((r) => r[j] === value);
      const c = countOf(subset);
      return { value, counts: c, total: subset.length, entropy: entropy(c), gini: gini(c) };
    });
    const after = values.reduce((s, v) => s + (v.total / n) * v.entropy, 0);
    const gain = h - after;
    const splitInfo = entropy(values.map((v) => v.total));
    const giniAfter = values.reduce((s, v) => s + (v.total / n) * v.gini, 0);
    return {
      attribute,
      values,
      after,
      gain,
      splitInfo,
      gainRatio: splitInfo > 1e-12 ? gain / splitInfo : 0,
      giniAfter,
      steps: [
        ...values.map((v) => `${attribute} = ${v.value}: ${v.total} row${v.total === 1 ? '' : 's'} (${classes.map((c, i) => `${v.counts[i]} ${c}`).join(', ')}), entropy ${show3(v.entropy)}.`),
        `Entropy after the split = ${values.map((v) => `(${v.total}/${n})(${show3(v.entropy)})`).join(' + ')} = ${show3(after)}.`,
        `Gain(S, ${attribute}) = ${show3(h)} − ${show3(after)} = ${show3(gain)}.`,
      ],
    };
  });
  const top = (score: (s: AttributeScore) => number) => scores.reduce((best, s) => (score(s) > score(best) + 1e-12 ? s : best), scores[0]!).attribute;
  return { classes, counts, rows: n, entropy: h, gini: gini(counts), scores, bestGain: top((s) => s.gain), bestRatio: top((s) => s.gainRatio), bestGini: top((s) => -s.giniAfter), steps };
}
