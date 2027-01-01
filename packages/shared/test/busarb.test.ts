import { describe, expect, it } from 'vitest';
import { parseBusArb, solveBusArb, type BusArbInput } from '../src/busarb';

const run = (n: string, reqs: string) => {
  const p = parseBusArb(n, reqs);
  if (!p.values) throw new Error(p.error);
  return solveBusArb(p.values);
};

describe('Bus arbitration: daisy chain and polling', () => {
  it('shows device 1 hogging a daisy chain while polling rotates', () => {
    const x = run('4', '1 0 2; 4 0 2; 1 2 2; 1 4 2; 2 1 1');
    expect(x.daisy.grants.map((g) => [g.device, g.start, g.end, g.wait])).toEqual([
      [1, 0, 2, 0],
      [1, 2, 4, 0],
      [1, 4, 6, 0],
      [2, 6, 7, 5],
      [4, 7, 9, 7],
    ]);
    expect(x.polling.grants.map((g) => [g.device, g.start, g.end, g.wait])).toEqual([
      [1, 0, 2, 0],
      [2, 2, 3, 1],
      [4, 3, 5, 3],
      [1, 5, 7, 3],
      [1, 7, 9, 3],
    ]);
    expect(x.daisy.meanWait).toBeCloseTo(2.4, 10);
    expect(x.polling.meanWait).toBe(2);
    expect(x.lines).toEqual({ daisy: 3, polling: 4, independent: 9 });
    expect(x.answer).toBe('Daisy chain: mean wait 2.4 cycles, longest 7 (device 4). Polling: mean wait 2 cycles, longest 3 (device 4). Control lines for 4 devices: daisy chain 3, polling 4, independent requests 9.');
  });

  it('leaves the bus idle until the next request and serves a device oldest first', () => {
    const x = run('3', '3 5 2\n3 5 1\n2 20 1');
    expect(x.daisy.grants.map((g) => [g.index, g.start, g.end])).toEqual([
      [0, 5, 7],
      [1, 7, 8],
      [2, 20, 21],
    ]);
    expect(x.daisy.finish).toBe(21);
    expect(x.polling.grants.map((g) => g.index)).toEqual([0, 1, 2]);
  });

  it('counts control lines for other bus sizes', () => {
    expect(run('2', '1 0 1').lines).toEqual({ daisy: 3, polling: 3, independent: 5 });
    expect(run('5', '1 0 1').lines).toEqual({ daisy: 3, polling: 5, independent: 11 });
    expect(run('16', '1 0 1').lines).toEqual({ daisy: 3, polling: 6, independent: 33 });
  });

  it('agrees with a slot-by-slot reference simulation on random request lists', () => {
    let seed = 5;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let k = 0; k < 300; k++) {
      const devices = 2 + Math.floor(rnd() * 6);
      const requests = Array.from({ length: 1 + Math.floor(rnd() * 10) }, () => ({ device: 1 + Math.floor(rnd() * devices), time: Math.floor(rnd() * 12), cycles: 1 + Math.floor(rnd() * 4) }));
      const input: BusArbInput = { devices, requests };
      const x = solveBusArb(input);
      for (const policy of ['daisy', 'polling'] as const) {
        // Reference: advance one cycle at a time; when the bus is free, scan devices in priority order.
        const left = requests.map((q, i) => ({ ...q, i }));
        const order: number[] = [];
        let busyUntil = 0;
        let last = 0;
        for (let t = 0; left.length; t++) {
          if (t < busyUntil) continue;
          const ready = left.filter((q) => q.time <= t);
          if (!ready.length) continue;
          const scan = Array.from({ length: devices }, (_, k2) => (policy === 'daisy' ? k2 + 1 : ((last + k2) % devices) + 1));
          const d = scan.find((dev) => ready.some((q) => q.device === dev))!;
          const q = ready.filter((r) => r.device === d).sort((a, b) => a.time - b.time || a.i - b.i)[0]!;
          order.push(q.i);
          left.splice(left.indexOf(q), 1);
          busyUntil = t + q.cycles;
          last = d;
        }
        const r = x[policy];
        expect(r.grants.map((g) => g.index)).toEqual(order);
        // The bus never serves two requests at once and never before they are made.
        for (let i = 0; i < r.grants.length; i++) {
          expect(r.grants[i]!.start).toBeGreaterThanOrEqual(r.grants[i]!.time);
          if (i) expect(r.grants[i]!.start).toBeGreaterThanOrEqual(r.grants[i - 1]!.end);
        }
      }
      // Both policies keep the bus equally busy, so they finish together.
      expect(x.daisy.finish).toBe(x.polling.finish);
    }
  });

  it('rejects every kind of bad input with a friendly message', () => {
    expect(parseBusArb('1', '1 0 1').error).toBe('Give the number of devices as a whole number from 2 to 16.');
    expect(parseBusArb('17', '1 0 1').error).toBe('Give the number of devices as a whole number from 2 to 16.');
    expect(parseBusArb('3.5', '1 0 1').error).toBe('Give the number of devices as a whole number from 2 to 16.');
    expect(parseBusArb('4', ' ; ').error).toBe('List at least one request as device, time and cycles, such as 1 0 2.');
    expect(parseBusArb('4', Array(21).fill('1 0 1').join(';')).error).toBe('Use at most 20 requests.');
    expect(parseBusArb('4', '1 0').error).toBe('Write each request as three whole numbers: device, time and cycles, such as 2 1 3.');
    expect(parseBusArb('4', '1 -1 2').error).toBe('Write each request as three whole numbers: device, time and cycles, such as 2 1 3.');
    expect(parseBusArb('4', '5 0 1').error).toBe('Device numbers must be from 1 to 4.');
    expect(parseBusArb('4', '0 0 1').error).toBe('Device numbers must be from 1 to 4.');
    expect(parseBusArb('4', '1 101 1').error).toBe('Request times must be from 0 to 100.');
    expect(parseBusArb('4', '1 0 0').error).toBe('Each request needs from 1 to 20 bus cycles.');
    expect(parseBusArb('4', '1 0 21').error).toBe('Each request needs from 1 to 20 bus cycles.');
    expect(parseBusArb('4', '1,0,2; 2 3 4').values).toEqual({ devices: 4, requests: [{ device: 1, time: 0, cycles: 2 }, { device: 2, time: 3, cycles: 4 }] });
  });
});
