import { describe, expect, it } from 'vitest';
import { parseRicart, solveRicart } from '../src/ricart';

const run = (...a: Parameters<typeof parseRicart>) => {
  const p = parseRicart(...a);
  if (!p.values) throw new Error(p.error);
  return solveRicart(p.values);
};

/** An independent message-passing simulation: replies are counted one by one. */
function simulate(n: number, reqs: { proc: number; ts: number }[]) {
  const pri = (p: number) => reqs.find((q) => q.proc === p);
  const got = new Map<number, number>(reqs.map((q) => [q.proc, 0]));
  const owed = new Map<number, number[]>(reqs.map((q) => [q.proc, []]));
  let messages = 0;
  for (const q of reqs) {
    for (let j = 1; j <= n; j++) {
      if (j === q.proc) continue;
      messages++; // REQUEST
      const mine = pri(j);
      if (mine && (mine.ts < q.ts || (mine.ts === q.ts && j < q.proc))) owed.get(j)!.push(q.proc);
      else {
        messages++; // REPLY
        got.set(q.proc, got.get(q.proc)! + 1);
      }
    }
  }
  const order: number[] = [];
  const left = new Set(reqs.map((q) => q.proc));
  while (left.size) {
    const ready = [...left].filter((p) => got.get(p) === n - 1);
    expect(ready.length).toBe(1); // mutual exclusion: only one can hold every reply
    const p = ready[0]!;
    order.push(p);
    left.delete(p);
    for (const w of owed.get(p)!) {
      messages++;
      got.set(w, got.get(w)! + 1);
    }
  }
  return { order, messages };
}

describe('Ricart–Agrawala mutual exclusion', () => {
  it('orders by timestamp then process number and counts 2(N − 1) messages per request', () => {
    const r = run('5', 'P2:3 P4:1 P1:3');
    expect(r.entries.map((e) => [e.proc, e.immediate, e.deferredBy, e.repliesOnExit])).toEqual([
      [4, [1, 2, 3, 5], [], [1, 2]],
      [1, [2, 3, 5], [4], [2]],
      [2, [3, 5], [1, 4], []],
    ]);
    expect(r.entries[0]!.note).toBe('P4 (timestamp 1): all 4 other processes reply at once. With 4 replies it enters the CS, first. On exit it sends its deferred replies to P1, P2.');
    expect(r.entries[1]!.note).toBe('P1 (timestamp 3, tie broken by process number): P2, P3, P5 reply at once; P4 is ahead and defers its reply until leaving the CS. With 4 replies it enters the CS, turn 2. On exit it sends its deferred replies to P2.');
    expect(r.entries[2]!.note).toBe('P2 (timestamp 3, tie broken by process number): P3, P5 reply at once; P1, P4 are ahead and defer their replies until leaving the CS. With 4 replies it enters the CS, turn 3. On exit it owes no replies.');
    expect(r.answer).toBe('CS order: P4 (1), P1 (3), P2 (3). 3 requests × 2(N − 1) = 24 messages; 3 replies were deferred.');
    expect([r.lamport, r.central]).toEqual([36, 9]);
  });

  it('a single request gets every reply at once', () => {
    const r = run('2', 'P2:7');
    expect(r.answer).toBe('CS order: P2 (7). 1 request × 2(N − 1) = 2 messages; 0 replies were deferred.');
    expect(r.entries[0]!.note).toBe('P2 (timestamp 7): the other process replies at once. With 1 reply it enters the CS, first. On exit it owes no replies.');
  });

  it('matches a reply-by-reply simulation on random requests', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 7);
      const procs = Array.from({ length: n }, (_, i) => i + 1).filter(() => rnd() < 0.7);
      if (!procs.length) procs.push(1);
      const reqs = procs.map((proc) => ({ proc, ts: 1 + Math.floor(rnd() * 5) }));
      const r = run(String(n), reqs.map((q) => `P${q.proc}:${q.ts}`).join(' '));
      const sim = simulate(n, reqs);
      expect(r.entries.map((e) => e.proc)).toEqual(sim.order);
      expect(r.messages).toBe(sim.messages);
      expect(r.entries.reduce((s, e) => s + e.deferredBy.length, 0)).toBe(r.deferred);
    }
  });

  it('clear mistakes', () => {
    expect(parseRicart('1', 'P1:1').error).toBe('The system has 2 to 8 processes (a whole number).');
    expect(parseRicart('9', 'P1:1').error).toBe('The system has 2 to 8 processes (a whole number).');
    expect(parseRicart('3', ' ').error).toBe('Type at least one request, such as P1:3 P2:5.');
    expect(parseRicart('3', 'P1-3').error).toBe('"P1-3" is not a request. Write the process and its timestamp, such as P2:5.');
    expect(parseRicart('3', 'P4:2').error).toBe('P4 is not one of the 3 processes P1 to P3.');
    expect(parseRicart('3', 'P0:2').error).toBe('P0 is not one of the 3 processes P1 to P3.');
    expect(parseRicart('3', 'P1:0').error).toBe('Timestamps are whole numbers from 1 to 99.');
    expect(parseRicart('3', 'P1:100').error).toBe('Timestamps are whole numbers from 1 to 99.');
    expect(parseRicart('3', 'P1:2, p1:4').error).toBe('P1 asks twice. A process has one request at a time.');
  });
});
