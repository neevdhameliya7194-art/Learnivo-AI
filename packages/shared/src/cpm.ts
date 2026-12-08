/**
 * Project scheduling: the critical path method (CPM) and PERT.
 * Forward and backward passes over activities with predecessors give the earliest and latest
 * times, total and free float and the critical path. With three time estimates per activity the
 * PERT expected time and variance are used, and the chance of meeting a deadline is found from
 * the normal distribution. Deterministic, no AI.
 */
import { erf } from './statlab';

export const CPM_LIMITS = { maxActivities: 20, maxDuration: 9999 } as const;

export interface CpmActivityInput {
  id: string;
  /** Duration, or the PERT expected time. */
  duration: number;
  preds: string[];
  /** Optimistic, most likely and pessimistic estimates, when three were typed. */
  estimates?: [number, number, number];
}
export interface CpmActivity extends CpmActivityInput {
  es: number;
  ef: number;
  ls: number;
  lf: number;
  totalFloat: number;
  freeFloat: number;
  critical: boolean;
  /** PERT variance ((b − a)/6)²; 0 for a single estimate. */
  variance: number;
  /** How the expected time was found, for PERT rows. */
  teLine?: string;
}
export interface CpmResult {
  activities: CpmActivity[];
  /** Project duration. */
  duration: number;
  /** Every critical path, as activity ids in order (at most 6 listed). */
  paths: string[][];
  pathLine: string;
  pert: boolean;
  /** Variance and standard deviation along the critical path (the largest, if several). */
  variance: number;
  sigma: number;
  varianceLine?: string;
  /** Activities in an order where every predecessor comes first. */
  order: string[];
}
export interface DeadlineResult {
  z: number;
  probability: number;
  line: string;
}

/** Up to 3 decimal places, without trailing zeros. */
export const showTime = (x: number): string => String(Number(x.toFixed(3))).replace('-', '−');

export function parseActivities(text: string): { activities?: CpmActivityInput[]; error?: string } {
  const lines = text
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one activity per line: its name, its duration and the activities it must follow, like C 4 A B.' };
  if (lines.length > CPM_LIMITS.maxActivities) return { error: `Use at most ${CPM_LIMITS.maxActivities} activities.` };
  const out: CpmActivityInput[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const parts = line.split(/[\s,:]+/).filter(Boolean);
    const id = parts[0]!;
    if (!/^[A-Za-z][A-Za-z0-9_]{0,11}$/.test(id)) return { error: `"${line}": start with the activity name, which must begin with a letter and have no spaces (like A, T1 or Design).` };
    if (seen.has(id)) return { error: `Activity ${id} is listed twice.` };
    seen.add(id);
    const dur = parts[1];
    if (dur === undefined) return { error: `Activity ${id} needs a duration, like ${id} 4.` };
    const three = /^(\d+(?:\.\d+)?)[-/](\d+(?:\.\d+)?)[-/](\d+(?:\.\d+)?)$/.exec(dur);
    let duration: number;
    let estimates: [number, number, number] | undefined;
    if (three) {
      const [a, m, b] = [Number(three[1]), Number(three[2]), Number(three[3])];
      if (!(a <= m && m <= b)) return { error: `Activity ${id}: write the three estimates in order, optimistic-likely-pessimistic, like 2-4-6.` };
      if (b > CPM_LIMITS.maxDuration) return { error: `Activity ${id}: use durations of at most ${CPM_LIMITS.maxDuration}.` };
      estimates = [a, m, b];
      duration = (a + 4 * m + b) / 6;
    } else if (/^\d+(\.\d+)?$/.test(dur)) {
      duration = Number(dur);
      if (duration > CPM_LIMITS.maxDuration) return { error: `Activity ${id}: use durations of at most ${CPM_LIMITS.maxDuration}.` };
    } else {
      return { error: `Activity ${id}: "${dur}" is not a duration. Write a number like 4, or three estimates like 2-4-6.` };
    }
    const preds = parts.slice(2).filter((p) => p !== '-' && p !== '–');
    for (const p of preds) if (p === id) return { error: `Activity ${id} cannot follow itself.` };
    if (new Set(preds).size !== preds.length) return { error: `Activity ${id} lists a predecessor twice.` };
    out.push({ id, duration, preds, estimates });
  }
  for (const a of out) for (const p of a.preds) if (!seen.has(p)) return { error: `Activity ${a.id} follows ${p}, but there is no activity called ${p}.` };
  const some = out.filter((a) => a.estimates).length;
  if (some > 0 && some < out.length) return { error: 'Give three estimates for every activity or for none, so that the whole project is treated the same way.' };
  return { activities: out };
}

export function solveCpm(input: CpmActivityInput[]): { result?: CpmResult; error?: string } {
  const byId = new Map(input.map((a) => [a.id, a]));
  // Kahn's algorithm: an order in which every predecessor comes first, or a cycle.
  const left = new Map(input.map((a) => [a.id, a.preds.length]));
  const succ = new Map<string, string[]>(input.map((a) => [a.id, []]));
  for (const a of input) for (const p of a.preds) succ.get(p)!.push(a.id);
  const order: string[] = [];
  const ready = input.filter((a) => a.preds.length === 0).map((a) => a.id);
  while (ready.length) {
    const id = ready.shift()!;
    order.push(id);
    for (const s of succ.get(id)!) {
      left.set(s, left.get(s)! - 1);
      if (left.get(s) === 0) ready.push(s);
    }
  }
  if (order.length < input.length) {
    const stuck = input.filter((a) => !order.includes(a.id)).map((a) => a.id);
    return { error: `These activities wait for each other in a loop, so none of them can ever start: ${stuck.join(', ')}.` };
  }
  const es = new Map<string, number>();
  const ef = new Map<string, number>();
  for (const id of order) {
    const a = byId.get(id)!;
    const start = Math.max(0, ...a.preds.map((p) => ef.get(p)!));
    es.set(id, start);
    ef.set(id, start + a.duration);
  }
  const duration = Math.max(...input.map((a) => ef.get(a.id)!));
  const ls = new Map<string, number>();
  const lf = new Map<string, number>();
  for (const id of [...order].reverse()) {
    const a = byId.get(id)!;
    const finish = Math.min(duration, ...succ.get(id)!.map((s) => ls.get(s)!));
    lf.set(id, finish);
    ls.set(id, finish - a.duration);
  }
  const EPS = 1e-9;
  const pert = input.some((a) => a.estimates);
  const activities: CpmActivity[] = input.map((a) => {
    const total = ls.get(a.id)! - es.get(a.id)!;
    const next = succ.get(a.id)!;
    const free = (next.length ? Math.min(...next.map((s) => es.get(s)!)) : duration) - ef.get(a.id)!;
    const variance = a.estimates ? ((a.estimates[2] - a.estimates[0]) / 6) ** 2 : 0;
    return {
      ...a,
      es: es.get(a.id)!,
      ef: ef.get(a.id)!,
      ls: ls.get(a.id)!,
      lf: lf.get(a.id)!,
      totalFloat: Math.abs(total) < EPS ? 0 : total,
      freeFloat: Math.abs(free) < EPS ? 0 : free,
      critical: Math.abs(total) < EPS,
      variance,
      teLine: a.estimates ? `${a.id}: te = (a + 4m + b)/6 = (${showTime(a.estimates[0])} + 4 × ${showTime(a.estimates[1])} + ${showTime(a.estimates[2])})/6 = ${showTime(a.duration)}; variance = ((b − a)/6)² = ${showTime(variance)}` : undefined,
    };
  });
  // Critical paths: chains of critical activities where each starts exactly when the one before ends.
  const crit = new Map(activities.filter((a) => a.critical).map((a) => [a.id, a]));
  const paths: string[][] = [];
  const walk = (id: string, sofar: string[]) => {
    if (paths.length >= 6) return;
    const a = crit.get(id)!;
    const next = succ.get(id)!.filter((s) => crit.has(s) && Math.abs(crit.get(s)!.es - a.ef) < EPS);
    if (!next.length) {
      if (Math.abs(a.ef - duration) < EPS) paths.push([...sofar, id]);
      return;
    }
    for (const s of next) walk(s, [...sofar, id]);
  };
  for (const a of activities) if (a.critical && a.es < EPS) walk(a.id, []);
  const varOf = (p: string[]) => p.reduce((acc, id) => acc + crit.get(id)!.variance, 0);
  const worst = paths.reduce((best, p) => (varOf(p) > varOf(best) ? p : best), paths[0]!);
  const variance = varOf(worst);
  return {
    result: {
      activities,
      duration,
      paths,
      pathLine: `${paths.length === 1 ? 'Critical path' : 'Critical paths'}: ${paths.map((p) => p.join(' → ')).join('; ')}. ${paths[0]!.map((id) => showTime(crit.get(id)!.duration)).join(' + ')} = ${showTime(duration)}.`,
      pert,
      variance,
      sigma: Math.sqrt(variance),
      varianceLine: pert ? `Variance along ${worst.join(' → ')} = ${worst.map((id) => showTime(crit.get(id)!.variance)).join(' + ')} = ${showTime(variance)}, so σ = ${showTime(Math.sqrt(variance))}.` : undefined,
      order,
    },
  };
}

/** The chance of finishing by a deadline, treating the project time as normal with the critical path's mean and variance. */
export function deadlineChance(result: CpmResult, deadline: number): DeadlineResult | { error: string } {
  if (!result.pert) return { error: 'A chance needs three time estimates for each activity (PERT).' };
  if (result.sigma === 0) return { error: 'Every critical activity has the same optimistic and pessimistic time, so there is no spread: the project takes exactly the expected time.' };
  const z = (deadline - result.duration) / result.sigma;
  const probability = 0.5 * (1 + erf(z / Math.SQRT2));
  return { z, probability, line: `z = (deadline − expected time)/σ = (${showTime(deadline)} − ${showTime(result.duration)})/${showTime(result.sigma)} = ${showTime(z)}, so the chance of finishing by ${showTime(deadline)} is Φ(${showTime(z)}) = ${(probability * 100).toFixed(2)}%.` };
}
