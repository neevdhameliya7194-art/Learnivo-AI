/**
 * Error budget of a service level objective (SLO).
 * budget = (1 − SLO) · window, in minutes of full failure. An incident with share p of failing requests
 * that lasts m minutes uses p·m of it. Burn rate = p / (1 − SLO): with burn rate 1 the budget lasts exactly the window.
 * Alert rule: a share s of the budget in w hours, which is the burn rate s · window / w.
 * Traffic is taken as even. Deterministic, no AI.
 */

export const BUDGET_LIMITS = { incidents: 8, window: 90 } as const;

/** Common alert rules: share of the budget that is used in so many hours. */
export const BUDGET_ALERTS = [
  { share: 0.02, hours: 1, action: 'page' },
  { share: 0.05, hours: 6, action: 'page' },
  { share: 0.1, hours: 72, action: 'ticket' },
] as const;

export interface BudgetIncident {
  /** Start in days from the beginning of the window: 0 = first moment. */
  start: number;
  minutes: number;
  /** Failing requests in percent. */
  percent: number;
}

export interface BudgetInput {
  /** In percent, such as 99.9. */
  slo: number;
  /** Days. */
  window: number;
  incidents: BudgetIncident[];
}

export interface BudgetRow {
  incident: BudgetIncident;
  used: number;
  /** Share of the budget, 1 = all. */
  share: number;
  burn: number;
  left: number;
  /** For each alert rule: minutes from the start of the incident until it fires, or null. */
  alerts: (number | null)[];
}

export interface BudgetResult {
  input: BudgetInput;
  budget: number;
  rows: BudgetRow[];
  used: number;
  left: number;
  /** Part of all requests in the window that succeed, in percent. */
  sli: number;
  /** Day at which nothing is left, or null. */
  goneAt: number | null;
  /** Burn-rate limits of the alert rules in this window. */
  limits: number[];
  answer: string;
}

const four = (v: number) => String(Number(v.toPrecision(4)) + 0).replace('-', '−');
const EPS = 1e-9;

export function budgetMinutes(slo: number, days: number): number {
  return ((100 - slo) / 100) * days * 1440;
}

export function solveBudget(input: BudgetInput): BudgetResult {
  const { slo, window, incidents } = input;
  const budget = budgetMinutes(slo, window);
  const limits = BUDGET_ALERTS.map((a) => (a.share * window * 24) / a.hours);
  let left = budget;
  let goneAt: number | null = null;
  const rows = incidents.map((incident): BudgetRow => {
    const p = incident.percent / 100;
    const used = p * incident.minutes;
    const burn = incident.percent / (100 - slo);
    if (goneAt === null && used >= left - EPS) goneAt = incident.start + left / p / 1440;
    left -= used;
    // The mean burn rate over the last w hours grows evenly; it reaches the limit after limit/burn of the time.
    const alerts = BUDGET_ALERTS.map((a, i) => {
      const t = (limits[i]! / burn) * a.hours * 60;
      return t <= Math.min(incident.minutes, a.hours * 60) + EPS ? t : null;
    });
    return { incident, used, share: used / budget, burn, left, alerts };
  });
  const used = budget - left;
  const sli = 100 - (100 * used) / (window * 1440);
  const kept = left >= -EPS;
  const start = `${slo}% over ${window} day${window === 1 ? '' : 's'} allows ${four(budget)} minutes of full failure.`;
  const answer = kept
    ? `${start} ${four(used)} ${used === 1 ? 'is' : 'are'} used and ${four(Math.max(0, left))} (${four((100 * Math.max(0, left)) / budget)}%) are left.`
    : `${start} ${four(used)} are used, so the goal is missed. The budget was gone on day ${four(Math.floor(goneAt!) + 1)}.`;
  return { input, budget, rows, used, left, sli, goneAt, limits, answer };
}

export function parseBudget(sloText: string, windowText: string, incidentText: string): { values?: BudgetInput; error?: string } {
  const num = (s: string) => (/^\d+([.,]\d+)?$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : NaN);
  const slo = num(sloText.replace('%', ''));
  if (!(slo >= 50 && slo <= 99.999)) return { error: 'The goal must be 50 to 99.999%. A goal of 100% leaves no budget at all.' };
  const window = num(windowText);
  if (!Number.isInteger(window) || window < 1 || window > BUDGET_LIMITS.window) return { error: `The window must be 1 to ${BUDGET_LIMITS.window} days.` };
  const lines = incidentText.split(/[\n;]/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type one incident per line: day, minutes and failing percent, such as 3 20 100.' };
  if (lines.length > BUDGET_LIMITS.incidents) return { error: `Use at most ${BUDGET_LIMITS.incidents} incidents.` };
  const incidents: BudgetIncident[] = [];
  for (const l of lines) {
    const v = l.replace(/%/g, '').split(/\s+/).map(num);
    if (v.length !== 3 || v.some(Number.isNaN)) return { error: `"${l}" is not an incident. Write day, minutes and failing percent, such as 3 20 100.` };
    const [day, minutes, percent] = v as [number, number, number];
    if (day < 1 || day >= window + 1) return { error: `"${l}": the day must be 1 to ${window}.` };
    if (minutes <= 0) return { error: `"${l}": an incident lasts more than 0 minutes.` };
    if (percent <= 0 || percent > 100) return { error: `"${l}": the failing share must be more than 0 and at most 100%.` };
    if (day - 1 + minutes / 1440 > window + EPS) return { error: `"${l}" goes on after the end of the ${window} days.` };
    incidents.push({ start: day - 1, minutes, percent });
  }
  incidents.sort((a, b) => a.start - b.start);
  for (let i = 1; i < incidents.length; i++) {
    const a = incidents[i - 1]!;
    if (a.start + a.minutes / 1440 > incidents[i]!.start + EPS) return { error: `The incidents of day ${four(a.start + 1)} and day ${four(incidents[i]!.start + 1)} overlap. Join them or move one.` };
  }
  return { values: { slo, window, incidents } };
}
