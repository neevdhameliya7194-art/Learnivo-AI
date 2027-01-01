/**
 * Multi-armed bandit: several slot machines with unknown pay, one try at a time. UCB1 (mean plus a
 * bonus for machines that were tried seldom), greedy, and explore-then-commit are played on the
 * same typed rewards, so the runs can be repeated and compared. Deterministic, no AI.
 */
import { f4 } from './fluid';

export const BANDIT_LIMITS = { maxArms: 5, maxRewards: 20, maxRounds: 60 } as const;

export type BanditRule = 'ucb' | 'greedy' | 'etc';

export interface BanditInput {
  arms: { name: string; rewards: number[] }[];
  rounds: number;
  /** Weight of the bonus; the classic UCB1 has √2. */
  c: number;
  /** Tries of each arm before explore-then-commit decides. */
  explore: number;
  rule: BanditRule;
}

export interface BanditRound {
  round: number;
  arm: number;
  reward: number;
  /** Before the choice: tries, mean and bonus of every arm. No mean before the first try. */
  arms: { n: number; mean: number | null; bonus: number | null; score: number | null }[];
  note: string;
}

export interface BanditRun {
  rule: BanditRule;
  rounds: BanditRound[];
  total: number;
  pulls: number[];
  /** What always playing the arm with the best long-run mean would bring on average, minus the average for the arms played. */
  regret: number;
}

export interface BanditResult {
  input: BanditInput;
  means: number[];
  best: number;
  run: BanditRun;
  all: BanditRun[];
  lines: string[];
  answer: string;
}

export const BANDIT_RULE_NAME: Record<BanditRule, string> = { ucb: 'UCB1', greedy: 'Greedy', etc: 'Explore, then commit' };

const number = (s: string) => (/^[-−–]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s.replace(/[−–]/g, '-')) : NaN);

export function parseBandit(f: { arms: string; rounds: string; c: string; explore: string; rule: BanditRule }): { values?: BanditInput; error?: string } {
  const rows = f.arms.split('\n').map((x) => x.trim()).filter(Boolean);
  if (rows.length < 2 || rows.length > BANDIT_LIMITS.maxArms) return { error: `Type from 2 to ${BANDIT_LIMITS.maxArms} machines, one on each line, such as A: 1 0 1.` };
  const arms: BanditInput['arms'] = [];
  for (const row of rows) {
    const m = /^([A-Za-z0-9]{1,8})\s*:\s*(.*)$/.exec(row);
    if (!m) return { error: `"${row.slice(0, 16)}" has no name. Begin with a short name and a colon, such as A:.` };
    if (arms.some((a) => a.name === m[1])) return { error: `Machine ${m[1]} is there twice.` };
    const rewards = m[2]!.split(/[\s,;]+/).filter(Boolean).map(number);
    if (!rewards.length || rewards.length > BANDIT_LIMITS.maxRewards) return { error: `Machine ${m[1]}: type from 1 to ${BANDIT_LIMITS.maxRewards} rewards.` };
    if (rewards.some((v) => !(v >= 0 && v <= 1))) return { error: `Machine ${m[1]}: every reward must be a number from 0 to 1.` };
    arms.push({ name: m[1]!, rewards });
  }
  const [rounds, c, explore] = [number(f.rounds.trim()), number(f.c.trim()), number(f.explore.trim())];
  if (!(Number.isInteger(rounds) && rounds >= arms.length && rounds <= BANDIT_LIMITS.maxRounds)) return { error: `The number of rounds must be a whole number from ${arms.length} to ${BANDIT_LIMITS.maxRounds}.` };
  if (!(c >= 0 && c <= 5)) return { error: 'The weight c must be from 0 to 5.' };
  if (!(Number.isInteger(explore) && explore >= 1 && explore <= 10)) return { error: 'The tries of each machine must be a whole number from 1 to 10.' };
  return { values: { arms, rounds, c, explore, rule: f.rule } };
}

export const ucbBonus = (c: number, played: number, n: number): number => c * Math.sqrt(Math.log(played) / n);

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

export function playBandit(input: BanditInput, rule: BanditRule): BanditRun {
  const { arms, c, explore } = input;
  const n = arms.map(() => 0);
  const sum = arms.map(() => 0);
  const rounds: BanditRound[] = [];
  const means = arms.map((a) => mean(a.rewards));
  let total = 0;
  // The largest value; of equal ones the first in the list.
  const first = (v: number[]) => v.reduce((b, x, i) => (x > v[b]! + 1e-12 ? i : b), 0);
  let chosen = -1;
  for (let k = 0; k < input.rounds; k++) {
    const state = arms.map((_, i) => {
      const m = n[i] ? sum[i]! / n[i]! : null;
      const bonus = m === null || rule !== 'ucb' ? null : ucbBonus(c, k, n[i]!);
      return { n: n[i]!, mean: m, bonus, score: m === null ? null : m + (bonus ?? 0) };
    });
    const fresh = n.indexOf(0);
    let arm: number;
    let note: string;
    if (rule === 'etc' && k < explore * arms.length) {
      arm = k % arms.length;
      note = `still trying every machine ${explore === 1 ? 'once' : `${explore} times`}`;
    } else if (rule === 'etc') {
      if (chosen < 0) chosen = first(state.map((s) => s.mean!));
      arm = chosen;
      note = `the tries are over, and ${arms[arm]!.name} had the best mean`;
    } else if (fresh >= 0) {
      arm = fresh;
      note = 'it has not been tried yet';
    } else {
      arm = first(state.map((s) => s.score!));
      const s = state[arm]!;
      note = rule === 'ucb' ? `the largest score: ${f4(s.mean!)} + ${f4(s.bonus!)} = ${f4(s.score!)}` : `the best mean so far: ${f4(s.mean!)}`;
    }
    // Each machine pays its typed rewards in order and then begins again.
    const reward = arms[arm]!.rewards[n[arm]! % arms[arm]!.rewards.length]!;
    rounds.push({ round: k + 1, arm, reward, arms: state, note: `Round ${k + 1}: play ${arms[arm]!.name} (${note}). It pays ${f4(reward)}.` });
    n[arm]!++;
    sum[arm]! += reward;
    total += reward;
  }
  const top = Math.max(...means);
  return { rule, rounds, total, pulls: n, regret: n.reduce((a, k, i) => a + k * (top - means[i]!), 0) };
}

export function solveBandit(input: BanditInput): BanditResult {
  const { arms, rule } = input;
  const all = (['ucb', 'greedy', 'etc'] as const).map((x) => playBandit(input, x));
  const run = all.find((x) => x.rule === rule)!;
  const means = arms.map((a) => mean(a.rewards));
  const top = Math.max(...means);
  const best = means.findIndex((m) => m > top - 1e-12);
  const times = (k: number) => `${k} time${k === 1 ? '' : 's'}`;
  const lines = [
    `Long-run mean of each machine: ${arms.map((a, i) => `${a.name} ${f4(means[i]!)}`).join(', ')}. The player does not know this.`,
    `${BANDIT_RULE_NAME[rule]} played ${arms.map((a, i) => `${a.name} ${times(run.pulls[i]!)}`).join(', ')}.`,
    `Regret: ${arms.map((_, i) => `${run.pulls[i]} × ${f4(top - means[i]!)}`).join(' + ')} = ${f4(run.regret)}.`,
  ];
  const answer = `${BANDIT_RULE_NAME[rule]} wins ${f4(run.total)} in ${input.rounds} rounds. It plays the best machine, ${arms[best]!.name}, ${times(run.pulls[best]!)}; its regret is ${f4(run.regret)}.`;
  return { input, means, best, run, all, lines, answer };
}
