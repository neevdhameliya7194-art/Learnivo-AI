/**
 * Keeping a materialised view up to date.
 *   CREATE MATERIALIZED VIEW v AS SELECT grp, COUNT(*), SUM(x), MIN(x), MAX(x) FROM t GROUP BY grp
 * Full refresh reads the whole table again. Incremental upkeep uses only the changed row:
 *   insert: count + 1, sum + x, min and max by comparing;
 *   delete: count − 1, sum − x. If x was the smallest or largest, the view cannot know the next
 *   one, so the table is read again. If the count falls to 0 the row of the view goes away.
 * Deterministic, no AI.
 */

export const MATVIEW_LIMITS = { rows: 14, changes: 8, groups: 5 } as const;

export interface MatViewItem {
  group: string;
  amount: number;
}

export interface MatViewChange extends MatViewItem {
  kind: 'insert' | 'delete';
}

export interface MatViewInput {
  rows: MatViewItem[];
  changes: MatViewChange[];
}

export interface MatViewGroup {
  group: string;
  count: number;
  sum: number;
  min: number;
  max: number;
}

export type MatViewCell = 'count' | 'sum' | 'min' | 'max';

export interface MatViewStep {
  change: MatViewChange | null;
  view: MatViewGroup[];
  /** Rows of the table after this change. */
  tableRows: number;
  /** Cells of the changed group: worked out from the change, or read again from the table. */
  touched: MatViewCell[];
  reread: MatViewCell[];
  /** Rows of the table read by incremental upkeep in this step, and by a full refresh. */
  reads: number;
  fullReads: number;
  note: string;
}

export interface MatViewResult {
  input: MatViewInput;
  steps: MatViewStep[];
  reads: number;
  /** Full refresh after every change, and only once at the end. */
  fullEach: number;
  fullOnce: number;
  answer: string;
}

export interface MatViewFields {
  rows: string;
  changes: string;
}

export const MATVIEW_EXAMPLES: { label: string; fields: MatViewFields }[] = [
  { label: 'New sales only', fields: { rows: 'North 40, South 20, North 10, East 30', changes: '+North 25, +South 60, +West 15' } },
  { label: 'Largest deleted', fields: { rows: 'North 40, South 20, North 10, East 30, North 25', changes: '-North 40, +East 5, -South 20' } },
  { label: 'Middle deleted', fields: { rows: 'A 10, A 20, A 30, B 5, B 9', changes: '-A 20, +B 7, -B 7' } },
];

export function parseMatView(f: MatViewFields): { values?: MatViewInput; error?: string } {
  const split = (s: string) => s.split(/[,;\n]+/).map((w) => w.trim()).filter(Boolean);
  const item = (w: string): MatViewItem | null => {
    const m = /^([A-Za-z]{1,6})\s+(\d{1,3})$/.exec(w);
    return m && Number(m[2]) > 0 ? { group: m[1]!, amount: Number(m[2]) } : null;
  };
  const words = split(f.rows);
  if (words.length < 1 || words.length > MATVIEW_LIMITS.rows) return { error: `Type 1 to ${MATVIEW_LIMITS.rows} rows with commas between, such as North 40, South 20.` };
  const rows: MatViewItem[] = [];
  for (const w of words) {
    const r = item(w);
    if (!r) return { error: `"${w}" is not a row. Write a name of up to 6 letters and an amount from 1 to 999.` };
    rows.push(r);
  }
  const acts = split(f.changes);
  if (acts.length < 1 || acts.length > MATVIEW_LIMITS.changes) return { error: `Type 1 to ${MATVIEW_LIMITS.changes} changes, such as +North 25, -South 20.` };
  const changes: MatViewChange[] = [];
  const now = rows.slice();
  for (const w of acts) {
    const r = item(w.slice(1).trim());
    if (!/^[-−+]/.test(w) || !r) return { error: `"${w}" is not a change. Start with + (insert) or - (delete), such as +North 25.` };
    const kind = w.startsWith('+') ? 'insert' : 'delete';
    if (kind === 'insert') now.push(r);
    else {
      const at = now.findIndex((q) => q.group === r.group && q.amount === r.amount);
      if (at < 0) return { error: `There is no row ${r.group} ${r.amount} left to delete.` };
      now.splice(at, 1);
    }
    changes.push({ ...r, kind });
  }
  if (new Set([...rows, ...changes].map((r) => r.group)).size > MATVIEW_LIMITS.groups) return { error: `Use at most ${MATVIEW_LIMITS.groups} different names.` };
  return { values: { rows, changes } };
}

/** The view worked out from the whole table. */
export function matViewFull(rows: readonly MatViewItem[]): MatViewGroup[] {
  const names = [...new Set(rows.map((r) => r.group))].sort();
  return names.map((group) => {
    const v = rows.filter((r) => r.group === group).map((r) => r.amount);
    return { group, count: v.length, sum: v.reduce((a, b) => a + b, 0), min: Math.min(...v), max: Math.max(...v) };
  });
}

export function solveMatView(input: MatViewInput): MatViewResult {
  const rows = input.rows.slice();
  let view = matViewFull(rows);
  const steps: MatViewStep[] = [{ change: null, view, tableRows: rows.length, touched: [], reread: [], reads: 0, fullReads: 0, note: `The view is built once from all ${rows.length} rows of the table.` }];
  for (const change of input.changes) {
    const { group, amount, kind } = change;
    const old = view.find((g) => g.group === group);
    const rest = view.filter((g) => g.group !== group);
    let next: MatViewGroup | null;
    let touched: MatViewCell[] = ['count', 'sum'];
    let reread: MatViewCell[] = [];
    let note: string;
    if (kind === 'insert') {
      rows.push(change);
      next = old ? { group, count: old.count + 1, sum: old.sum + amount, min: Math.min(old.min, amount), max: Math.max(old.max, amount) } : { group, count: 1, sum: amount, min: amount, max: amount };
      if (!old || amount < old.min) touched.push('min');
      if (!old || amount > old.max) touched.push('max');
      note = old ? `Insert ${group} ${amount}: count + 1, sum + ${amount}${touched.length > 2 ? `, and ${amount} is the new ${touched.includes('min') ? 'smallest' : 'largest'}` : '; smallest and largest stay'}. The table is not read.` : `Insert ${group} ${amount}: a new group, so a new row in the view. The table is not read.`;
    } else {
      rows.splice(rows.findIndex((r) => r.group === group && r.amount === amount), 1);
      next = { ...old!, count: old!.count - 1, sum: old!.sum - amount };
      if (next.count === 0) {
        next = null;
        touched = [];
        note = `Delete ${group} ${amount}: the count falls to 0, so the row of ${group} leaves the view. The table is not read.`;
      } else {
        if (amount === old!.min) reread.push('min');
        if (amount === old!.max) reread.push('max');
        if (reread.length) {
          const fresh = matViewFull(rows).find((g) => g.group === group)!;
          next = { ...next, min: fresh.min, max: fresh.max };
          note = `Delete ${group} ${amount}: it was the ${reread.map((q) => (q === 'min' ? 'smallest' : 'largest')).join(' and ')}. The view does not know the next one, so all ${rows.length} rows of the table are read.`;
        } else note = `Delete ${group} ${amount}: count − 1, sum − ${amount}. It was neither smallest nor largest, so the table is not read.`;
      }
    }
    view = (next ? [...rest, next] : rest).sort((a, b) => (a.group < b.group ? -1 : 1));
    steps.push({ change, view, tableRows: rows.length, touched, reread, reads: reread.length ? rows.length : 0, fullReads: rows.length, note });
  }
  const reads = steps.reduce((s, q) => s + q.reads, 0);
  const fullEach = steps.reduce((s, q) => s + q.fullReads, 0);
  const n = input.changes.length;
  const answer = `Incremental upkeep reads ${reads} ${reads === 1 ? 'row' : 'rows'} of the table for ${n} ${n === 1 ? 'change' : 'changes'}. A full refresh after each change reads ${fullEach}.`;
  return { input, steps, reads, fullEach, fullOnce: rows.length, answer };
}
