import { describe, expect, it } from 'vitest';
import { parseLosses, tcpTrace, type TcpLoss, type TcpResult } from '../src/tcp';

const run = (th: number, rounds: number, losses: TcpLoss[], v: 'tahoe' | 'reno') => tcpTrace(th, rounds, losses, v) as TcpResult;
const windows = (r: TcpResult) => r.rounds.map((x) => x.cwnd);

describe('TCP congestion control', () => {
  it('slow start doubles to the threshold, then congestion avoidance adds 1 (Kurose and Ross figure)', () => {
    const r = run(8, 8, [], 'reno');
    expect(windows(r)).toEqual([1, 2, 4, 8, 9, 10, 11, 12]);
    expect(r.rounds.map((x) => x.phase[0])).toEqual(['S', 'S', 'S', 'C', 'C', 'C', 'C', 'C']);
    expect(r.total).toBe(57);
    expect(r.finalThreshold).toBe(8);
  });
  it('three duplicate ACKs at a window of 12: Tahoe restarts from 1, Reno continues from 6', () => {
    const loss: TcpLoss[] = [{ round: 8, kind: 'dup' }];
    const tahoe = run(8, 13, loss, 'tahoe');
    expect(windows(tahoe)).toEqual([1, 2, 4, 8, 9, 10, 11, 12, 1, 2, 4, 6, 7]);
    expect(tahoe.rounds[8]!.ssthresh).toBe(6);
    expect(tahoe.rounds[7]!.event).toBe('dup');
    const reno = run(8, 13, loss, 'reno');
    expect(windows(reno)).toEqual([1, 2, 4, 8, 9, 10, 11, 12, 6, 7, 8, 9, 10]);
    expect(reno.rounds[8]!.phase).toBe('Congestion avoidance');
    expect(reno.notes.join(' ')).toContain('threshold + 3');
  });
  it('a timeout is treated the same way by both', () => {
    const loss: TcpLoss[] = [{ round: 5, kind: 'timeout' }];
    expect(windows(run(8, 10, loss, 'reno'))).toEqual([1, 2, 4, 8, 9, 1, 2, 4, 5, 6]);
    expect(windows(run(8, 10, loss, 'tahoe'))).toEqual(windows(run(8, 10, loss, 'reno')));
  });
  it('slow start stops at a threshold that is not a power of two; the threshold never drops below 2', () => {
    expect(windows(run(6, 5, [], 'tahoe'))).toEqual([1, 2, 4, 6, 7]);
    const r = run(8, 6, [{ round: 1, kind: 'timeout' }, { round: 3, kind: 'timeout' }], 'tahoe');
    expect(r.rounds.map((x) => x.ssthresh)).toEqual([8, 2, 2, 2, 2, 2]);
    expect(windows(r)).toEqual([1, 1, 2, 1, 2, 3]);
    // An odd window halves and rounds down.
    const odd = run(8, 7, [{ round: 5, kind: 'dup' }], 'reno');
    expect(odd.rounds[5]!.cwnd).toBe(4);
    expect(odd.rounds[5]!.why).toContain('9 ÷ 2 = 4.5, rounded down to 4');
  });
  it('the window is always at least 1 and the total is the sum of the windows', () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 200; i++) {
      const rounds = 5 + rnd(30);
      const losses: TcpLoss[] = [];
      for (let t = 1; t <= rounds; t++) if (rnd(6) === 0 && losses.length < 8) losses.push({ round: t, kind: rnd(2) ? 'dup' : 'timeout' });
      const r = run(2 + rnd(30), rounds, losses, rnd(2) ? 'reno' : 'tahoe');
      expect(r.rounds).toHaveLength(rounds);
      expect(Math.min(...windows(r))).toBeGreaterThanOrEqual(1);
      expect(r.total).toBe(windows(r).reduce((a, b) => a + b, 0));
      for (let t = 1; t < rounds; t++) {
        const [a, b] = [r.rounds[t - 1]!, r.rounds[t]!];
        if (!a.event) expect(b.cwnd).toBeGreaterThan(a.cwnd), expect(b.cwnd).toBeLessThanOrEqual(a.cwnd * 2);
        else expect(b.ssthresh).toBe(Math.max(2, Math.floor(a.cwnd / 2)));
      }
    }
  });
  it('reads losses in several spellings and rejects mistakes', () => {
    expect(parseLosses('8 timeout, 14 dup').losses).toEqual([{ round: 8, kind: 'timeout' }, { round: 14, kind: 'dup' }]);
    expect(parseLosses('14:3dup; 8:t').losses).toEqual([{ round: 8, kind: 'timeout' }, { round: 14, kind: 'dup' }]);
    expect(parseLosses('9 triple duplicate ACK').losses).toEqual([{ round: 9, kind: 'dup' }]);
    expect(parseLosses('').losses).toEqual([]);
    expect(parseLosses('8 crash').error).toContain('is not a loss');
    expect(parseLosses('timeout').error).toContain('is not a loss');
    expect(parseLosses('8 t, 8 dup').error).toBe('Round 8 is listed twice.');
    expect(parseLosses('0 t').error).toBe('Rounds are numbered from 1.');
    expect(tcpTrace(1, 10, [], 'reno')).toHaveProperty('error');
    expect(tcpTrace(8, 41, [], 'reno')).toHaveProperty('error');
    expect(tcpTrace(8, 5, [{ round: 9, kind: 'dup' }], 'reno')).toEqual({ error: 'The loss in round 9 is after the last round (5).' });
  });
});
