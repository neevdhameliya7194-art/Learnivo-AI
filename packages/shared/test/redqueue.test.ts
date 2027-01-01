import { describe, expect, it } from 'vitest';
import { parseRed, redChance, solveRed, type RedInput } from '../src/redqueue';

const base = { queue: '4 8 12', random: '0.05', weight: '0.5', min: '5', max: '10', maxP: '0.1', start: '4' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseRed({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveRed(p.values);
};

describe('random early detection', () => {
  it('average, chances and decisions worked by hand', () => {
    const r = run();
    expect(r.steps.map((s) => s.avg)).toEqual([4, 6, 9]);
    // avg 6: p_b = 0.1·1/5 = 0.02, count 0. avg 9: p_b = 0.08, count 1, p_a = 0.08/0.92 = 0.08696 > 0.05.
    expect(r.steps[1]).toMatchObject({ zone: 'between', count: 0, drop: false });
    expect(r.steps[1]!.pb).toBeCloseTo(0.02, 12);
    expect(r.steps[1]!.pa).toBeCloseTo(0.02, 12);
    expect(r.steps[2]!.pa).toBeCloseTo(0.08 / 0.92, 12);
    expect(r.steps[2]!.note).toBe('Packet 3 finds 12 in the queue. Average: 0.5 × 6 + 0.5 × 12 = 9. Between the thresholds: p_b = 0.08, count = 1, p_a = 0.08696. Random number 0.05 is less: drop.');
    expect(r.answer).toBe('1 of 3 packets dropped: 1 early (packet 3). The average queue ends at 9.');
  });

  it('drops everything from max on, nothing below min, and counts again after a drop', () => {
    const r = run({ queue: '30 30 1', start: '9' });
    expect(r.steps.map((s) => s.zone)).toEqual(['high', 'high', 'high']);
    // 9 → 19.5 → 24.75 → 12.875
    expect(r.answer).toBe('3 of 3 packets dropped: 3 because the average reached 10 (packets 1, 2 and 3). The average queue ends at 12.88.');
    expect(run({ queue: '1 2', start: '0' }).answer).toBe('None of the 2 packets is dropped. The average queue ends at 1.25.');
    expect(run({ queue: '8 8 8', start: '8', random: '0 0.9' }).steps.map((s) => [s.count, s.drop])).toEqual([[0, true], [1, false], [2, true]]);
    // A chance can never be more than 1.
    expect(redChance(9, 5, 10, 0.5, 2).pa).toBe(1);
    expect(redChance(9, 5, 10, 0.5, 5).pa).toBe(1);
  });

  it('p_a spreads the drops evenly: with a fixed p_b the gap is uniform on 1 … 1/p_b', () => {
    // First packet in the zone has count 0, then 1, 2, …
    for (const k of [4, 5, 10, 20]) {
      let alive = 1;
      for (let count = 0; count < k; count++) {
        const { pa } = redChance(5 + 5 / k, 5, 10, 1, count);
        expect(alive * pa).toBeCloseTo(1 / k, 9);
        alive *= 1 - pa;
      }
      expect(alive).toBeCloseTo(0, 9);
    }
  });

  it('agrees with a separate calculation of the average and the original pseudo-code', () => {
    let seed = 13;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 400; t++) {
      const n = 1 + rnd(40);
      const min = 1 + rnd(10);
      const x: RedInput = { queue: Array.from({ length: n }, () => rnd(30)), random: Array.from({ length: 1 + rnd(40) }, () => rnd(100) / 100), weight: (1 + rnd(10)) / 10, min, max: min + 1 + rnd(15), maxP: (1 + rnd(10)) / 10, start: rnd(20) };
      const r = solveRed(x);
      let count = -1;
      x.queue.forEach((_, i) => {
        // Closed form: start and all queue lengths with weights that fall like (1 − w)^k.
        let avg = x.start * (1 - x.weight) ** (i + 1);
        for (let j = 0; j <= i; j++) avg += x.weight * (1 - x.weight) ** (i - j) * x.queue[j]!;
        const s = r.steps[i]!;
        expect(s.avg).toBeCloseTo(avg, 9);
        if (Math.abs(avg - x.min) < 1e-9 || Math.abs(avg - x.max) < 1e-9) return void (count = s.zone === 'low' ? -1 : s.drop ? 0 : s.count);
        let mark = false;
        if (avg >= x.min && avg < x.max) {
          count++;
          const pb = (x.maxP * (avg - x.min)) / (x.max - x.min);
          const den = 1 - count * pb;
          const pa = den > 0 ? Math.min(1, pb / den) : 1;
          expect(s.pa).toBeCloseTo(pa, 9);
          if (Math.abs(x.random[i % x.random.length]! - pa) < 1e-9) mark = s.drop;
          else mark = x.random[i % x.random.length]! < pa;
          if (mark) count = 0;
        } else if (avg >= x.max) {
          mark = true;
          count = 0;
        } else count = -1;
        expect(s.drop).toBe(mark);
      });
      expect(r.early.length + r.forced.length).toBe(r.steps.filter((s) => s.drop).length);
    }
  });

  it('clear mistakes', () => {
    const e = (o: Partial<typeof base>) => parseRed({ ...base, ...o }).error;
    expect(e({ queue: '' })).toBe('Type the queue length that each packet finds, such as 2 4 6.');
    expect(e({ queue: '1 '.repeat(41) })).toBe('Use at most 40 packets.');
    expect(e({ queue: '1 2.5' })).toBe('Queue lengths must be whole numbers from 0 to 1000.');
    expect(e({ random: ' ' })).toBe('Type at least one random number, such as 0.3.');
    expect(e({ random: '0 '.repeat(41) })).toBe('Use at most 40 random numbers.');
    expect(e({ random: '1' })).toBe('Random numbers must be from 0 up to, but not including, 1.');
    expect(e({ weight: '0' })).toBe('The weight w must be more than 0 and at most 1.');
    expect(e({ min: '10' })).toBe('The thresholds need 0 < min < max ≤ 1000.');
    expect(e({ maxP: '1.5' })).toBe('The largest chance max_p must be more than 0 and at most 1.');
    expect(e({ start: '-1' })).toBe('The average at the start must be 0 to 1000.');
  });
});
