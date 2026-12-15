import { describe, expect, it } from 'vitest';
import { parseHttpTime, solveHttpTime, type HttpInput } from '../src/httptime';

const run = (...a: Parameters<typeof parseHttpTime>) => {
  const p = parseHttpTime(...a);
  if (!p.values) throw new Error(p.error);
  return solveHttpTime(p.values);
};
const totals = (r: ReturnType<typeof solveHttpTime>) => r.methods.map((m) => m.total);

/** Independent check: simulate each method object by object with a clock. */
function simulate(x: HttpInput) {
  const { rtt, objects: n, trans: t, parallel: k, dns: d } = x;
  let clock = d + 2 * rtt + t; // every method fetches the base file on a new connection first
  const base = clock;
  let serial = base;
  for (let i = 0; i < n; i++) serial += 2 * rtt + t;
  let par = base;
  let left = n;
  while (left > 0) {
    const m = Math.min(k, left);
    par += 2 * rtt + m * t; // the objects of a round share the link
    left -= m;
  }
  let per = base;
  for (let i = 0; i < n; i++) per += rtt + t;
  clock = base;
  if (n > 0) clock += rtt + n * t;
  return [serial, par, per, clock];
}

describe('HTTP response time', () => {
  it('ten small objects at RTT 100 ms: the textbook comparison', () => {
    const r = run('100', '10', '0', '5', '0');
    expect(totals(r)).toEqual([2200, 600, 1200, 300]);
    expect(r.rounds).toBe(2);
    expect(r.fastest.id).toBe('pipelined');
    expect(r.answer).toBe('Persistent with pipelining is fastest at 300 ms (non-persistent, one at a time: 2200 ms; non-persistent, 5 parallel: 600 ms; persistent, no pipelining: 1200 ms).');
    expect(r.lines[1]).toBe('Non-persistent, one at a time: 11 × (2 × 100) = 2200 ms');
    expect(r.lines[2]).toBe('Non-persistent, 5 parallel: 2 × 100 for the base file + 2 rounds (⌈10 ÷ 5⌉) × 2 × 100 = 600 ms');
  });

  it('Kurose-style: DNS lookups of 60 ms in total and eight objects at RTT 20 ms', () => {
    const r = run('20', '8', '', '5', '60');
    // Serial: DNS + 2 RTT for the base + 8 × 2 RTT = 60 + 18 × 20.
    expect(totals(r)).toEqual([420, 180, 260, 120]);
    expect(r.lines[1]).toBe('DNS lookups add 60 ms once, before the first connection.');
    expect(r.methods[0]!.segments[0]).toEqual({ kind: 'dns', ms: 60 });
  });

  it('transmission time adds up when objects share the link', () => {
    const r = run('50', '4', '10', '2', '0');
    expect(totals(r)).toEqual([550, 350, 350, 200]);
    expect(r.methods[1]!.segments.filter((s) => s.kind === 'tx').map((s) => s.ms)).toEqual([10, 20, 20]);
    expect(r.lines[4]).toBe('Persistent with pipelining: 2 × 50 + 1 × 50 + 5 × 10 = 200 ms');
  });

  it('no embedded objects: every method is the same; one object: the two persistent kinds tie', () => {
    expect(run('100', '0', '0', '5', '0').answer).toBe('With no embedded objects every method takes 200 ms: one connection and one request.');
    const one = run('100', '1', '0', '5', '0');
    expect(totals(one)).toEqual([400, 400, 300, 300]);
    expect(one.answer).toBe('Persistent, no pipelining and persistent with pipelining tie as fastest at 300 ms (non-persistent, one at a time: 400 ms; non-persistent, 5 parallel: 400 ms).');
  });

  it('segments add up to the totals and match a clock simulation on random inputs', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 300; i++) {
      const x: HttpInput = { rtt: 1 + Math.floor(rnd() * 300), objects: Math.floor(rnd() * 30), trans: Math.floor(rnd() * 4) * 5, parallel: 1 + Math.floor(rnd() * 8), dns: Math.floor(rnd() * 3) * 25 };
      const r = solveHttpTime(x);
      expect(totals(r)).toEqual(simulate(x));
      for (const m of r.methods) expect(m.segments.reduce((a, s) => a + s.ms, 0)).toBeCloseTo(m.total, 9);
      // Pipelining is never slower, and one parallel connection is the same as one at a time.
      expect(r.fastest.total).toBe(r.methods[3]!.total);
      if (x.parallel === 1) expect(r.methods[1]!.total).toBe(r.methods[0]!.total);
    }
  });

  it('accepts ms and a minus sign, and rejects every mistake', () => {
    expect(parseHttpTime('100 ms', '3', '0', '2', '0').values?.rtt).toBe(100);
    expect(parseHttpTime('0', '3', '0', '2', '0').error).toBe('The RTT must be a number of milliseconds above 0 and at most 10000.');
    expect(parseHttpTime('abc', '3', '0', '2', '0').error).toContain('The RTT must');
    expect(parseHttpTime('100', '2.5', '0', '2', '0').error).toBe('The number of embedded objects must be a whole number from 0 to 100.');
    expect(parseHttpTime('100', '101', '0', '2', '0').error).toContain('embedded objects');
    expect(parseHttpTime('100', '3', '−1', '2', '0').error).toBe('The transmission time must be from 0 to 10000 ms (0 for very small objects).');
    expect(parseHttpTime('100', '3', '0', '0', '0').error).toBe('The parallel connections must be a whole number from 1 to 20.');
    expect(parseHttpTime('100', '3', '0', '21', '0').error).toContain('parallel connections');
    expect(parseHttpTime('100', '3', '0', '2', 'x').error).toBe('The DNS time must be from 0 to 10000 ms (0 if the address is cached).');
  });
});
