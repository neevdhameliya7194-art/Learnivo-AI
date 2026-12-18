/**
 * Dining philosophers. N philosophers sit round a table with one fork between each pair: Pi has
 * fork Fi on its left and F(i+1) (F1 for the last one) on its right. Each step lets one
 * philosopher try its next action:
 *   holding no fork  → pick up its first fork, if free (and, with a waiter, if fewer than N − 1
 *                      philosophers already hold forks);
 *   holding one fork → pick up its second fork, if free (then it is eating);
 *   holding both     → finish eating and put both down (one meal).
 * Strategies choose the first fork: naive (left first, can deadlock), ordered (lower-numbered fork
 * first, resource ordering), odd–even (odd philosophers left first, even ones right first) and
 * waiter (left first, at most N − 1 at the table). After each step it checks for deadlock: no
 * philosopher can do anything, which shows as a cycle in the wait-for graph. Deterministic, no AI.
 */

export const PHILOSOPHER_LIMITS = { minN: 2, maxN: 8, maxSteps: 60 } as const;

export type PhilStrategy = 'naive' | 'ordered' | 'oddeven' | 'waiter';

export interface PhilInput {
  n: number;
  strategy: PhilStrategy;
  /** 1-based philosopher numbers in the order they act. */
  steps: number[];
}

export interface PhilRow {
  step: number;
  who: number;
  /** holder[f − 1] = philosopher holding fork f, or 0 when it is on the table. */
  holder: number[];
  /** meals[p − 1] = meals finished by philosopher p so far. */
  meals: number[];
  /** waits[p − 1] = the fork p is waiting for after its last failed try, or 0. */
  waits: number[];
  note: string;
  deadlock: boolean;
}

export interface PhilResult {
  input: PhilInput;
  rows: PhilRow[];
  /** First step after which nobody can move, or null. */
  deadlockStep: number | null;
  /** The wait-for cycle at that step, as philosopher numbers (first repeated at the end). */
  cycle: number[];
  meals: number;
  answer: string;
}

export const PHIL_STRATEGY_LABEL: Record<PhilStrategy, string> = {
  naive: 'Left fork first',
  ordered: 'Lower-numbered fork first',
  oddeven: 'Odd left, even right',
  waiter: 'Waiter allows N − 1',
};

/** Left and right fork numbers of philosopher p. */
export function philForks(n: number, p: number): [number, number] {
  return [p, (p % n) + 1];
}

/** The fork p picks up first and second under a strategy. */
export function philOrder(n: number, strategy: PhilStrategy, p: number): [number, number] {
  const [l, r] = philForks(n, p);
  if (strategy === 'ordered') return [Math.min(l, r), Math.max(l, r)];
  if (strategy === 'oddeven') return p % 2 === 1 ? [l, r] : [r, l];
  return [l, r];
}

export function parsePhilosophers(nText: string, strategy: PhilStrategy, stepsText: string): { values?: PhilInput; error?: string } {
  const n = Number(nText.trim());
  const L = PHILOSOPHER_LIMITS;
  if (!Number.isInteger(n) || n < L.minN || n > L.maxN) return { error: `Seat ${L.minN} to ${L.maxN} philosophers (a whole number).` };
  const words = stepsText
    .split(/[\s,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!words.length) return { error: 'Type the order the philosophers act in, such as P1 P2 P3.' };
  if (words.length > L.maxSteps) return { error: `Use at most ${L.maxSteps} steps.` };
  const steps: number[] = [];
  for (const w of words) {
    const m = /^P?(\d{1,2})$/.exec(w);
    const p = m ? Number(m[1]) : NaN;
    if (!m || p < 1 || p > n) return { error: `"${w}" is not one of the philosophers P1 to P${n}.` };
    steps.push(p);
  }
  return { values: { n, strategy, steps } };
}

export function solvePhilosophers(input: PhilInput): PhilResult {
  const { n, strategy, steps } = input;
  const holder = Array<number>(n).fill(0);
  const meals = Array<number>(n).fill(0);
  const waits = Array<number>(n).fill(0);
  const held = (p: number) => holder.filter((h) => h === p).length;
  const seated = () => new Set(holder.filter(Boolean)).size;
  /** Why p cannot act now, or null if it can. */
  const blockedBy = (p: number): { fork: number; by: number } | 'waiter' | null => {
    const [a, b] = philOrder(n, strategy, p);
    const h = held(p);
    if (h === 2) return null;
    if (h === 1) return holder[b - 1] ? { fork: b, by: holder[b - 1]! } : null;
    if (holder[a - 1]) return { fork: a, by: holder[a - 1]! };
    if (strategy === 'waiter' && seated() >= n - 1) return 'waiter';
    return null;
  };
  const rows: PhilRow[] = [];
  let deadlockStep: number | null = null;
  let cycle: number[] = [];
  for (const [i, p] of steps.entries()) {
    const [a, b] = philOrder(n, strategy, p);
    const h = held(p);
    const block = blockedBy(p);
    let note: string;
    if (h === 2) {
      holder[a - 1] = 0;
      holder[b - 1] = 0;
      meals[p - 1]!++;
      note = `P${p} finishes eating and puts down F${a} and F${b} (meal ${meals[p - 1]}).`;
    } else if (block === 'waiter') {
      waits[p - 1] = a;
      note = `P${p} asks for a seat, but ${n - 1} philosophers already hold forks, so the waiter says wait.`;
    } else if (block) {
      waits[p - 1] = block.fork;
      note = `P${p} wants F${block.fork}, but P${block.by} holds it, so P${p} waits${h === 1 ? `, still holding F${a}` : ''}.`;
    } else if (h === 1) {
      holder[b - 1] = p;
      waits[p - 1] = 0;
      note = `P${p} picks up F${b}, its second fork, and eats.`;
    } else {
      holder[a - 1] = p;
      waits[p - 1] = 0;
      note = `P${p} picks up F${a}, its ${a === p ? 'left' : 'right'} fork.`;
    }
    const stuck = Array.from({ length: n }, (_, q) => blockedBy(q + 1)).every((x) => x !== null);
    if (stuck && deadlockStep === null) {
      deadlockStep = i + 1;
      // Follow "waits for a fork held by" from P1 until a philosopher repeats.
      const seen: number[] = [];
      let q = 1;
      while (!seen.includes(q)) {
        seen.push(q);
        const x = blockedBy(q);
        q = x && x !== 'waiter' ? x.by : q;
        if (x === 'waiter' || !x) break;
      }
      cycle = [...seen.slice(seen.indexOf(q)), q];
      note += ' Deadlock: no philosopher can do anything now.';
    }
    rows.push({ step: i + 1, who: p, holder: holder.slice(), meals: meals.slice(), waits: waits.slice(), note, deadlock: deadlockStep !== null });
  }
  const total = meals.reduce((s, x) => s + x, 0);
  const mealText = `${total} meal${total === 1 ? '' : 's'} eaten`;
  const answer =
    deadlockStep !== null
      ? `Deadlock after step ${deadlockStep}: ${cycle.slice(0, -1).map((q) => `P${q}`).join(', ')} each hold one fork and wait for the next one's, a cycle ${cycle.map((q) => `P${q}`).join(' → ')}. ${mealText} before it.`
      : `No deadlock in these ${steps.length} steps; ${mealText} (${meals.map((m, q) => `P${q + 1} ${m}`).join(', ')}).`;
  return { input, rows, deadlockStep, cycle, meals: total, answer };
}
