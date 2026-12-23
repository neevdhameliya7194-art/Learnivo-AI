/**
 * Random early detection (RED) in a router queue, after Floyd and Jacobson (1993).
 * At every arrival: avg ← (1 − w)·avg + w·q.
 *  avg < min: accept, count ← −1.   avg ≥ max: drop, count ← 0.
 *  between: count ← count + 1, p_b = max_p·(avg − min)/(max − min), p_a = p_b/(1 − count·p_b);
 *  drop when the random number is less than p_a, then count ← 0.
 * Queue lengths and random numbers are typed, so a run can be repeated. Deterministic, no AI.
 */

export const RED_LIMITS = { arrivals: 40, queue: 1000 } as const;

export interface RedInput {
  queue: number[];
  random: number[];
  /** Weight of the newest queue length. */
  weight: number;
  min: number;
  max: number;
  maxP: number;
  /** Average before the first arrival. */
  start: number;
}

export type RedZone = 'low' | 'between' | 'high';

export interface RedStep {
  q: number;
  avg: number;
  zone: RedZone;
  /** Packets since the last drop, as used in p_a; −1 below the lower threshold. */
  count: number;
  pb: number;
  pa: number;
  random: number;
  drop: boolean;
  note: string;
}

export interface RedResult {
  input: RedInput;
  steps: RedStep[];
  /** Numbers of the dropped packets, from 1. */
  early: number[];
  forced: number[];
  answer: string;
}

const four = (v: number) => String(Number(v.toPrecision(4)) + 0);
const list = (a: (string | number)[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

export function redChance(avg: number, min: number, max: number, maxP: number, count: number): { pb: number; pa: number } {
  const pb = (maxP * (avg - min)) / (max - min);
  const rest = 1 - count * pb;
  return { pb, pa: rest <= pb ? 1 : pb / rest };
}

export function solveRed(input: RedInput): RedResult {
  const { queue, random, weight, min, max, maxP } = input;
  let avg = input.start;
  let count = -1;
  const steps = queue.map((q, i): RedStep => {
    const old = avg;
    avg = (1 - weight) * old + weight * q;
    const u = random[i % random.length]!;
    const lead = `Packet ${i + 1} finds ${q} in the queue. Average: ${four(1 - weight)} × ${four(old)} + ${four(weight)} × ${q} = ${four(avg)}.`;
    if (avg < min) {
      count = -1;
      return { q, avg, zone: 'low', count, pb: 0, pa: 0, random: u, drop: false, note: `${lead} That is below ${min}: accept.` };
    }
    if (avg >= max) {
      count = 0;
      return { q, avg, zone: 'high', count, pb: 1, pa: 1, random: u, drop: true, note: `${lead} That is ${max} or more: drop every packet.` };
    }
    count++;
    const used = count;
    const { pb, pa } = redChance(avg, min, max, maxP, used);
    const drop = u < pa;
    if (drop) count = 0;
    return { q, avg, zone: 'between', count: used, pb, pa, random: u, drop, note: `${lead} Between the thresholds: p_b = ${four(pb)}, count = ${used}, p_a = ${four(pa)}. Random number ${u} is ${drop ? 'less: drop' : 'not less: accept'}.` };
  });
  const pick = (zone: RedZone) => steps.flatMap((s, i) => (s.drop && s.zone === zone ? [i + 1] : []));
  const early = pick('between');
  const forced = pick('high');
  const n = queue.length;
  const parts = [
    ...(early.length ? [`${early.length} early (packet${early.length === 1 ? '' : 's'} ${list(early)})`] : []),
    ...(forced.length ? [`${forced.length} because the average reached ${max} (packet${forced.length === 1 ? '' : 's'} ${list(forced)})`] : []),
  ];
  const total = early.length + forced.length;
  const answer = total ? `${total} of ${n} packets dropped: ${parts.join(', and ')}.` : `None of the ${n} packets is dropped.`;
  return { input, steps, early, forced, answer: `${answer} The average queue ends at ${four(avg)}.` };
}

export function parseRed(t: { queue: string; random: string; weight: string; min: string; max: string; maxP: string; start: string }): { values?: RedInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const many = (s: string) => s.split(/[\s,;]+/).filter(Boolean).map(num);
  const queue = many(t.queue);
  if (!queue.length) return { error: 'Type the queue length that each packet finds, such as 2 4 6.' };
  if (queue.length > RED_LIMITS.arrivals) return { error: `Use at most ${RED_LIMITS.arrivals} packets.` };
  if (queue.some((v) => !Number.isInteger(v) || v > RED_LIMITS.queue)) return { error: `Queue lengths must be whole numbers from 0 to ${RED_LIMITS.queue}.` };
  const random = many(t.random);
  if (!random.length) return { error: 'Type at least one random number, such as 0.3.' };
  if (random.length > RED_LIMITS.arrivals) return { error: `Use at most ${RED_LIMITS.arrivals} random numbers.` };
  if (random.some((v) => !(v >= 0 && v < 1))) return { error: 'Random numbers must be from 0 up to, but not including, 1.' };
  const weight = num(t.weight);
  if (!(weight > 0 && weight <= 1)) return { error: 'The weight w must be more than 0 and at most 1.' };
  const min = num(t.min);
  const max = num(t.max);
  if (!(min > 0) || !(max <= RED_LIMITS.queue) || !(max > min)) return { error: `The thresholds need 0 < min < max ≤ ${RED_LIMITS.queue}.` };
  const maxP = num(t.maxP);
  if (!(maxP > 0 && maxP <= 1)) return { error: 'The largest chance max_p must be more than 0 and at most 1.' };
  const start = num(t.start);
  if (!(start <= RED_LIMITS.queue)) return { error: `The average at the start must be 0 to ${RED_LIMITS.queue}.` };
  return { values: { queue, random, weight, min, max, maxP, start } };
}
