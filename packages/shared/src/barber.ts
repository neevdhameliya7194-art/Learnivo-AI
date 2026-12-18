/**
 * The sleeping barber problem as a timed simulation. One barber, one barber chair and N waiting
 * chairs. Customers C1, C2… arrive at given times, each wanting a haircut of a given length.
 *   an arriving customer wakes a sleeping barber and is served at once;
 *   if the barber is busy, the customer sits in a free waiting chair (FIFO) or, with none free, leaves;
 *   when a haircut ends, the barber takes the next waiting customer, or sleeps if there is none.
 * When a haircut ends at the same moment a customer arrives, the haircut ends first (its waiting
 * chair is freed before the newcomer looks). Customers with equal arrival times come in list order.
 * The semaphore solution keeps customers = number waiting, barber = 0/1 and a mutex for the count.
 * Times are whole minutes. Deterministic, no AI.
 */

export const BARBER_LIMITS = { maxChairs: 10, maxCustomers: 16, maxTime: 1000, maxCut: 100 } as const;

export interface BarberCustomer {
  name: string;
  arrive: number;
  cut: number;
}

export interface BarberInput {
  chairs: number;
  customers: BarberCustomer[];
}

export interface BarberEvent {
  time: number;
  kind: 'arrive' | 'finish';
  who: string;
  /** Who is in the barber chair after the event (null = barber asleep). */
  inChair: string | null;
  waiting: string[];
  note: string;
}

export interface BarberOutcome {
  name: string;
  arrive: number;
  cut: number;
  served: boolean;
  start: number | null;
  finish: number | null;
  wait: number | null;
}

export interface BarberResult {
  input: BarberInput;
  events: BarberEvent[];
  outcomes: BarberOutcome[];
  served: number;
  turnedAway: string[];
  avgWait: number;
  maxWaiting: number;
  /** Time from the first arrival to the last finish, and how much of it the barber slept. */
  span: number;
  asleep: number;
  answer: string;
}

export function fmtBarber(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseBarber(chairsText: string, customersText: string): { values?: BarberInput; error?: string } {
  const L = BARBER_LIMITS;
  const t = chairsText.trim();
  const chairs = /^\d+$/.test(t) ? Number(t) : NaN;
  if (!Number.isInteger(chairs) || chairs < 0 || chairs > L.maxChairs) return { error: `The number of waiting chairs is a whole number from 0 to ${L.maxChairs}.` };
  const tokens = customersText.split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) return { error: 'Type each customer as arrival/haircut minutes, such as 0/5 2/4 3/6.' };
  if (tokens.length > L.maxCustomers) return { error: `Use at most ${L.maxCustomers} customers.` };
  const customers: BarberCustomer[] = [];
  for (const [i, tok] of tokens.entries()) {
    const m = /^(\d+)\/(\d+)$/.exec(tok);
    if (!m) return { error: `"${tok}" is not arrival/haircut, such as 3/5 (arrives at minute 3, needs 5 minutes).` };
    const arrive = Number(m[1]);
    const cut = Number(m[2]);
    if (arrive > L.maxTime) return { error: `Arrival times are at most ${L.maxTime} minutes.` };
    if (cut < 1 || cut > L.maxCut) return { error: `A haircut takes 1 to ${L.maxCut} minutes.` };
    customers.push({ name: `C${i + 1}`, arrive, cut });
  }
  for (let i = 1; i < customers.length; i++) {
    if (customers[i]!.arrive < customers[i - 1]!.arrive) return { error: `List customers in the order they arrive: ${customers[i]!.name} arrives before ${customers[i - 1]!.name}.` };
  }
  return { values: { chairs, customers } };
}

export function solveBarber(input: BarberInput): BarberResult {
  const f = fmtBarber;
  const { chairs, customers } = input;
  const outcomes: BarberOutcome[] = customers.map((c) => ({ ...c, served: false, start: null, finish: null, wait: null }));
  const byName = new Map(outcomes.map((o) => [o.name, o]));
  const events: BarberEvent[] = [];
  const waiting: string[] = [];
  let inChair: string | null = null;
  let finishAt = Infinity;
  let maxWaiting = 0;
  let asleep = 0;
  let sleepSince = customers.length ? customers[0]!.arrive : 0;
  const start = (name: string, t: number) => {
    const o = byName.get(name)!;
    o.served = true;
    o.start = t;
    o.finish = t + o.cut;
    o.wait = t - o.arrive;
    inChair = name;
    finishAt = o.finish;
  };
  let next = 0;
  while (next < customers.length || inChair !== null) {
    const arrival = next < customers.length ? customers[next]!.arrive : Infinity;
    if (inChair !== null && finishAt <= arrival) {
      const t = finishAt;
      const done = inChair;
      inChair = null;
      finishAt = Infinity;
      let note: string;
      if (waiting.length) {
        const nxt = waiting.shift()!;
        start(nxt, t);
        note = `${done} is done. The barber calls ${nxt} from the waiting chairs (waited ${f(byName.get(nxt)!.wait!)} min); the haircut ends at ${f(byName.get(nxt)!.finish!)}.`;
      } else {
        sleepSince = t;
        note = `${done} is done. Nobody is waiting, so the barber goes to sleep.`;
      }
      events.push({ time: t, kind: 'finish', who: done, inChair, waiting: [...waiting], note });
      continue;
    }
    const c = customers[next++]!;
    let note: string;
    if (inChair === null) {
      asleep += c.arrive - sleepSince;
      start(c.name, c.arrive);
      note = `${c.name} arrives and finds the barber asleep, wakes the barber and sits straight in the barber chair; done at ${f(c.arrive + c.cut)}.`;
    } else if (waiting.length < chairs) {
      waiting.push(c.name);
      maxWaiting = Math.max(maxWaiting, waiting.length);
      note = `${c.name} arrives; the barber is busy with ${inChair}, so ${c.name} takes waiting chair ${waiting.length} of ${chairs}.`;
    } else {
      note = chairs === 0 ? `${c.name} arrives; the barber is busy and there are no waiting chairs, so ${c.name} leaves.` : chairs === 1 ? `${c.name} arrives; the only waiting chair is taken, so ${c.name} leaves without a haircut.` : `${c.name} arrives; all ${chairs} waiting chairs are taken, so ${c.name} leaves without a haircut.`;
    }
    events.push({ time: c.arrive, kind: 'arrive', who: c.name, inChair, waiting: [...waiting], note });
  }
  const servedList = outcomes.filter((o) => o.served);
  const turnedAway = outcomes.filter((o) => !o.served).map((o) => o.name);
  const avgWait = servedList.length ? servedList.reduce((s, o) => s + o.wait!, 0) / servedList.length : 0;
  const first = customers.length ? customers[0]!.arrive : 0;
  const lastFinish = Math.max(first, ...servedList.map((o) => o.finish!));
  const span = lastFinish - first;
  const answer =
    `${servedList.length} of ${customers.length} customer${customers.length === 1 ? '' : 's'} served` +
    (turnedAway.length ? `; ${turnedAway.join(', ')} left without a haircut` : '; nobody was turned away') +
    `. Average wait ${f(avgWait)} min, at most ${maxWaiting} waiting at once. The last haircut ends at ${f(lastFinish)}; the barber slept ${f(asleep)} of those ${f(span)} minutes.`;
  return { input, events, outcomes, served: servedList.length, turnedAway, avgWait, maxWaiting, span, asleep, answer };
}
