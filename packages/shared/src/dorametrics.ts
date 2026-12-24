/**
 * The four DORA delivery metrics from a deployment log: deployment frequency, lead time for
 * changes, change failure rate and time to restore. Medians, because one bad case would drag a
 * mean. Deterministic, no AI.
 */

export const DORA_LIMITS = { maxDeploys: 20, maxDays: 90, maxHours: 999 } as const;

export interface DoraDeploy {
  day: number;
  /** Hours from commit to running in production. */
  lead: number;
  /** Hours to restore service, when the deployment failed. */
  restore: number | null;
}

export interface DoraInput {
  days: number;
  deploys: DoraDeploy[];
}

export interface DoraResult {
  input: DoraInput;
  failed: DoraDeploy[];
  perWeek: number;
  /** Longest stretch of days between two deployments; null with fewer than two. */
  longestGap: number | null;
  medianLead: number;
  meanLead: number;
  failureRate: number;
  medianRestore: number | null;
  meanRestore: number | null;
  steps: string[];
  answer: string;
}

export function doraShow(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseDora(days: string, log: string): { values?: DoraInput; error?: string } {
  const L = DORA_LIMITS;
  const d = /^\d+$/.test(days.trim()) ? Number(days) : NaN;
  if (!(d >= 1 && d <= L.maxDays)) return { error: `The period is a whole number of days from 1 to ${L.maxDays}.` };
  const parts = log.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type each deployment as day:lead hours, such as 3:20. Add !hours if it failed, such as 5:8!2.' };
  if (parts.length > L.maxDeploys) return { error: `Use at most ${L.maxDeploys} deployments.` };
  const deploys: DoraDeploy[] = [];
  for (const x of parts) {
    const m = /^(\d+):(\d+(?:\.\d+)?)(?:!(\d+(?:\.\d+)?))?$/.exec(x);
    if (!m) return { error: `"${x.slice(0, 14)}" should look like 3:20, or 5:8!2 for one that failed.` };
    const e = { day: Number(m[1]), lead: Number(m[2]), restore: m[3] === undefined ? null : Number(m[3]) };
    if (e.day < 1 || e.day > d) return { error: `Day ${e.day} is outside the period of ${d} days.` };
    if (e.lead > L.maxHours || (e.restore ?? 0) > L.maxHours) return { error: `Hours go up to ${L.maxHours}.` };
    deploys.push(e);
  }
  deploys.sort((a, b) => a.day - b.day);
  return { values: { days: d, deploys } };
}

export function doraMedian(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
}

export function solveDora(input: DoraInput): DoraResult {
  const s = doraShow;
  const { days, deploys } = input;
  const n = deploys.length;
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b).map(s).join(', ');
  const failed = deploys.filter((d) => d.restore !== null);
  const leads = deploys.map((d) => d.lead);
  const restores = failed.map((d) => d.restore!);
  const perWeek = (n / days) * 7;
  const medianLead = doraMedian(leads);
  const failureRate = failed.length / n;
  const medianRestore = failed.length ? doraMedian(restores) : null;
  const gaps = deploys.slice(1).map((d, i) => d.day - deploys[i]!.day);
  return {
    input,
    failed,
    perWeek,
    longestGap: gaps.length ? Math.max(...gaps) : null,
    medianLead,
    meanLead: mean(leads),
    failureRate,
    medianRestore,
    meanRestore: failed.length ? mean(restores) : null,
    steps: [
      `Deployment frequency: ${n} in ${days} day${days === 1 ? '' : 's'}, so ${n}/${days} × 7 = ${s(perWeek)} a week.`,
      `Lead times in order: ${sorted(leads)}. The median is ${s(medianLead)} h.`,
      `Change failure rate: ${failed.length} of ${n} failed, ${s(failureRate * 100)}%.`,
      medianRestore === null ? 'Nothing failed, so there is no time to restore.' : `Restore times in order: ${sorted(restores)}. The median is ${s(medianRestore)} h.`,
    ],
    answer: `${s(perWeek)} deployment${perWeek === 1 ? '' : 's'} a week, median lead time ${s(medianLead)} h, change failure rate ${s(failureRate * 100)}%, ${medianRestore === null ? 'nothing to restore' : `median time to restore ${s(medianRestore)} h`}.`,
  };
}
