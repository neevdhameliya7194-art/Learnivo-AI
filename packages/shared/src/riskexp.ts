/**
 * Risk exposure for risk management (RMMM): for each risk, exposure RE = probability × cost if it
 * happens. Risks are sorted by exposure, each one's share and the running share of the total are
 * shown, and the cutoff marks the smallest set of top risks that together carry at least the chosen
 * share of the total exposure (the ones to plan mitigation, monitoring and management for first).
 * A risk may also give the probability after a mitigation step and that step's cost: then the risk
 * reduction leverage RRL = (RE before − RE after) ÷ cost of the step (worth doing when above 1).
 * Deterministic, no AI.
 */

export const RISK_LIMITS = { maxRisks: 12, maxCost: 1e9, maxName: 40 } as const;

export interface RiskItem {
  name: string;
  /** Probability in percent (0 to 100). */
  prob: number;
  /** Cost (loss) if the risk happens. */
  cost: number;
  /** Probability in percent after the mitigation step, if given. */
  probAfter?: number;
  /** Cost of the mitigation step, if given. */
  mitigation?: number;
}

export interface RiskInput {
  risks: RiskItem[];
  /** Share of the total exposure the managed risks must cover, in percent. */
  cutoff: number;
}

export interface RiskRow extends RiskItem {
  /** 1 = largest exposure. */
  rank: number;
  exposure: number;
  /** Share of the total exposure, 0 to 1. */
  share: number;
  /** Running share of the total down to this row, 0 to 1. */
  cumShare: number;
  /** Inside the cutoff: managed first. */
  managed: boolean;
  exposureAfter?: number;
  /** Risk reduction leverage, when a mitigation step is given. */
  rrl?: number;
}

export interface RiskResult {
  input: RiskInput;
  /** Sorted by exposure, largest first (input order on ties). */
  rows: RiskRow[];
  total: number;
  /** Number of risks inside the cutoff. */
  managedCount: number;
  managedShare: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
/** Money: whole numbers from 1000 up, otherwise 4 significant figures. */
export const showRisk = (x: number) => (Math.abs(x) >= 1000 ? String(Math.round(x)).replace('-', '−') : s4(x));
/** A share 0 to 1 as a percentage with 4 significant figures. */
export const showRiskPct = (x: number) => `${s4(x * 100)}%`;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-').replace(/%$/, '').trim();
  return x === '' ? NaN : Number(x);
}

export function parseRisk(risksText: string, cutoffText: string): { values?: RiskInput; error?: string } {
  const lines = risksText
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one risk per line: name, probability %, cost if it happens.' };
  if (lines.length > RISK_LIMITS.maxRisks) return { error: `Use at most ${RISK_LIMITS.maxRisks} risks.` };
  const risks: RiskItem[] = [];
  const seen = new Set<string>();
  for (const [i, line] of lines.entries()) {
    const parts = line.split(',').map((p) => p.trim());
    const name = parts[0] ?? '';
    const at = `Risk ${i + 1}`;
    if (!name || !Number.isNaN(Number(name))) return { error: `${at}: start the line with a name, such as "Staff leave, 30, 40000".` };
    if (name.length > RISK_LIMITS.maxName) return { error: `${at}: keep the name to ${RISK_LIMITS.maxName} characters.` };
    if (seen.has(name.toLowerCase())) return { error: `${at}: "${name}" is listed twice.` };
    seen.add(name.toLowerCase());
    if (parts.length !== 3 && parts.length !== 5) return { error: `${at}: give the name, probability % and cost (and optionally the probability % after mitigation and the mitigation cost).` };
    const prob = num(parts[1]!);
    if (!Number.isFinite(prob) || prob < 0 || prob > 100) return { error: `${at}: the probability must be a percentage from 0 to 100.` };
    const cost = num(parts[2]!);
    if (!Number.isFinite(cost) || cost <= 0 || cost > RISK_LIMITS.maxCost) return { error: `${at}: the cost must be above 0 and at most 1000000000.` };
    const item: RiskItem = { name, prob, cost };
    if (parts.length === 5) {
      const after = num(parts[3]!);
      if (!Number.isFinite(after) || after < 0 || after > 100) return { error: `${at}: the probability after mitigation must be a percentage from 0 to 100.` };
      const mit = num(parts[4]!);
      if (!Number.isFinite(mit) || mit <= 0 || mit > RISK_LIMITS.maxCost) return { error: `${at}: the mitigation cost must be above 0 and at most 1000000000.` };
      item.probAfter = after;
      item.mitigation = mit;
    }
    risks.push(item);
  }
  const cutoff = num(cutoffText);
  if (!Number.isFinite(cutoff) || cutoff <= 0 || cutoff > 100) return { error: 'The cutoff must be a percentage above 0 and at most 100.' };
  if (risks.every((r) => r.prob === 0)) return { error: 'Every probability is 0, so there is no exposure to rank.' };
  return { values: { risks, cutoff } };
}

export function solveRisk(input: RiskInput): RiskResult {
  const { risks, cutoff } = input;
  const withRe = risks.map((r, i) => ({ r, i, exposure: (r.prob / 100) * r.cost }));
  const total = withRe.reduce((a, x) => a + x.exposure, 0);
  withRe.sort((a, b) => b.exposure - a.exposure || a.i - b.i);
  let cum = 0;
  let managedCount = 0;
  const target = cutoff / 100 - 1e-9;
  const rows: RiskRow[] = withRe.map((x, k) => {
    const share = x.exposure / total;
    const before = cum;
    cum += share;
    const managed = before < target;
    if (managed) managedCount++;
    const row: RiskRow = { ...x.r, rank: k + 1, exposure: x.exposure, share, cumShare: cum, managed };
    if (x.r.probAfter !== undefined && x.r.mitigation !== undefined) {
      row.exposureAfter = (x.r.probAfter / 100) * x.r.cost;
      row.rrl = (x.exposure - row.exposureAfter) / x.r.mitigation;
    }
    return row;
  });
  const managedShare = rows.filter((r) => r.managed).reduce((a, r) => a + r.share, 0);
  const lines = [
    ...rows.map((r) => `${r.name}: RE = ${s4(r.prob / 100)} × ${showRisk(r.cost)} = ${showRisk(r.exposure)} (${showRiskPct(r.share)} of the total)`),
    `Total exposure = ${rows.map((r) => showRisk(r.exposure)).join(' + ')} = ${showRisk(total)}`,
    `Sorted from the largest, the first ${managedCount} risk${managedCount === 1 ? '' : 's'} reach${managedCount === 1 ? 'es' : ''} ${showRiskPct(managedShare)}, at least the ${s4(cutoff)}% cutoff`,
  ];
  for (const r of rows)
    if (r.rrl !== undefined)
      lines.push(`${r.name}: RRL = (${showRisk(r.exposure)} − ${showRisk(r.exposureAfter!)}) ÷ ${showRisk(r.mitigation!)} = ${s4(r.rrl)}, ${r.rrl > 1 + 1e-12 ? 'worth doing (saves more than it costs)' : r.rrl < 1 - 1e-12 ? 'costs more than it saves' : 'breaks even'}`);
  const names = rows.filter((r) => r.managed).map((r) => r.name);
  const answer = `Total exposure ${showRisk(total)}: the top ${managedCount} of ${rows.length} risks (${names.join(', ')}) carry ${showRiskPct(managedShare)} of it.`;
  return { input, rows, total, managedCount, managedShare, lines, answer };
}
