import { describe, expect, it } from 'vitest';
import { parseRtt, solveRtt, type RttOrder } from '../src/rttest';

const run = (s: string, order: RttOrder, est = '', dev = '', a = '0.125', b = '0.25', k = '4') => {
  const p = parseRtt(s, a, b, k, order, est, dev);
  if (!p.values) throw new Error(p.error);
  return solveRtt(p.values);
};

describe('TCP RTT estimation and timeout', () => {
  it('Kurose and Ross: start 100 and 5 ms, samples 106 120 140 90 115, estimate first', () => {
    const r = run('106 120 140 90 115', 'textbook', '100', '5');
    expect(r.rows[0]!.est).toBeCloseTo(100.75, 12);
    expect(r.rows[0]!.dev).toBeCloseTo(5.0625, 12);
    expect(r.rows[0]!.timeout).toBeCloseTo(121, 12);
    expect(r.rows[1]!.est).toBeCloseTo(103.15625, 12);
    expect(r.rows[1]!.dev).toBeCloseTo(8.0078125, 12);
    expect(r.est).toBeCloseTo(106.7238, 4);
    expect(r.timeout).toBeCloseTo(158.3033, 4);
    expect(r.answer).toBe('After 5 samples: EstimatedRTT = 106.7 ms, DevRTT = 12.89 ms, timeout = 158.3 ms (106.7 + 4 × 12.89).');
  });

  it('RFC 6298 order uses the old estimate for the deviation', () => {
    const r = run('106 120 140 90 115', 'rfc', '100', '5');
    expect(r.rows[0]!.dev).toBeCloseTo(0.75 * 5 + 0.25 * 6, 12);
    expect(r.rows[0]!.timeout).toBeCloseTo(121.75, 12);
    // The estimate does not depend on the order.
    const t = run('106 120 140 90 115', 'textbook', '100', '5');
    r.rows.forEach((x, i) => expect(x.est).toBeCloseTo(t.rows[i]!.est!, 12));
  });

  it('first sample: EstimatedRTT = R, DevRTT = R/2, timeout = 3R; a timeout doubles it (Karn)', () => {
    const r = run('100 120 x 110', 'rfc');
    expect([r.rows[0]!.est, r.rows[0]!.dev, r.rows[0]!.timeout]).toEqual([100, 50, 300]);
    expect(r.rows[1]!.dev).toBeCloseTo(42.5, 12);
    expect(r.rows[1]!.est).toBeCloseTo(102.5, 12);
    expect(r.rows[2]!.timeout).toBeCloseTo(545, 12);
    expect(r.rows[2]!.est).toBeCloseTo(102.5, 12);
    expect(r.rows[3]!.timeout).toBeCloseTo(238.4375, 12);
    expect(r.answer).toBe('After 3 samples and 1 timeout: EstimatedRTT = 103.4 ms, DevRTT = 33.75 ms, timeout = 238.4 ms (103.4 + 4 × 33.75).');
    const b = run('200 x x', 'textbook');
    expect(b.rows.map((x) => x.timeout)).toEqual([600, 1200, 2400]);
    expect(b.answer).toBe('After 1 sample and 2 timeouts: EstimatedRTT = 200 ms, DevRTT = 100 ms, timeout = 2400 ms (backed off).');
  });

  it('a timeout before any sample has nothing to double', () => {
    const r = run('x 80', 'rfc', '100', '10');
    expect(r.rows[0]!.timeout).toBe(280);
    const none = solveRtt({ entries: [null], alpha: 0.125, beta: 0.25, k: 4, order: 'rfc', start: null });
    expect(none.answer).toBe('No sample yet, so there is no estimate.');
    expect(none.rows[0]!.note).toBe('Timeout before any sample: there is no timeout value to double yet.');
  });

  it('closed forms: constant samples keep the estimate and shrink the deviation by (1 − β) each time', () => {
    for (const order of ['rfc', 'textbook'] as const) {
      const r = run(Array(12).fill('80').join(' '), order);
      r.rows.forEach((x, i) => {
        expect(x.est).toBeCloseTo(80, 12);
        expect(x.dev).toBeCloseTo(40 * 0.75 ** i, 12);
        expect(x.timeout).toBeCloseTo(80 + 4 * 40 * 0.75 ** i, 10);
      });
    }
  });

  it('random samples: the estimate is the exponentially weighted average written out in full', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let trial = 0; trial < 50; trial++) {
      const xs = Array.from({ length: 2 + Math.floor(rnd() * 20) }, () => Math.round(20 + rnd() * 300));
      const a = 0.05 + rnd() * 0.9;
      const r = run(xs.join(' '), 'rfc', '', '', String(a));
      // EstimatedRTT_n = (1 − a)^(n−1)·x1 + Σ_{i≥2} a(1 − a)^(n−i)·x_i.
      const n = xs.length;
      let w = (1 - a) ** (n - 1) * xs[0]!;
      for (let i = 1; i < n; i++) w += a * (1 - a) ** (n - 1 - i) * xs[i]!;
      expect(r.est).toBeCloseTo(w, 8);
      expect(r.timeout).toBeCloseTo(r.est! + 4 * r.dev!, 10);
      expect(r.dev!).toBeGreaterThanOrEqual(0);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseRtt(' ', '0.125', '0.25', '4', 'rfc', '', '').error).toBe('Type the SampleRTT values in ms, such as 106 120 140; use x for a timeout.');
    expect(parseRtt(Array(31).fill('5').join(' '), '0.125', '0.25', '4', 'rfc', '', '').error).toBe('Use at most 30 entries.');
    expect(parseRtt('100 -5', '0.125', '0.25', '4', 'rfc', '', '').error).toBe('"-5" is not a sample. Each SampleRTT is a number of ms above 0 and at most 100000, or x for a timeout.');
    expect(parseRtt('100', '0', '0.25', '4', 'rfc', '', '').error).toBe('α must be above 0 and at most 1 (TCP uses 0.125).');
    expect(parseRtt('100', '0.125', '1.5', '4', 'rfc', '', '').error).toBe('β must be above 0 and at most 1 (TCP uses 0.25).');
    expect(parseRtt('100', '0.125', '0.25', '0', 'rfc', '', '').error).toBe('K must be from 1 to 10 (TCP uses 4).');
    expect(parseRtt('100', '0.125', '0.25', '4', 'rfc', '100', '').error).toBe('Give both starting values (EstimatedRTT above 0, DevRTT 0 or more, in ms), or leave both empty to start from the first sample.');
    expect(parseRtt('x 100', '0.125', '0.25', '4', 'rfc', '', '').error).toBe('Without starting values the first entry must be a sample, not x.');
    expect(parseRtt('X, 100', '0.125', '0.25', '4', 'rfc', '90', '0').values!.entries).toEqual([null, 100]);
  });
});
