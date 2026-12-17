/**
 * Chi-square test of independence for an r × c contingency table of counts. Expected count of
 * each cell = row total × column total ÷ grand total; χ² = Σ (O − E)² ÷ E over every cell with
 * (r − 1)(c − 1) degrees of freedom. For a 2 × 2 table it also gives the shortcut
 * N(ad − bc)² ÷ (R₁R₂C₁C₂) and Yates' continuity correction. Effect size: Cramér's V.
 * Critical values come from the usual table, the p-value from the chi-square tail. Deterministic, no AI.
 */
import { chiCritical, chiTail, showChi, type ChiAlpha } from './chisq';

export const CONTAB_LIMITS = { minSide: 2, maxSide: 5, maxDf: 11, maxCount: 1e6 } as const;

export interface ContabInput {
  table: number[][];
  alpha: ChiAlpha;
  /** Apply Yates' continuity correction (2 × 2 tables only). */
  yates: boolean;
}

export interface ContabResult {
  input: ContabInput;
  rows: number;
  cols: number;
  rowTotals: number[];
  colTotals: number[];
  total: number;
  expected: number[][];
  /** Each cell's share of χ²: (O − E)² ÷ E, or (|O − E| − ½)² ÷ E with Yates. */
  parts: number[][];
  chi: number;
  /** χ² without the correction (equal to chi when Yates is off or the table is not 2 × 2). */
  chiPlain: number;
  /** True when Yates' correction was applied. */
  corrected: boolean;
  df: number;
  critical: number;
  p: number;
  reject: boolean;
  /** Cells whose expected count is below 5. */
  smallCells: number;
  cramerV: number;
  steps: string[];
  answer: string;
}

export const CONTAB_EXAMPLES = [
  { label: 'Hostel and result (2 × 2)', table: '45 15; 30 30', yates: false },
  { label: 'Same table with Yates', table: '45 15; 30 30', yates: true },
  { label: 'Branch and elective (3 × 3)', table: '12 18 10; 20 15 5; 8 12 20', yates: false },
  { label: 'Small counts (2 × 2)', table: '3 7; 6 2', yates: true },
] as const;

const n4 = showChi;
const showP = (p: number) => (p < 0.0001 ? 'p < 0.0001' : `p = ${(Math.round(p * 10000) / 10000).toFixed(4)}`);

export function parseContab(tableText: string, alpha: ChiAlpha, yates: boolean): { values?: ContabInput; error?: string } {
  const lines = tableText
    .split(/[;\n]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Enter the table of counts, one row per line or separated by semicolons, such as "45 15; 30 30".' };
  const table: number[][] = [];
  for (let i = 0; i < lines.length; i++) {
    const cells = lines[i]!.split(/[,\s]+/).filter(Boolean);
    const row: number[] = [];
    for (const c of cells) {
      const v = Number(c);
      if (!Number.isInteger(v) || v < 0 || v > CONTAB_LIMITS.maxCount) return { error: `In row ${i + 1}, "${c}" is not a count: use whole numbers from 0 to 1,000,000.` };
      row.push(v);
    }
    table.push(row);
  }
  const r = table.length;
  const c = table[0]!.length;
  if (table.some((row) => row.length !== c)) return { error: `Every row needs the same number of counts: row 1 has ${c}, row ${table.findIndex((row) => row.length !== c) + 1} has ${table.find((row) => row.length !== c)!.length}.` };
  if (r < CONTAB_LIMITS.minSide || c < CONTAB_LIMITS.minSide) return { error: 'The table needs at least 2 rows and 2 columns.' };
  if (r > CONTAB_LIMITS.maxSide || c > CONTAB_LIMITS.maxSide) return { error: `Use at most ${CONTAB_LIMITS.maxSide} rows and ${CONTAB_LIMITS.maxSide} columns.` };
  if ((r - 1) * (c - 1) > CONTAB_LIMITS.maxDf) return { error: `(rows − 1) × (columns − 1) is ${(r - 1) * (c - 1)}; the critical value table here goes up to ${CONTAB_LIMITS.maxDf} degrees of freedom.` };
  for (let i = 0; i < r; i++) if (table[i]!.every((v) => v === 0)) return { error: `Row ${i + 1} adds up to 0: every row and column needs at least one count.` };
  for (let j = 0; j < c; j++) if (table.every((row) => row[j] === 0)) return { error: `Column ${j + 1} adds up to 0: every row and column needs at least one count.` };
  return { values: { table, alpha, yates } };
}

export function solveContab(input: ContabInput): ContabResult {
  const { table, alpha } = input;
  const r = table.length;
  const c = table[0]!.length;
  const rowTotals = table.map((row) => row.reduce((a, b) => a + b, 0));
  const colTotals = table[0]!.map((_, j) => table.reduce((a, row) => a + row[j]!, 0));
  const total = rowTotals.reduce((a, b) => a + b, 0);
  const expected = rowTotals.map((R) => colTotals.map((C) => (R * C) / total));
  const twoByTwo = r === 2 && c === 2;
  const corrected = input.yates && twoByTwo;
  const plainParts = table.map((row, i) => row.map((o, j) => (o - expected[i]![j]!) ** 2 / expected[i]![j]!));
  const parts = corrected ? table.map((row, i) => row.map((o, j) => Math.max(0, Math.abs(o - expected[i]![j]!) - 0.5) ** 2 / expected[i]![j]!)) : plainParts;
  const sum = (m: number[][]) => m.flat().reduce((a, b) => a + b, 0);
  const chiPlain = sum(plainParts);
  const chi = sum(parts);
  const df = (r - 1) * (c - 1);
  const critical = chiCritical(df, alpha);
  const p = chiTail(chi, df);
  const reject = chi > critical;
  const smallCells = expected.flat().filter((e) => e < 5).length;
  const cramerV = Math.sqrt(chiPlain / (total * (Math.min(r, c) - 1)));
  const pct = `${alpha * 100}%`;
  const steps = [
    `H₀: the row and column variables are independent. H₁: they are associated.`,
    `Totals: rows ${rowTotals.join(', ')}; columns ${colTotals.join(', ')}; N = ${total}.`,
    `Expected count E = row total × column total ÷ N, for example E₁₁ = ${rowTotals[0]} × ${colTotals[0]} ÷ ${total} = ${n4(expected[0]![0]!)}.`,
    corrected
      ? `With Yates' correction: χ² = Σ(|O − E| − 0.5)² ÷ E = ${parts.flat().map(n4).join(' + ')} = ${n4(chi)} (without it ${n4(chiPlain)}).`
      : `χ² = Σ(O − E)² ÷ E = ${parts.flat().map(n4).join(' + ')} = ${n4(chi)}.`,
  ];
  if (twoByTwo) {
    const [[a, b], [cc, d]] = table as [[number, number], [number, number]];
    steps.push(`2 × 2 shortcut: χ² = N(ad − bc)² ÷ (R₁R₂C₁C₂) = ${total} × (${a} × ${d} − ${b} × ${cc})² ÷ (${rowTotals[0]} × ${rowTotals[1]} × ${colTotals[0]} × ${colTotals[1]}) = ${n4(chiPlain)}.`);
  }
  steps.push(
    `Degrees of freedom = (rows − 1)(columns − 1) = (${r} − 1)(${c} − 1) = ${df}. Critical value at ${pct}: ${critical}. ${showP(p)}.`,
    reject
      ? `χ² = ${n4(chi)} is more than ${critical}, so H₀ is rejected: at the ${pct} level the two variables are associated.`
      : `χ² = ${n4(chi)} is not more than ${critical}, so H₀ is not rejected: at the ${pct} level there is no evidence of association. This does not prove independence.`,
    `Cramér's V = √(χ² ÷ (N × (min(r, c) − 1))) = √(${n4(chiPlain)} ÷ (${total} × ${Math.min(r, c) - 1})) = ${n4(cramerV)} (0 means no association, 1 complete).`,
  );
  if (smallCells) steps.push(`Warning: ${smallCells} cell${smallCells === 1 ? ' has an expected count' : 's have expected counts'} below 5, so the chi-square approximation is rough${twoByTwo ? "; Yates' correction or Fisher's exact test is safer" : '; merge rows or columns or collect more data'}.`);
  const answer = `χ² = ${n4(chi)} with ${df} degree${df === 1 ? '' : 's'} of freedom (${showP(p)}): ${reject ? 'reject' : 'do not reject'} independence at ${pct}. Cramér's V = ${n4(cramerV)}.`;
  return { input, rows: r, cols: c, rowTotals, colTotals, total, expected, parts, chi, chiPlain, corrected, df, critical, p, reject, smallCells, cramerV, steps, answer };
}
