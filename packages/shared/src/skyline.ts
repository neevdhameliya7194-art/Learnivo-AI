/**
 * Skyline query (Pareto-optimal rows) on two columns, found by the block nested-loop method: every
 * row is compared with a window of rows that nothing has beaten so far. Row p dominates q when p is
 * at least as good in both columns and better in one. Deterministic, no AI.
 */

export type SkyWish = 'low' | 'high';

export interface SkyRow {
  name: string;
  x: number;
  y: number;
}

export interface SkyInput {
  rows: SkyRow[];
  wantX: SkyWish;
  wantY: SkyWish;
}

export interface SkyStep {
  row: SkyRow;
  comparisons: number;
  /** The window row that beat this one, if any. */
  beatenBy: string | null;
  removed: string[];
  window: string[];
  note: string;
}

export interface SkyResult {
  input: SkyInput;
  steps: SkyStep[];
  /** Skyline rows in the order they were typed. */
  skyline: string[];
  comparisons: number;
  /** For each row outside the skyline, all rows that dominate it. */
  dominators: Record<string, string[]>;
  answer: string;
}

export const SKY_LIMITS = { maxRows: 12 } as const;

export const SKY_EXAMPLES: { label: string; rows: string; wantX: SkyWish; wantY: SkyWish }[] = [
  { label: 'Hotels: price, distance', rows: 'A 50 8\nB 60 5\nC 80 6\nD 90 2\nE 55 9\nF 120 1\nG 100 4', wantX: 'low', wantY: 'low' },
  { label: 'Phones: price, battery', rows: 'P 10 4000\nQ 15 5000\nR 12 3500\nS 20 5000\nT 25 6000', wantX: 'low', wantY: 'high' },
  { label: 'Best row last', rows: 'A 9 9\nB 8 8\nC 7 7\nD 1 1', wantX: 'low', wantY: 'low' },
];

export function parseSkyline(text: string, wantX: SkyWish, wantY: SkyWish): { values?: SkyInput; error?: string } {
  const lines = text.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return { error: 'Give at least 2 rows, one on each line: a name and two numbers, such as A 50 8.' };
  if (lines.length > SKY_LIMITS.maxRows) return { error: `Use at most ${SKY_LIMITS.maxRows} rows.` };
  const rows: SkyRow[] = [];
  for (const line of lines) {
    const m = /^([A-Za-z][A-Za-z0-9]{0,3})[\s,]+(\d+\.?\d*)[\s,]+(\d+\.?\d*)$/.exec(line);
    if (!m) return { error: `"${line.slice(0, 20)}" is not a row. Write a name of up to 4 letters or digits and two numbers, such as A 50 8.` };
    const [name, x, y] = [m[1]!, Number(m[2]), Number(m[3])];
    if (x > 1e6 || y > 1e6) return { error: 'Use numbers up to 1000000.' };
    if (rows.some((r) => r.name === name)) return { error: `The name ${name} is used twice.` };
    rows.push({ name, x, y });
  }
  return { values: { rows, wantX, wantY } };
}

export function skyDominates(p: SkyRow, q: SkyRow, wantX: SkyWish, wantY: SkyWish): boolean {
  const dx = wantX === 'low' ? q.x - p.x : p.x - q.x;
  const dy = wantY === 'low' ? q.y - p.y : p.y - q.y;
  return dx >= 0 && dy >= 0 && (dx > 0 || dy > 0);
}

export function solveSkyline(input: SkyInput): SkyResult {
  const { rows, wantX, wantY } = input;
  const beats = (p: SkyRow, q: SkyRow) => skyDominates(p, q, wantX, wantY);
  let window: SkyRow[] = [];
  const steps: SkyStep[] = [];
  for (const row of rows) {
    let comparisons = 0;
    let beatenBy: string | null = null;
    const removed: string[] = [];
    for (const w of window) {
      comparisons++;
      if (beats(w, row)) {
        beatenBy = w.name;
        break;
      }
      if (beats(row, w)) removed.push(w.name);
    }
    if (!beatenBy) window = [...window.filter((w) => !removed.includes(w.name)), row];
    const names = window.map((w) => w.name);
    const how = `${comparisons} comparison${comparisons === 1 ? '' : 's'}`;
    const note = beatenBy
      ? `${row.name} is dropped: ${beatenBy} is at least as good in both columns and better in one (${how}).`
      : removed.length
        ? `${row.name} beats ${removed.join(', ')}, which leave${removed.length === 1 ? 's' : ''} the window, and ${row.name} joins (${how}).`
        : comparisons
          ? `Nothing in the window beats ${row.name}, so it joins (${how}).`
          : `The window is empty, so ${row.name} joins without a comparison.`;
    steps.push({ row, comparisons, beatenBy, removed, window: names, note });
  }
  const skyline = rows.filter((r) => window.includes(r)).map((r) => r.name);
  const dominators: Record<string, string[]> = {};
  for (const q of rows) if (!skyline.includes(q.name)) dominators[q.name] = rows.filter((p) => beats(p, q)).map((p) => p.name);
  const comparisons = steps.reduce((s, x) => s + x.comparisons, 0);
  const answer = `Skyline: ${skyline.join(', ')}. ${skyline.length} of ${rows.length} rows ${skyline.length === 1 ? 'is' : 'are'} not beaten by any other, found with ${comparisons} comparison${comparisons === 1 ? '' : 's'}.`;
  return { input, steps, skyline, comparisons, dominators, answer };
}
