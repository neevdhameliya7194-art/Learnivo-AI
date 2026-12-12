import { describe, expect, it } from 'vitest';
import { parseShaper, solveShaper, tokenBurstLength, type ShaperInput } from '../src/shaper';

const run = (...a: Parameters<typeof parseShaper>) => {
  const p = parseShaper(...a);
  if (!p.values) throw new Error(p.error);
  return solveShaper(p.values);
};

/** A seeded generator so the random checks are repeatable. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Independent packet-by-packet leaky bucket: a list of packet ids, dropped when the list is full. */
function leakyByPackets(arrivals: number[], B: number, r: number) {
  const bucket: number[] = [];
  let id = 0;
  let dropped = 0;
  const sent: number[] = [];
  for (const a of arrivals) {
    for (let k = 0; k < a; k++) {
      if (bucket.length < B) bucket.push(id++);
      else dropped++;
    }
    let out = 0;
    while (out < r && bucket.length) {
      bucket.shift();
      out++;
    }
    sent.push(out);
  }
  return { sent, dropped, left: bucket.length };
}

/** Independent token bucket: one token object per token, one packet per token, one by one. */
function tokenByPackets(arrivals: number[], B: number, r: number, M: number) {
  let tokens: number[] = Array.from({ length: B }, () => 1);
  let waiting = 0;
  const sent: number[] = [];
  for (const a of arrivals) {
    for (let k = 0; k < r && tokens.length < B; k++) tokens.push(1);
    waiting += a;
    let out = 0;
    while (out < M && waiting > 0 && tokens.length > 0) {
      tokens = tokens.slice(1);
      waiting--;
      out++;
    }
    sent.push(out);
  }
  return { sent, waiting };
}

describe('Leaky bucket', () => {
  it('drops the overflow and never sends more than r', () => {
    const s = run('leaky', '8 0 0 4 10 0 0 0 2 0', '5', '2', '');
    expect(s.ticks.map((t) => t.sent)).toEqual([2, 2, 1, 2, 2, 2, 1, 0, 2, 0]);
    expect(s.ticks.map((t) => t.dropped)).toEqual([3, 0, 0, 0, 7, 0, 0, 0, 0, 0]);
    expect(s.ticks.map((t) => t.queue)).toEqual([3, 1, 0, 2, 3, 1, 0, 0, 0, 0]);
    expect(s.totalDropped).toBe(10);
    expect(s.answer).toBe('Leaky bucket: at most 2 out per tick; 14 of 24 sent, 10 dropped when the bucket was full, 0 still in the bucket.');
    expect(s.ticks[0]!.note).toBe('Tick 0: 8 arrive, 5 fit in the bucket and 3 overflow and are dropped; 2 leak out, 3 left in the bucket.');
    expect(s.ticks[2]!.note).toBe('Tick 2: nothing arrives; 1 leaks out, 0 left in the bucket.');
    expect(s.ticks[7]!.note).toBe('Tick 7: nothing arrives and the bucket is empty, so nothing is sent.');
    expect(s.burst).toBeNull();
  });

  it('handles a steady stream above r and single drops', () => {
    const s = run('leaky', '3 3 3 3 3 3', '4', '2', '');
    expect(s.ticks.map((t) => t.dropped)).toEqual([0, 0, 1, 1, 1, 1]);
    expect(s.ticks[2]!.note).toBe('Tick 2: 3 arrive, 2 fit in the bucket and 1 overflows and is dropped; 2 leak out, 2 left in the bucket.');
    expect(s.answer).toBe('Leaky bucket: at most 2 out per tick; 12 of 18 sent, 4 dropped when the bucket was full, 2 still in the bucket.');
    expect(run('leaky', '1', '3', '2', '').ticks[0]!.note).toBe('Tick 0: 1 arrives and fits in the bucket; 1 leaks out, 0 left in the bucket.');
    expect(run('leaky', '2 2', '3', '2', '').answer).toBe('Leaky bucket: at most 2 out per tick; 4 of 4 sent, none dropped, 0 still in the bucket.');
  });

  it('matches a packet-by-packet simulation on random inputs', () => {
    const r = rng(11);
    for (let k = 0; k < 300; k++) {
      const n = 1 + Math.floor(r() * 30);
      const arrivals = Array.from({ length: n }, () => (r() < 0.4 ? 0 : Math.floor(r() * 12)));
      const B = 1 + Math.floor(r() * 10);
      const rate = 1 + Math.floor(r() * 5);
      const s = solveShaper({ mode: 'leaky', arrivals, capacity: B, rate, peak: rate });
      const ref = leakyByPackets(arrivals, B, rate);
      expect(s.ticks.map((t) => t.sent)).toEqual(ref.sent);
      expect(s.totalDropped).toBe(ref.dropped);
      expect(s.waiting).toBe(ref.left);
      expect(s.totalIn).toBe(s.totalSent + s.totalDropped + s.waiting);
      for (const t of s.ticks) {
        expect(t.sent).toBeLessThanOrEqual(rate);
        expect(t.queue).toBeLessThanOrEqual(B);
      }
    }
  });
});

describe('Token bucket', () => {
  it('lets a burst through and then limits to r', () => {
    const s = run('token', '8 0 0 4 10 0 0 0 2 0', '10', '2', '6');
    expect(s.ticks.map((t) => t.sent)).toEqual([6, 2, 0, 4, 6, 2, 2, 0, 2, 0]);
    expect(s.ticks.map((t) => t.tokens)).toEqual([4, 4, 6, 4, 0, 0, 0, 2, 2, 4]);
    expect(s.answer).toBe('Token bucket: up to 6 sent in one tick; 24 of 24 sent, 0 still waiting; a full bucket allows a burst of S = B/(M − r) = 2.5 ticks.');
    expect(s.ticks[0]!.note).toBe('Tick 0: 8 arrive; 10 tokens and 8 waiting, and the link takes at most 6, so 6 sent; 4 tokens and 2 waiting left.');
    expect(s.ticks[4]!.note).toBe('Tick 4: 10 arrive; 6 tokens and 10 waiting, and tokens run out, so 6 sent; 0 tokens and 4 waiting left.');
    expect(s.lines[3]).toBe('Burst formula (fluid model): a full bucket lets the host send at M for S = B / (M − r) = 10 / (6 − 2) = 2.5 ticks, sending M·S = 15 packets.');
    expect(s.totalDropped).toBe(0);
  });

  it('keeps a backlog waiting when the input is bigger than the tokens', () => {
    const s = run('token', '0 0 0 0 20 0 0 0', '6', '1', '4');
    expect(s.ticks.map((t) => t.sent)).toEqual([0, 0, 0, 0, 4, 3, 1, 1]);
    expect(s.waiting).toBe(11);
    expect(s.ticks[6]!.note).toBe('Tick 6: nothing arrives; 1 token and 13 waiting, and tokens run out, so 1 sent; 0 tokens and 12 waiting left.');
    expect(s.lines[0]).toBe('Token bucket: up to B = 6 tokens, r = 1 new token per tick, the link sends at most M = 4 per tick; one token per packet, and the bucket starts full.');
    expect(run('token', '1 1', '5', '2', '6').lines[2]).toBe('Largest output in one tick: 1; no burst above r = 2 happened with this input.');
  });

  it('gives the textbook burst length (Tanenbaum: 250 KB, 2 MB/s, 25 MB/s)', () => {
    // In kB and kB/s: S = 250 / (25000 − 2000) s ≈ 10.87 ms.
    expect(tokenBurstLength(250, 2000, 25000) * 1000).toBeCloseTo(10.87, 2);
    expect(tokenBurstLength(1, 2, 25) * 1000).toBeCloseTo(43.48, 2);
  });

  it('with a big backlog, the ticks at full speed are ⌊(B − r)/(M − r)⌋', () => {
    const r = rng(5);
    for (let k = 0; k < 200; k++) {
      const rate = 1 + Math.floor(r() * 5);
      const M = rate + 1 + Math.floor(r() * 6);
      const B = M + Math.floor(r() * 30);
      const s = solveShaper({ mode: 'token', arrivals: [1000, ...Array(39).fill(0)], capacity: B, rate, peak: M });
      const full = s.ticks.findIndex((t) => t.sent < M);
      expect(full).toBe(Math.floor((B - rate) / (M - rate)));
      // After the burst the output settles to r per tick.
      expect(s.ticks.slice(full + 1).every((t) => t.sent === rate)).toBe(true);
    }
  });

  it('matches a token-by-token simulation and never beats B + r·(L − 1) in any window', () => {
    const r = rng(23);
    for (let k = 0; k < 300; k++) {
      const n = 1 + Math.floor(r() * 30);
      const arrivals = Array.from({ length: n }, () => (r() < 0.5 ? 0 : Math.floor(r() * 15)));
      const B = 1 + Math.floor(r() * 12);
      const rate = 1 + Math.floor(r() * 4);
      const M = rate + 1 + Math.floor(r() * 6);
      const input: ShaperInput = { mode: 'token', arrivals, capacity: B, rate, peak: M };
      const s = solveShaper(input);
      const ref = tokenByPackets(arrivals, B, rate, M);
      expect(s.ticks.map((t) => t.sent)).toEqual(ref.sent);
      expect(s.waiting).toBe(ref.waiting);
      expect(s.totalIn).toBe(s.totalSent + s.waiting);
      for (let a = 0; a < n; a++) {
        let sum = 0;
        for (let b = a; b < n; b++) {
          sum += s.ticks[b]!.sent;
          expect(sum).toBeLessThanOrEqual(B + rate * (b - a));
        }
      }
      for (const t of s.ticks) {
        expect(t.sent).toBeLessThanOrEqual(M);
        expect(t.tokens!).toBeGreaterThanOrEqual(0);
        expect(t.tokens!).toBeLessThanOrEqual(B);
      }
    }
  });
});

describe('Shaper input errors', () => {
  it('explains every mistake', () => {
    expect(parseShaper('leaky', ' ', '5', '2', '').error).toBe('Type the packets arriving in each tick, separated by spaces, such as 8 0 0 5 0.');
    expect(parseShaper('leaky', Array(41).fill('1').join(' '), '5', '2', '').error).toBe('Use at most 40 ticks.');
    expect(parseShaper('leaky', '3 x', '5', '2', '').error).toBe('Tick 1 ("x"): arrivals must be whole numbers of 0 or more.');
    expect(parseShaper('leaky', '3 -1', '5', '2', '').error).toBe('Tick 1 ("-1"): arrivals must be whole numbers of 0 or more.');
    expect(parseShaper('leaky', '3 1001', '5', '2', '').error).toBe('Tick 1: keep arrivals at 1000 or less.');
    expect(parseShaper('leaky', '3', '', '2', '').error).toBe('Enter the bucket size B.');
    expect(parseShaper('leaky', '3', '2.5', '2', '').error).toBe('The bucket size B must be a whole number.');
    expect(parseShaper('leaky', '3', '0', '2', '').error).toBe('The bucket size B must be at least 1.');
    expect(parseShaper('leaky', '3', '2000', '2', '').error).toBe('Keep the bucket size B at 1000 or less.');
    expect(parseShaper('leaky', '3', '5', '0', '').error).toBe('The output rate r must be at least 1.');
    expect(parseShaper('token', '3', '5', 'a', '6').error).toBe('The token rate r must be a whole number.');
    expect(parseShaper('token', '3', '5', '2', '').error).toBe('Enter the link speed M.');
    expect(parseShaper('token', '3', '5', '2', '2').error).toBe('The link speed M (2) must be faster than the token rate r (2), or there is never a burst.');
    expect(parseShaper('leaky', '3,0;1', '5', '2', 'x').values).toEqual({ mode: 'leaky', arrivals: [3, 0, 1], capacity: 5, rate: 2, peak: 2 });
  });
});
