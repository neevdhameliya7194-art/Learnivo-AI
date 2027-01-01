import { describe, expect, it } from 'vitest';
import { parseBarber, solveBarber, type BarberInput } from '../src/barber';

const run = (...a: Parameters<typeof parseBarber>) => {
  const p = parseBarber(...a);
  if (!p.values) throw new Error(p.error);
  return solveBarber(p.values);
};

/** Independent minute-by-minute simulation: at each minute, a finishing haircut first, then arrivals in order. */
function minuteSim(input: BarberInput) {
  const res = new Map<string, { start: number; finish: number } | null>();
  const queue: { name: string; cut: number }[] = [];
  let current: { name: string; end: number } | null = null;
  let asleep = 0;
  const first = input.customers[0]!.arrive;
  const lastArrival = input.customers[input.customers.length - 1]!.arrive;
  for (let t = first; t <= lastArrival + 2000; t++) {
    if (current && current.end === t) {
      current = null;
      const nxt = queue.shift();
      if (nxt) {
        current = { name: nxt.name, end: t + nxt.cut };
        res.set(nxt.name, { start: t, finish: t + nxt.cut });
      }
    }
    for (const c of input.customers.filter((x) => x.arrive === t)) {
      if (!current) {
        current = { name: c.name, end: t + c.cut };
        res.set(c.name, { start: t, finish: t + c.cut });
      } else if (queue.length < input.chairs) queue.push({ name: c.name, cut: c.cut });
      else res.set(c.name, null);
    }
    if (!current && t > lastArrival) break;
    // a minute [t, t+1) is asleep when nobody is in the chair and someone still comes later
    if (!current && t < lastArrival) asleep++;
  }
  return { res, asleep };
}

describe('Sleeping barber', () => {
  it('serves, seats and turns away customers in a busy shop', () => {
    const r = run('2', '0/5 1/4 2/3 3/2 6/4 20/3');
    expect(r.outcomes.map((o) => [o.name, o.served, o.start, o.finish, o.wait])).toEqual([
      ['C1', true, 0, 5, 0],
      ['C2', true, 5, 9, 4],
      ['C3', true, 9, 12, 7],
      ['C4', false, null, null, null],
      ['C5', true, 12, 16, 6],
      ['C6', true, 20, 23, 0],
    ]);
    expect(r.turnedAway).toEqual(['C4']);
    expect(r.events[3]!.note).toBe('C4 arrives; all 2 waiting chairs are taken, so C4 leaves without a haircut.');
    expect(r.events[0]!.note).toBe('C1 arrives and finds the barber asleep, wakes the barber and sits straight in the barber chair; done at 5.');
    expect(r.answer).toBe('5 of 6 customers served; C4 left without a haircut. Average wait 3.4 min, at most 2 waiting at once. The last haircut ends at 23; the barber slept 4 of those 23 minutes.');
  });

  it('a haircut ending as a customer arrives frees a chair first', () => {
    const r = run('1', '0/3 1/3 3/2');
    // At minute 3 C1 finishes, C2 moves to the barber chair, so C3 finds the waiting chair free.
    expect(r.turnedAway).toEqual([]);
    expect(r.events.map((e) => `${e.time} ${e.kind} ${e.who}`)).toEqual(['0 arrive C1', '1 arrive C2', '3 finish C1', '3 arrive C3', '6 finish C2', '8 finish C3']);
  });

  it('no waiting chairs: anyone who comes while the barber works leaves', () => {
    const r = run('0', '0/4 2/1 4/1');
    expect(r.turnedAway).toEqual(['C2']);
    expect(r.events[1]!.note).toBe('C2 arrives; the barber is busy and there are no waiting chairs, so C2 leaves.');
  });

  it('agrees with a minute-by-minute simulation on random shops', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 12);
      let time = Math.floor(rnd() * 5);
      const parts: string[] = [];
      for (let i = 0; i < n; i++) {
        parts.push(`${time}/${1 + Math.floor(rnd() * 6)}`);
        time += Math.floor(rnd() * 4);
      }
      const chairs = Math.floor(rnd() * 4);
      const r = run(String(chairs), parts.join(' '));
      const sim = minuteSim(r.input);
      for (const o of r.outcomes) {
        const s = sim.res.get(o.name);
        expect(o.served).toBe(!!s);
        if (s) expect([o.start, o.finish]).toEqual([s.start, s.finish]);
      }
      expect(r.asleep).toBe(sim.asleep);
      expect(r.maxWaiting).toBeLessThanOrEqual(chairs);
      for (const e of r.events) expect(e.waiting.length).toBeLessThanOrEqual(chairs);
    }
  });

  it('rejects every kind of mistake with a friendly message', () => {
    expect(parseBarber('11', '0/5').error).toBe('The number of waiting chairs is a whole number from 0 to 10.');
    expect(parseBarber('x', '0/5').error).toContain('waiting chairs');
    expect(parseBarber('2', ' ').error).toBe('Type each customer as arrival/haircut minutes, such as 0/5 2/4 3/6.');
    expect(parseBarber('2', '0/5 3').error).toBe('"3" is not arrival/haircut, such as 3/5 (arrives at minute 3, needs 5 minutes).');
    expect(parseBarber('2', '0/0').error).toBe('A haircut takes 1 to 100 minutes.');
    expect(parseBarber('2', '1001/5').error).toBe('Arrival times are at most 1000 minutes.');
    expect(parseBarber('2', '5/2 3/2').error).toBe('List customers in the order they arrive: C2 arrives before C1.');
    expect(parseBarber('2', Array.from({ length: 17 }, (_, i) => `${i}/1`).join(' ')).error).toBe('Use at most 16 customers.');
  });
});
