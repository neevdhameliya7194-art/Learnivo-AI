/**
 * Naive Bayes on a small table of categories: the prior of every class, the conditional
 * probability of every attribute value given the class, their product, and the class with the
 * largest product. Optional Laplace (add-one) smoothing. Deterministic, no AI.
 */
import type { DataTable } from './dtree';

export interface NbCondition {
  attribute: string;
  value: string;
}

/** "Outlook = Sunny, Wind = Strong": the example to classify. Attributes left out are ignored. */
export function parseNbQuery(text: string, t: DataTable): { query?: NbCondition[]; error?: string } {
  const parts = text.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { error: `Type the example to classify, like ${t.attributes[0]} = ${t.rows[0]![0]}.` };
  const query: NbCondition[] = [];
  for (const p of parts) {
    const m = /^(.+?)\s*[=:]\s*(.+)$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 24)}" is not in the form attribute = value.` };
    const index = t.attributes.findIndex((a) => a.toLowerCase() === m[1]!.trim().toLowerCase());
    if (index < 0) {
      if (m[1]!.trim().toLowerCase() === t.target.toLowerCase()) return { error: `${t.target} is the class being predicted, so leave it out of the example.` };
      return { error: `There is no attribute "${m[1]!.trim().slice(0, 24)}". The attributes are ${t.attributes.join(', ')}.` };
    }
    const attribute = t.attributes[index]!;
    if (query.some((q) => q.attribute === attribute)) return { error: `${attribute} is given twice.` };
    // Use the table's own spelling of the value when it has one.
    const typed = m[2]!.trim();
    const known = t.rows.map((r) => r[index]!).find((v) => v.toLowerCase() === typed.toLowerCase());
    query.push({ attribute, value: known ?? typed });
  }
  return { query };
}

/** Three significant figures; very small values as m × 10^e. */
export function showSmall(v: number): string {
  if (v === 0) return '0';
  if (Math.abs(v) >= 0.001) return String(Number(v.toPrecision(3)));
  const [m, e] = v.toExponential(2).split('e');
  return `${Number(m)} × 10^${Number(e)}`.replace('-', '−');
}

export interface NbFactor extends NbCondition {
  /** Rows of this class with this value. */
  count: number;
  /** The fraction as written in the working, e.g. "2/9" or "(2+1)/(9+3)". */
  fraction: string;
  p: number;
}
export interface NbClass {
  name: string;
  count: number;
  prior: number;
  factors: NbFactor[];
  /** Prior times every conditional probability. */
  score: number;
  /** Score divided by the sum of all scores; 0 when every score is 0. */
  probability: number;
  working: string;
}
export interface NbResult {
  rows: number;
  classes: NbClass[];
  /** The class with the largest score; the first one listed when scores are equal. */
  predicted: string;
  tie: boolean;
  laplace: boolean;
  notes: string[];
}

export function naiveBayes(t: DataTable, query: readonly NbCondition[], laplace: boolean): NbResult {
  const col = t.attributes.length;
  const n = t.rows.length;
  const names = [...new Set(t.rows.map((r) => r[col]!))];
  const notes: string[] = [];
  const classes: NbClass[] = names.map((name) => {
    const mine = t.rows.filter((r) => r[col] === name);
    const factors: NbFactor[] = query.map((q) => {
      const j = t.attributes.indexOf(q.attribute);
      const count = mine.filter((r) => r[j] === q.value).length;
      const distinct = new Set([...t.rows.map((r) => r[j]!), q.value]).size;
      return laplace
        ? { ...q, count, fraction: `(${count}+1)/(${mine.length}+${distinct})`, p: (count + 1) / (mine.length + distinct) }
        : { ...q, count, fraction: `${count}/${mine.length}`, p: count / mine.length };
    });
    const prior = mine.length / n;
    const score = factors.reduce((s, f) => s * f.p, prior);
    const working = `P(${name}) × ${factors.map((f) => `P(${f.value} | ${name})`).join(' × ')} = ${mine.length}/${n} × ${factors.map((f) => f.fraction).join(' × ')} = ${showSmall(score)}`;
    return { name, count: mine.length, prior, factors, score, probability: 0, working };
  });
  const total = classes.reduce((s, c) => s + c.score, 0);
  for (const c of classes) c.probability = total > 0 ? c.score / total : 0;
  const best = Math.max(...classes.map((c) => c.score));
  const winners = classes.filter((c) => Math.abs(c.score - best) <= 1e-15);
  for (const q of query) {
    const j = t.attributes.indexOf(q.attribute);
    if (!t.rows.some((r) => r[j] === q.value)) notes.push(`${q.attribute} = ${q.value} never appears in the table${laplace ? '; smoothing still gives it a small probability.' : ', so every class gets 0 for it.'}`);
  }
  if (!laplace) {
    const zeros = classes.filter((c) => c.score === 0 && c.factors.some((f) => f.count === 0));
    if (total === 0) notes.push('Every class has a zero factor, so the products are all 0 and nothing can be decided. Turn on Laplace smoothing.');
    else if (zeros.length) notes.push(`${zeros.map((c) => c.name).join(' and ')} ${zeros.length === 1 ? 'has' : 'have'} a zero factor, which wipes out the whole product. Laplace smoothing avoids this.`);
  }
  if (winners.length > 1 && total > 0) notes.push(`${winners.map((c) => c.name).join(' and ')} have the same score, so this is a tie; the first one listed is shown.`);
  return { rows: n, classes, predicted: winners[0]!.name, tie: winners.length > 1, laplace, notes };
}
