import { describe, expect, it } from 'vitest';
import { mlfqQueueName, parseMlfq, solveMlfq } from '../src/mlfq';

const run = (a: string, b: string, q: string) => {
  const r = parseMlfq(a, b, q);
  if (!r.values) throw new Error(r.error);
  return solveMlfq(r.values);
};
const segs = (r: ReturnType<typeof solveMlfq>) => r.segments.map((s) => `${s.p < 0 ? 'idle' : `P${s.p + 1}`}@Q${s.queue}:${s.start}-${s.end}:${s.reason}`);

describe('Multilevel feedback queue', () => {
  it('three processes, quanta 8 and 16 (worked by hand)', () => {
    const r = run('0, 2, 4', '20, 6, 30', '8, 16');
    expect(segs(r)).toEqual(['P1@Q0:0-8:demoted', 'P2@Q0:8-14:done', 'P3@Q0:14-22:demoted', 'P1@Q1:22-34:done', 'P3@Q1:34-50:demoted', 'P3@Q2:50-56:done']);
    expect(r.processes.map((p) => p.completion)).toEqual([34, 14, 56]);
    expect(r.processes.map((p) => p.waiting)).toEqual([14, 6, 22]);
    expect(r.processes.map((p) => p.response)).toEqual([0, 6, 10]);
    expect(r.processes.map((p) => p.finalQueue)).toEqual([1, 0, 2]);
    expect(r.avgWaiting).toBe(14);
    expect(r.answer).toBe('Average waiting 14, turnaround 32.67, response 5.333; all done at 56. 3 demotions, 0 preemptions; P3 sank to Q2.');
  });

  it('a new arrival preempts a process running from a lower queue', () => {
    const r = run('0, 10', '12, 3', '4');
    expect(segs(r)).toEqual(['P1@Q0:0-4:demoted', 'P1@Q1:4-10:preempted', 'P2@Q0:10-13:done', 'P1@Q1:13-15:done']);
    expect(r.preemptions).toBe(1);
    expect(r.processes[0]!.completion).toBe(15);
  });

  it('shows idle time before late arrivals', () => {
    const r = run('3, 20', '2, 2', '4');
    expect(segs(r)).toEqual(['idle@Q-1:0-3:idle', 'P1@Q0:3-5:done', 'idle@Q-1:5-20:idle', 'P2@Q0:20-22:done']);
    expect(r.answer).toBe('Average waiting 0, turnaround 2, response 0; all done at 22. 0 demotions, 0 preemptions; every process finished in Q0.');
  });

  it('a quantum longer than every burst is plain FCFS', () => {
    let seed = 9;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 6);
      const arrivals = Array.from({ length: n }, () => Math.floor(rnd() * 30));
      const bursts = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 20));
      const r = solveMlfq({ arrivals, bursts, quanta: [20] });
      const order = arrivals.map((a, i) => [a, i] as const).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      let clock = 0;
      for (const [a, i] of order) {
        clock = Math.max(clock, a) + bursts[i]!;
        expect(r.processes[i]!.completion).toBe(clock);
      }
      expect(r.demotions).toBe(0);
    }
  });

  it('all at time 0 with one quantum: one round robin pass, then FCFS in the same order', () => {
    const r = run('0, 0, 0, 0', '3, 9, 5, 12', '4');
    // Q0: P1 0-3, P2 3-7, P3 7-11, P4 11-15; Q1: P2 15-20, P3 20-21, P4 21-29.
    expect(r.processes.map((p) => p.completion)).toEqual([3, 20, 21, 29]);
  });

  it('random workloads keep the schedule consistent', () => {
    let seed = 21;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 8);
      const arrivals = Array.from({ length: n }, () => Math.floor(rnd() * 40));
      const bursts = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 30));
      const quanta = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => 1 + Math.floor(rnd() * 10));
      const r = solveMlfq({ arrivals, bursts, quanta });
      // Segments tile the timeline from 0 without gaps or overlaps.
      r.segments.forEach((s, k) => {
        expect(s.end).toBeGreaterThan(s.start);
        expect(s.start).toBe(k === 0 ? 0 : r.segments[k - 1]!.end);
        if (s.p >= 0) {
          expect(s.start).toBeGreaterThanOrEqual(arrivals[s.p]!);
          // A round-robin segment never runs longer than its quantum.
          if (s.queue < quanta.length) expect(s.end - s.start).toBeLessThanOrEqual(quanta[s.queue]!);
          if (s.reason === 'demoted') expect(s.end - s.start).toBe(quanta[s.queue]!);
        }
      });
      // Every process gets exactly its burst, and the CPU is never idle while work is waiting.
      bursts.forEach((b, i) => expect(r.segments.filter((s) => s.p === i).reduce((x, s) => x + s.end - s.start, 0)).toBe(b));
      r.segments.filter((s) => s.p < 0).forEach((s) => expect(r.processes.every((p) => p.completion <= s.start || p.arrival >= s.end)).toBe(true));
      r.processes.forEach((p) => {
        expect(p.waiting).toBeGreaterThanOrEqual(0);
        expect(p.response).toBeLessThanOrEqual(p.waiting);
      });
    }
  });

  it('names the queues', () => {
    expect(mlfqQueueName([8, 16], 0)).toBe('Q0 (RR, q = 8)');
    expect(mlfqQueueName([8, 16], 2)).toBe('Q2 (FCFS)');
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseMlfq('', '1', '4').error).toBe('Enter the arrival times as whole numbers separated by commas, such as 0, 2, 4.');
    expect(parseMlfq('0,0,0,0,0,0,0,0,0', '1,1,1,1,1,1,1,1,1', '4').error).toBe('Use at most 8 processes.');
    expect(parseMlfq('0', 'x', '4').error).toBe('Enter the burst times as whole numbers separated by commas, such as 20, 6, 30.');
    expect(parseMlfq('0, 1', '5', '4').error).toBe('Give one burst time for each of the 2 arrival times.');
    expect(parseMlfq('0', '5', '').error).toBe('Enter the time quantum of each round-robin queue, such as 8, 16.');
    expect(parseMlfq('0', '5', '1, 2, 3, 4').error).toBe('Use 1 to 3 round-robin queues; a last FCFS queue is added below them.');
    expect(parseMlfq('−1', '5', '4').error).toBe('Arrival times must be whole numbers from 0 to 1000.');
    expect(parseMlfq('0.5', '5', '4').error).toBe('Arrival times must be whole numbers from 0 to 1000.');
    expect(parseMlfq('0', '0', '4').error).toBe('Burst times must be whole numbers from 1 to 500.');
    expect(parseMlfq('0', '501', '4').error).toBe('Burst times must be whole numbers from 1 to 500.');
    expect(parseMlfq('0', '5', '0').error).toBe('Each quantum must be a whole number from 1 to 100.');
  });
});
