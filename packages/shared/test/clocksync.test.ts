import { describe, expect, it } from 'vitest';
import { clockSpan, clockTime, parseClockSync, solveClockSync, type ClockMode } from '../src/clocksync';

const base = { mode: 'cristian' as ClockMode, sent: '1000', server: '5000', received: '1020', minDelay: '', t1: '100', t2: '165', t3: '170', t4: '125', clocks: 'A 3:00\nB 3:25\nC 2:50', limit: '60' };
const run = (f: Partial<typeof base>) => {
  const p = parseClockSync({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveClockSync(p.values);
};
const error = (f: Partial<typeof base>) => parseClockSync({ ...base, ...f }).error;

describe('Clock synchronisation', () => {
  it('Cristian: server time plus half the round trip', () => {
    const r = run({});
    expect([r.delay, r.offset, r.error]).toEqual([20, 3990, 10]);
    expect(r.answer).toBe('Set the client’s clock to 5010 ms, a change of +3990 ms, correct to within ±10 ms.');
    expect(run({ minDelay: '8' }).error).toBe(2);
  });

  it('NTP: offset and delay from four time stamps', () => {
    const r = run({ mode: 'ntp' });
    // ((165 − 100) + (170 − 125)) / 2 = 55 and 25 − 5 = 20
    expect([r.offset, r.delay, r.error]).toEqual([55, 20, 10]);
    expect(r.answer).toBe('The server’s clock is 55 ms ahead of the client’s, correct to within ±10 ms. The network delay is 20 ms.');
    expect(r.lines[2]).toBe('Offset θ = half their sum = (+65 + 45) ÷ 2 = +55 ms.');
    expect(run({ mode: 'ntp', t2: '110', t3: '115' }).answer).toContain('level with the client’s');
  });

  it('Berkeley: the textbook 3:00, 3:25, 2:50 gives 3:05', () => {
    const r = run({ mode: 'berkeley' });
    expect(r.answer).toBe('The clocks agree on 3:05.');
    expect(r.adjust.map((d) => d.change)).toEqual([5, -20, 15]);
    expect(r.lines.at(-1)).toContain('A +5 min, B −20 min, C +15 min.');
  });

  it('Berkeley leaves out a clock that is far off but still corrects it', () => {
    const r = run({ mode: 'berkeley', clocks: 'A 3:00\nB 3:25\nC 2:50\nD 9:00' });
    expect(r.answer).toBe('The clocks agree on 3:05, ignoring D.');
    expect(r.adjust[3]).toMatchObject({ used: false, change: -355 });
    expect(run({ mode: 'berkeley', clocks: 'A 3:00, B 3:01, C 3:01' }).answer).toBe('The clocks agree on 3:00:40.');
    expect([clockTime(-1), clockTime(1440), clockSpan(1.5), clockSpan(-0.5)]).toEqual(['23:59', '0:00', '1 min 30 s', '30 s']);
  });

  it('against simulated messages: the true offset is always inside the stated bound', () => {
    let seed = 9;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    for (let t = 0; t < 1000; t++) {
      const [start, out, hold, back, truth, floor] = [rnd(500, 900), rnd(2, 50), rnd(0, 30), rnd(2, 50), rnd(-300, 300), rnd(0, 2)];
      const n = solveClockSync({ mode: 'ntp', t1: start, t2: start + out + truth, t3: start + out + hold + truth, t4: start + out + hold + back });
      expect(n.delay).toBeCloseTo(out + back, 8);
      expect(n.offset! - truth).toBeCloseTo((out - back) / 2, 8);
      expect(Math.abs(n.offset! - truth)).toBeLessThanOrEqual(n.error! + 1e-9);
      // Cristian: the server reads its clock and replies at once.
      const c = solveClockSync({ mode: 'cristian', sent: start, server: start + out + truth, received: start + out + back, minDelay: floor });
      expect(c.offset! - truth).toBeCloseTo((out - back) / 2, 8);
      expect(Math.abs(c.offset! - truth)).toBeLessThanOrEqual(c.error! + 1e-9);
      // Berkeley: after the changes every clock shows the same time, and the changes of the used clocks cancel.
      const clocks = ['A', 'B', 'C', 'D'].map((name) => ({ name, time: 600 + Math.round(rnd(-40, 40)) }));
      const b = solveClockSync({ mode: 'berkeley', clocks, limit: 25 });
      for (const d of b.adjust) expect(d.time + d.change).toBeCloseTo(b.average!, 9);
      expect(b.adjust.filter((d) => d.used).reduce((x, d) => x + d.change, 0)).toBeCloseTo(0, 8);
    }
  });

  it('explains every mistake', () => {
    expect(error({ sent: '' })).toBe('Type the three times in milliseconds, from 0 to 1000000.');
    expect(error({ received: '1000' })).toBe('The reply must arrive after the request was sent.');
    expect(error({ minDelay: '11' })).toBe('The shortest one-way delay must be from 0 to half the round trip, 10 ms.');
    expect(error({ mode: 'ntp', t2: 'x' })).toBe('Type the four time stamps in milliseconds, from 0 to 1000000.');
    expect(error({ mode: 'ntp', t3: '160' })).toBe('The server cannot reply (T3) before the request arrives (T2).');
    expect(error({ mode: 'ntp', t4: '100' })).toBe('The reply must arrive (T4) after the request was sent (T1).');
    expect(error({ mode: 'ntp', t3: '200' })).toBe('The server held the request for longer than the whole round trip. Check the time stamps.');
    expect(error({ mode: 'berkeley', clocks: 'A 3:00' })).toBe('Type 2 to 6 clocks, one on each line, like A 3:00.');
    expect(error({ mode: 'berkeley', clocks: 'A 3:00\nB 3:75' })).toBe('“B 3:75” should be a name and a time, like A 3:00.');
    expect(error({ mode: 'berkeley', clocks: 'A 3:00\nA 3:05' })).toBe('A is listed twice.');
    expect(error({ mode: 'berkeley', limit: '0' })).toBe('The largest difference to accept must be 1 to 1440 minutes.');
  });
});
