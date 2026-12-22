/**
 * Choosing between projects by their cash flows: net profit, payback (simple and discounted),
 * return on investment, net present value, and internal rate of return found by bisection.
 * Year 0 is today. Deterministic, no AI.
 */

export const NPV_LIMITS = { maxYears: 10, maxAmount: 1e9, maxRate: 100 } as const;

export interface NpvInput {
  rate: number;
  /** Cash flow of each project, year 0 first. */
  projects: { name: string; flows: number[] }[];
}

export interface NpvYear {
  year: number;
  flow: number;
  factor: number;
  present: number;
  cumulative: number;
  cumulativePresent: number;
}

export interface NpvProject {
  name: string;
  years: NpvYear[];
  netProfit: number;
  /** Average yearly profit ÷ total money put in, as a percentage. */
  roi: number;
  npv: number;
  /** Percent; null when the flows change sign more than once, so there may be several. */
  irr: number | null;
  payback: number | null;
  discountedPayback: number | null;
  lines: string[];
}

export interface NpvResult {
  input: NpvInput;
  projects: NpvProject[];
  answer: string;
}

/** A whole amount with thousands separators and a true minus sign. */
export function showNpvMoney(x: number): string {
  const r = Math.round(Math.abs(x));
  return `${x < 0 && r ? '−' : ''}${String(r).replace(/\B(?=(\d{3})+$)/g, ',')}`;
}

/** Net present value at `rate` percent a year. */
export const npvAt = (flows: number[], rate: number) => flows.reduce((sum, f, t) => sum + f / (1 + rate / 100) ** t, 0);

const npvTrim = (x: number, places: number) => String(Number(x.toFixed(places))).replace('-', '−');

export function parseNpv(rateText: string, aText: string, bText: string): { values?: NpvInput; error?: string } {
  const rate = rateText.trim() === '' ? NaN : Number(rateText.trim().replace(/%$/, ''));
  if (!Number.isFinite(rate) || rate < 0 || rate > NPV_LIMITS.maxRate) return { error: `The discount rate must be from 0 to ${NPV_LIMITS.maxRate} percent.` };
  const projects: NpvInput['projects'] = [];
  for (const [name, text] of [['A', aText], ['B', bText]] as const) {
    const cells = text.trim().split(/[\s;]+/).filter(Boolean);
    if (!cells.length && name === 'B') continue;
    if (cells.length < 2 || cells.length > NPV_LIMITS.maxYears + 1) return { error: `Project ${name} needs 2 to ${NPV_LIMITS.maxYears + 1} cash flows with spaces between them, year 0 first.` };
    const flows = cells.map((x) => Number(x.replace(/−/g, '-').replace(/,/g, '')));
    const bad = cells.find((_, i) => !Number.isFinite(flows[i]));
    if (bad !== undefined) return { error: `"${bad}" in project ${name} is not a number.` };
    if (flows.some((f) => Math.abs(f) > NPV_LIMITS.maxAmount)) return { error: `Keep every amount in project ${name} within ${showNpvMoney(NPV_LIMITS.maxAmount)}.` };
    if (flows[0]! >= 0) return { error: `Project ${name} must start with money going out: make year 0 negative, such as −100000.` };
    if (!flows.some((f) => f > 0)) return { error: `Project ${name} never brings money in. Give at least one positive cash flow.` };
    projects.push({ name, flows });
  }
  return { values: { rate, projects } };
}

/** The moment the running total last climbs to 0, assuming money arrives evenly through a year. */
function npvPayback(totals: number[]): number | null {
  if (totals.at(-1)! < 0) return null;
  let t = totals.length - 1;
  while (t > 0 && totals[t - 1]! >= 0) t--;
  return t === 0 ? 0 : t - 1 + -totals[t - 1]! / (totals[t]! - totals[t - 1]!);
}

function npvIrr(flows: number[]): number | null {
  const signs = flows.filter((f) => f !== 0).map(Math.sign);
  if (signs.filter((s, i) => i > 0 && s !== signs[i - 1]).length !== 1) return null;
  // One change of sign, starting negative: exactly one root above −100%, found in terms of the growth factor.
  let lo = 1e-6;
  let hi = 2;
  const at = (g: number) => flows.reduce((sum, f, t) => sum + f / g ** t, 0);
  while (at(hi) > 0) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo - 1) * 100;
}

export function solveNpv(input: NpvInput): NpvResult {
  const { rate } = input;
  const projects = input.projects.map(({ name, flows }): NpvProject => {
    let cumulative = 0;
    let cumulativePresent = 0;
    const years = flows.map((flow, year) => {
      const factor = 1 / (1 + rate / 100) ** year;
      const present = flow * factor;
      cumulative += flow;
      cumulativePresent += present;
      return { year, flow, factor, present, cumulative, cumulativePresent };
    });
    const invested = -flows.filter((f) => f < 0).reduce((a, b) => a + b, 0);
    const roi = (cumulative / (flows.length - 1) / invested) * 100;
    const npv = cumulativePresent;
    const irr = npvIrr(flows);
    const payback = npvPayback(years.map((y) => y.cumulative));
    const discountedPayback = npvPayback(years.map((y) => y.cumulativePresent));
    const when = (p: number | null) => (p === null ? 'never within these years' : `${npvTrim(p, 2)} years`);
    return {
      name,
      years,
      netProfit: cumulative,
      roi,
      npv,
      irr,
      payback,
      discountedPayback,
      lines: [
        `Net profit ${showNpvMoney(cumulative)}; return on investment ${npvTrim(roi, 2)}% a year.`,
        `Payback: ${when(payback)}; discounted payback: ${when(discountedPayback)}.`,
        `NPV at ${npvTrim(rate, 2)}% = ${showNpvMoney(npv)}.`,
        irr === null ? 'The cash flow changes sign more than once, so there may be several IRRs or none. Use the NPV.' : `IRR = ${npvTrim(irr, 2)}%: the rate at which the NPV is 0.`,
      ],
    };
  });
  const [a, b] = projects;
  const r = npvTrim(rate, 2);
  const verdict = (p: NpvProject) => (Math.round(p.npv) === 0 ? `just breaks even at ${r}% (NPV about 0)` : p.npv > 0 ? `is worth doing at ${r}%: its NPV is ${showNpvMoney(p.npv)}` : `loses value at ${r}%: its NPV is ${showNpvMoney(p.npv)}`);
  let answer: string;
  if (!b) answer = `Project A ${verdict(a!)}.`;
  else if (a!.npv <= 0 && b.npv <= 0) answer = `Neither project adds value at ${r}%: the NPVs are ${showNpvMoney(a!.npv)} for A and ${showNpvMoney(b.npv)} for B.`;
  else if (Math.round(a!.npv) === Math.round(b.npv)) answer = `A and B are equal at ${r}%: both have an NPV of ${showNpvMoney(b.npv)}.`;
  else {
    const [best, other] = a!.npv > b.npv ? [a!, b] : [b, a!];
    answer = `Choose ${best.name}: at ${r}% its NPV is ${showNpvMoney(best.npv)} against ${showNpvMoney(other.npv)} for ${other.name}.`;
    if (best.irr !== null && other.irr !== null && other.irr > best.irr + 1e-9) answer += ` ${other.name} has the higher IRR, but NPV measures the value added, so it decides.`;
  }
  return { input, projects, answer };
}
