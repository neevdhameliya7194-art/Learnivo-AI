/**
 * The coupon collector: n equally likely coupons, one in each packet. Expected number of packets
 * n·Hₙ, its spread, the exact chance of being finished after t packets, and one repeatable run of
 * opening packets. Deterministic (seeded), no AI.
 */
import { showPlate } from './plateflow';

export const COUPON_LIMITS = { maxN: 60 } as const;

export interface CouponInput {
  /** Different coupons, those already in hand, and how many different ones to stop at. */
  n: number;
  have: number;
  goal: number;
  /** Packets the student plans to buy. */
  t: number;
  /** Wanted chance of finishing, 0 to 1. */
  target: number;
  seed: number;
}

export interface CouponStage {
  /** Different coupons in hand while waiting for the next new one. */
  have: number;
  chance: number;
  wait: number;
}

export interface CouponResult {
  input: CouponInput;
  stages: CouponStage[];
  mean: number;
  sd: number;
  /** done[t] is the chance of having the goal after t packets. */
  done: number[];
  /** Chance after the planned t packets. */
  chance: number;
  /** Fewest packets that reach the target chance. */
  need: number;
  /** One run: the coupon in each packet, 1 to n, until the goal is met. */
  run: { coupon: number; fresh: boolean; have: number }[];
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const pct = (x: number) => `${s4(x * 100)}%`;

export function parseCoupon(f: { n: string; have: string; goal: string; t: string; target: string; seed: string }): { values?: CouponInput; error?: string } {
  const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const [n, have, goal, t, seed] = [whole(f.n), whole(f.have), whole(f.goal), whole(f.t), whole(f.seed)];
  if (!(n >= 2 && n <= COUPON_LIMITS.maxN)) return { error: `The number of different coupons must be 2 to ${COUPON_LIMITS.maxN}.` };
  if (!(goal >= 1 && goal <= n)) return { error: `The goal must be 1 to ${n} different coupons.` };
  if (!(have >= 0 && have < goal)) return { error: `The number already in hand must be 0 to ${goal - 1}, below the goal.` };
  if (!(t >= 1 && t <= 2000)) return { error: 'The number of packets must be 1 to 2000.' };
  const target = Number(f.target.trim() || NaN);
  if (!(target >= 1 && target <= 99.9)) return { error: 'The wanted chance must be 1 to 99.9 percent.' };
  if (!(seed >= 1 && seed <= 9999)) return { error: 'The run number must be 1 to 9999.' };
  return { values: { n, have, goal, t, target: target / 100, seed } };
}

export function solveCoupon(input: CouponInput): CouponResult {
  const { n, have, goal, t, target, seed } = input;
  const stages: CouponStage[] = [];
  for (let i = have; i < goal; i++) stages.push({ have: i, chance: (n - i) / n, wait: n / (n - i) });
  const mean = stages.reduce((a, s) => a + s.wait, 0);
  const sd = Math.sqrt(stages.reduce((a, s) => a + (1 - s.chance) / s.chance ** 2, 0));
  // Chance of each number of different coupons, one packet at a time; the goal is absorbing.
  let at: number[] = Array.from({ length: goal + 1 }, (_, i) => (i === have ? 1 : 0));
  const done = [at[goal]!];
  let need = -1;
  while (need < 0 || done.length <= Math.max(t, Math.ceil(mean + 6 * sd), 5)) {
    const next = at.map((p, i) => (i === goal ? p : (p * i) / n) + (i > 0 ? (at[i - 1]! * (n - i + 1)) / n : 0));
    at = next;
    done.push(Math.min(1, at[goal]!));
    if (need < 0 && at[goal]! >= target) need = done.length - 1;
  }
  const chance = done[t]!;
  // Park–Miller generator, so the same run number always gives the same packets.
  let state = (seed * 48271) % 2147483647;
  const seen = new Set(Array.from({ length: have }, (_, i) => i + 1));
  const run: CouponResult['run'] = [];
  while (seen.size < goal) {
    state = (state * 48271) % 2147483647;
    const coupon = 1 + Math.floor((state / 2147483647) * n);
    const fresh = !seen.has(coupon);
    seen.add(coupon);
    run.push({ coupon, fresh, have: seen.size });
  }
  const [first, last] = [stages[0]!, stages.at(-1)!];
  const full = goal === n;
  const lines = [
    `With i different coupons in hand, a packet holds a new one with chance (n − i)/n, so the wait is n/(n − i) packets on average.`,
    stages.length === 1 ? `Only one more is needed: ${n}/${n - last.have} = ${s4(last.wait)} ${last.wait === 1 ? 'packet' : 'packets'} on average.` : `The next new one takes ${s4(first.wait)} ${first.wait === 1 ? 'packet' : 'packets'} on average, the final one ${s4(last.wait)}.`,
    `Adding the waits: ${stages.length <= 5 ? stages.map((s) => `${n}/${n - s.have}`).join(' + ') : `${n}/${n - first.have} + ${n}/${n - first.have - 1} + … + ${n}/${n - last.have}`} = ${s4(mean)}.${have === 0 && full ? ` That is n·Hₙ = ${n} × ${s4(mean / n)}.` : ''}`,
    `The waits are independent, so their variances (1 − p)/p² add up to ${s4(sd * sd)}. Standard deviation ${s4(sd)}.`,
    `After ${t} ${t === 1 ? 'packet' : 'packets'}, the chance of being finished is ${pct(chance)}.`,
    `For a chance of at least ${pct(target)}, plan on ${need} ${need === 1 ? 'packet' : 'packets'}.`,
  ];
  return {
    input,
    stages,
    mean,
    sd,
    done,
    chance,
    need,
    run,
    lines,
    answer: `${full ? `All ${n} coupons` : `${goal} different coupons out of ${n}`} take ${s4(mean)} packets on average${have ? `, with ${have} already in hand` : ''}. After ${t}, the chance of being finished is ${pct(chance)}.`,
  };
}
