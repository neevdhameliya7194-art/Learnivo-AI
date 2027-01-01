/**
 * Peukert's law for a lead–acid battery: t = H·(C ÷ (I·H))^k. The rating C holds only at the rated
 * current C/H; a larger current gets less charge out. Deterministic, no AI.
 */

export interface PeukertInput {
  /** Rated capacity of one battery in Ah. */
  capacity: number;
  /** Hours of the rating. */
  hours: number;
  /** Load current in A. */
  current: number;
  k: number;
  /** Equal batteries in parallel. */
  count: number;
}

export interface PeukertResult {
  input: PeukertInput;
  /** Current at which the rating holds, for one battery. */
  rated: number;
  each: number;
  time: number;
  simple: number;
  /** Charge delivered by all batteries, in Ah. */
  delivered: number;
  /** delivered ÷ total rated capacity */
  share: number;
  /** The load on each battery is below the rated current. */
  gentle: boolean;
  answer: string;
}

export const PEUKERT_EXAMPLES: { label: string; capacity: string; hours: string; current: string; k: string; count: string }[] = [
  { label: 'Home inverter', capacity: '150', hours: '20', current: '50', k: '1.2', count: '1' },
  { label: 'Two in parallel', capacity: '150', hours: '20', current: '50', k: '1.2', count: '2' },
  { label: 'Lithium', capacity: '100', hours: '20', current: '50', k: '1.05', count: '1' },
];

export function fmtPeukert(v: number): string {
  return String(Number(v.toPrecision(4)));
}

/** 2.5 → "2 h 30 min" */
export function peukertClock(hours: number): string {
  const min = Math.round(hours * 60);
  if (min < 1) return 'under 1 min';
  if (min < 60) return `${min} min`;
  return min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`;
}

export function peukertTime(capacity: number, hours: number, current: number, k: number): number {
  return hours * (capacity / (current * hours)) ** k;
}

export function parsePeukert(t: { capacity: string; hours: string; current: string; k: string; count: string }): { values?: PeukertInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [capacity, hours, current, k, count] = [n(t.capacity), n(t.hours), n(t.current), n(t.k), n(t.count)];
  if (!(capacity >= 1 && capacity <= 2000)) return { error: 'The rated capacity is from 1 to 2000 Ah.' };
  if (!(hours >= 1 && hours <= 100)) return { error: 'The rating is for 1 to 100 hours. Most lead–acid batteries use 10 or 20.' };
  if (!(k >= 1 && k <= 1.6)) return { error: 'Peukert’s exponent is from 1 to 1.6.' };
  if (!(Number.isInteger(count) && count >= 1 && count <= 10)) return { error: 'The number of batteries is a whole number from 1 to 10.' };
  if (!(current > 0 && current / count <= 3 * capacity)) return { error: `The current must be above 0 and at most ${fmtPeukert(3 * capacity * count)} A here.` };
  if (current / count < capacity / hours / 5) return { error: `Use at least ${fmtPeukert((capacity * count) / hours / 5)} A. The law does not hold for a tiny load.` };
  return { values: { capacity, hours, current, k, count } };
}

export function solvePeukert(input: PeukertInput): PeukertResult {
  const { capacity, hours, current, k, count } = input;
  const each = current / count;
  const time = peukertTime(capacity, hours, each, k);
  const simple = capacity / each;
  const delivered = current * time;
  const rated = capacity / hours;
  const [a, b] = [peukertClock(time), peukertClock(simple)];
  const tail = a === b ? 'Dividing Ah by A gives the same here.' : `Dividing Ah by A would say ${b}.`;
  return { input, rated, each, time, simple, delivered, share: delivered / (capacity * count), gentle: each < rated - 1e-9, answer: `The load runs for about ${a}. ${tail}` };
}
