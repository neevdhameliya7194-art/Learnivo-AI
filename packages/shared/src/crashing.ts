/**
 * Project crashing: shorten a project one day at a time at the least extra cost. In each step some
 * critical activities are cut by a day so that every critical path gets shorter; an activity that
 * was cut earlier may also be given its day back when that is cheaper. Indirect cost falls with
 * every day saved, so the total has a lowest point. Deterministic, no AI.
 */
export interface CrashActivity {
  name: string;
  after: number[];
  normal: number;
  crash: number;
  normalCost: number;
  crashCost: number;
}

export interface CrashPlan {
  duration: number;
  /** Length of each activity in this plan. */
  days: number[];
  critical: boolean[];
  /** What changed against the plan that is one day longer: −1 cut, +1 given back. */
  change: number[];
  direct: number;
  indirect: number;
  total: number;
}

export interface CrashResult {
  acts: CrashActivity[];
  perDay: number;
  plans: CrashPlan[];
  best: CrashPlan;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => String(Math.round(x * 100) / 100);

/** Extra cost of one day saved on an activity. */
export const crashSlope = (a: CrashActivity) => (a.normal === a.crash ? Infinity : (a.crashCost - a.normalCost) / (a.normal - a.crash));

/** One line for each activity: "C A,B 6 4 500 700" (name, what comes before or -, times, costs). */
export function parseCrashing(text: string, perDayText: string): { values?: { acts: CrashActivity[]; perDay: number }; error?: string } {
  const rows = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (rows.length < 2) return { error: 'Write at least 2 activities, one on each line.' };
  if (rows.length > 9) return { error: 'Use at most 9 activities.' };
  const acts: CrashActivity[] = [];
  for (const row of rows) {
    const t = row.split(/\s+/);
    if (t.length !== 6) return { error: `“${row}” needs 6 parts: name, what comes before (or -), normal days, crash days, normal cost, crash cost.` };
    const [name, before] = [t[0]!, t[1]!];
    if (!/^[A-Za-z][A-Za-z0-9]{0,3}$/.test(name)) return { error: `“${name}” is not a name. Use 1 to 4 letters and digits, starting with a letter.` };
    if (acts.some((a) => a.name === name)) return { error: `${name} is written twice.` };
    const after: number[] = [];
    if (!/^[-−–]$/.test(before))
      for (const p of before.split(',').filter(Boolean)) {
        const at = acts.findIndex((a) => a.name === p);
        if (at < 0) return { error: `${p} comes before ${name}, so its own line must be above.` };
        if (!after.includes(at)) after.push(at);
      }
    const [normal, crash, normalCost, crashCost] = t.slice(2).map(Number) as [number, number, number, number];
    if (!(Number.isInteger(normal) && normal >= 1 && normal <= 30)) return { error: `The normal time of ${name} must be a whole number of days from 1 to 30.` };
    if (!(Number.isInteger(crash) && crash >= 1 && crash <= normal)) return { error: `The crash time of ${name} must be a whole number of days from 1 to ${normal}.` };
    if (!(normalCost >= 0 && crashCost >= normalCost && crashCost <= 1e7)) return { error: `The costs of ${name} must be 0 or more, and crashing cannot be cheaper than normal work.` };
    if (normal === crash && crashCost !== normalCost) return { error: `${name} cannot be shortened, so its two costs must be equal.` };
    acts.push({ name, after, normal, crash, normalCost, crashCost });
  }
  const perDay = Number(perDayText.trim() || NaN);
  if (!(perDay >= 0 && perDay <= 1e6)) return { error: 'The indirect cost must be 0 to 1000000 a day.' };
  return { values: { acts, perDay } };
}

/** Finish time of the project, and which activities are critical, for the given lengths. */
export function crashSchedule(acts: CrashActivity[], days: number[]): { duration: number; critical: boolean[] } {
  const start = acts.map(() => 0);
  acts.forEach((a, i) => (start[i] = Math.max(0, ...a.after.map((p) => start[p]! + days[p]!))));
  const duration = Math.max(...acts.map((_, i) => start[i]! + days[i]!));
  const late = acts.map(() => duration);
  for (let i = acts.length - 1; i >= 0; i--) for (const p of acts[i]!.after) late[p] = Math.min(late[p]!, late[i]! - days[i]!);
  return { duration, critical: acts.map((_, i) => late[i]! - days[i]! === start[i]) };
}

export function solveCrashing(acts: CrashActivity[], perDay: number): CrashResult {
  const slope = acts.map(crashSlope);
  const plan = (days: number[], change: number[]): CrashPlan => {
    const { duration, critical } = crashSchedule(acts, days);
    const direct = acts.reduce((s, a, i) => s + a.normalCost + (days[i] === a.normal ? 0 : (a.normal - days[i]!) * slope[i]!), 0);
    return { duration, days, critical, change, direct, indirect: perDay * duration, total: direct + perDay * duration };
  };
  const plans = [plan(acts.map((a) => a.normal), acts.map(() => 0))];
  for (;;) {
    const now = plans.at(-1)!;
    // Try every way to cut, keep or give back one day on the critical activities.
    let found: { cost: number; moves: number; change: number[] } | null = null;
    const change = acts.map(() => 0);
    const seek = (i: number, cost: number, moves: number) => {
      if (i === acts.length) {
        if (found && (cost > found.cost + 1e-9 || (cost > found.cost - 1e-9 && moves >= found.moves))) return;
        if (crashSchedule(acts, now.days.map((d, k) => d + change[k]!)).duration < now.duration) found = { cost, moves, change: [...change] };
        return;
      }
      seek(i + 1, cost, moves);
      if (!now.critical[i]) return;
      if (now.days[i]! > acts[i]!.crash) {
        change[i] = -1;
        seek(i + 1, cost + slope[i]!, moves + 1);
      }
      if (now.days[i]! < acts[i]!.normal) {
        change[i] = 1;
        seek(i + 1, cost - slope[i]!, moves + 1);
      }
      change[i] = 0;
    };
    seek(0, 0, 0);
    if (!found) break;
    const f: { change: number[] } = found;
    plans.push(plan(now.days.map((d, k) => d + f.change[k]!), f.change));
  }
  const best = plans.reduce((a, b) => (b.total < a.total - 1e-9 ? b : a));
  const [first, last] = [plans[0]!, plans.at(-1)!];
  const names = (p: CrashPlan) => acts.filter((_, i) => p.critical[i]).map((a) => a.name).join(', ');
  const cuts = (p: CrashPlan) => acts.flatMap((a, i) => (p.days[i]! < a.normal ? [`${a.name} by ${a.normal - p.days[i]!}`] : [])).join(', ');
  const lines = [
    `Cost of one day saved = (crash cost − normal cost) ÷ (normal days − crash days): ${acts.map((a, i) => `${a.name} ${Number.isFinite(slope[i]!) ? s4(slope[i]!) : 'cannot be cut'}`).join(', ')}.`,
    `At normal speed the project takes ${first.duration} days. Critical: ${names(first)}. Total = ${s4(first.direct)} direct + ${s4(perDay)} × ${first.duration} indirect = ${s4(first.total)}.`,
    best === first ? 'The first day saved already costs at least as much as a day of indirect cost, so crashing does not pay.' : `Crashing pays as long as a day saved costs less than ${s4(perDay)}. The lowest total is ${s4(best.direct)} + ${s4(best.indirect)} = ${s4(best.total)} at ${best.duration} days, with ${cuts(best)}.`,
    last === first ? 'No set of cuts can shorten this project.' : `The shortest possible time is ${last.duration} days. It costs ${s4(last.total)} in all, with ${cuts(last)}.`,
  ];
  return {
    acts,
    perDay,
    plans,
    best,
    lines,
    answer: `The cheapest plan takes ${best.duration} days and costs ${s4(best.total)}. ${last === best ? 'It is also the shortest.' : `The shortest takes ${last.duration} days and costs ${s4(last.total)}.`}`,
  };
}

/** One step in words. */
export function crashNote(r: CrashResult, k: number): string {
  const p = r.plans[k]!;
  if (!k) return `Normal speed: ${p.duration} days. Total cost ${s4(p.total)}.`;
  const [cut, back] = [-1, 1].map((d) => r.acts.flatMap((a, i) => (p.change[i] === d ? [a.name] : []))) as [string[], string[]];
  const extra = p.direct - r.plans[k - 1]!.direct;
  return `Cut ${cut.join(' and ')} by 1 day${back.length ? ` and give ${back.join(' and ')} 1 day back` : ''}: ${s4(extra)} more direct cost, ${s4(r.perDay)} less indirect cost. Now ${p.duration} days, total ${s4(p.total)}.${p === r.best ? ' This is the lowest total.' : ''}`;
}
