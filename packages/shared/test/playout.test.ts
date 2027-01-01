import { describe, expect, it } from 'vitest';
import { parsePlayout, solvePlayout } from '../src/playout';

const run = (...a: Parameters<typeof parsePlayout>) => {
  const p = parsePlayout(...a);
  if (!p.values) throw new Error(p.error);
  return solvePlayout(p.values);
};

describe('VoIP playout delay', () => {
  it('matches a hand calculation with two talkspurts', () => {
    const r = run('20', '40 60 | 50 50', '0.5', '2', '50');
    expect(r.rows.map((x) => x.sent)).toEqual([0, 20, 140, 160]);
    expect(r.rows.map((x) => [x.dHat, x.vHat])).toEqual([
      [40, 0],
      [50, 5],
      [50, 2.5],
      [50, 1.25],
    ]);
    expect(r.spurtDelay).toEqual([50, 55]);
    expect(r.rows.map((x) => [x.play, x.late])).toEqual([
      [50, false],
      [70, true],
      [195, false],
      [215, false],
    ]);
    // Arriving exactly at the playout time is on time.
    expect(r.rows.map((x) => x.fixedLate)).toEqual([false, true, false, false]);
    expect(r.lateFixed).toBe(1);
    expect(r.lateAdaptive).toBe(1);
    expect(r.meanAdaptive).toBe(52.5);
    expect(r.answer).toBe('Fixed 50 ms: 1 of 4 packets late (25 %). Adaptive (u = 0.5, K = 2): 1 late (25 %), average playout delay 52.5 ms.');
    expect(r.rows[1]!.note).toBe('Packet 2: sent at 20 ms, arrives at 80 ms (delay 60); d̂ = 50, v̂ = 5. Played at 70 ms: late by 10 ms, so it is dropped.');
    expect(r.rows[2]!.note).toBe('Packet 3: sent at 140 ms, arrives at 190 ms (delay 50); d̂ = 50, v̂ = 2.5. New talkspurt: playout delay d̂ + K·v̂ = 55 ms. Played at 195 ms: on time (5 ms in the buffer).');
  });

  it('agrees with a direct recomputation on random inputs, and more K or a longer fixed delay never adds late packets', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const spurts = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => Math.round(20 + rnd() * 100)));
      if (spurts.flat().length < 2) continue;
      const text = spurts.map((s) => s.join(' ')).join(' | ');
      const u = [0.05, 0.1, 0.3][t % 3]!;
      const r = run('20', text, String(u), '4', '60');
      // Recompute the estimator independently.
      const flat = spurts.flat();
      let d = flat[0]!;
      let v = 0;
      flat.forEach((x, i) => {
        if (i > 0) {
          d = d + u * (x - d);
          v = v + u * (Math.abs(x - d) - v);
        }
        expect(r.rows[i]!.dHat).toBeCloseTo(d, 9);
        expect(r.rows[i]!.vHat).toBeCloseTo(v, 9);
        expect(r.rows[i]!.dHat).toBeGreaterThanOrEqual(Math.min(...flat.slice(0, i + 1)) - 1e-9);
        expect(r.rows[i]!.dHat).toBeLessThanOrEqual(Math.max(...flat.slice(0, i + 1)) + 1e-9);
      });
      // Within a talkspurt the sender's spacing is kept.
      for (let i = 1; i < r.rows.length; i++) if (!r.rows[i]!.first) expect(r.rows[i]!.play - r.rows[i - 1]!.play).toBeCloseTo(20, 9);
      const more = run('20', text, String(u), '8', '90');
      expect(more.lateAdaptive).toBeLessThanOrEqual(r.lateAdaptive);
      expect(more.lateFixed).toBeLessThanOrEqual(r.lateFixed);
      expect(r.lateFixed).toBe(flat.filter((x) => x > 60).length);
    }
  });

  it('edge cases: one talkspurt uses only the fixed delay; spaces around | are optional', () => {
    const r = run('20', '10 30 70', '0.1', '4', '50');
    expect(r.lateAdaptive).toBe(r.lateFixed);
    expect(r.lateFixed).toBe(1);
    expect(run('20', '40 60|50 50', '0.5', '2', '50').spurtDelay).toEqual([50, 55]);
  });

  it('the default example: adapting in the second talkspurt saves one packet', () => {
    const r = run('20', '40 45 60 42 90 50 48 | 55 68 52 58 75 60', '0.1', '4', '60');
    expect(r.answer).toBe('Fixed 60 ms: 3 of 13 packets late (23.08 %). Adaptive (u = 0.1, K = 4): 2 late (15.38 %), average playout delay 64.46 ms.');
    expect(r.rows.filter((x) => x.late).map((x) => x.seq)).toEqual([5, 12]);
  });

  it('clear mistakes', () => {
    expect(parsePlayout('0', '1 2', '0.1', '4', '50').error).toBe('The packet interval must be more than 0 and at most 1000 ms.');
    expect(parsePlayout('20', ' ', '0.1', '4', '50').error).toBe('Type the network delay of each packet in ms, such as 40 45 60 | 55 70.');
    expect(parsePlayout('20', '| 40 50', '0.1', '4', '50').error).toBe('Each "|" must sit between two packets: a talkspurt cannot be empty.');
    expect(parsePlayout('20', '40 50 |', '0.1', '4', '50').error).toBe('Each "|" must sit between two packets: a talkspurt cannot be empty.');
    expect(parsePlayout('20', '40 x', '0.1', '4', '50').error).toBe('"x" is not a delay. Use numbers from 0 to 10000 ms, and "|" for a silence.');
    expect(parsePlayout('20', '40', '0.1', '4', '50').error).toBe('Give at least two packets.');
    expect(parsePlayout('20', Array(61).fill('5').join(' '), '0.1', '4', '50').error).toBe('Use at most 60 packets.');
    expect(parsePlayout('20', '40 50', '0', '4', '50').error).toBe('The weight u must be more than 0 and at most 1 (0.01 to 0.2 is usual).');
    expect(parsePlayout('20', '40 50', '0.1', '11', '50').error).toBe('K must be from 0 to 10 (4 is usual).');
    expect(parsePlayout('20', '40 50', '0.1', '4', '-1').error).toBe('The fixed playout delay must be from 0 to 10000 ms.');
  });
});
