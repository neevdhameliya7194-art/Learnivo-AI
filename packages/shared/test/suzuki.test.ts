import { describe, expect, it } from 'vitest';
import { parseSuzuki, solveSuzuki } from '../src/suzuki';

const run = (...a: Parameters<typeof parseSuzuki>) => {
  const p = parseSuzuki(...a);
  if (!p.values) throw new Error(p.error);
  return solveSuzuki(p.values);
};

describe('Suzuki–Kasami token', () => {
  it('passes the token along the queue: N messages for each visit', () => {
    const r = run('4', '1', '3', 'P2@0, P3@1, P4@2');
    // P1 holds the token: request arrives at 1, token arrives at 2, P2 leaves at 5.
    expect(r.visits.map((v) => [v.proc, v.asked, v.enter, v.leave, v.messages])).toEqual([
      [2, 0, 2, 5, 4],
      [3, 1, 6, 9, 4],
      [4, 2, 10, 13, 4],
    ]);
    expect(r.answer).toBe('Order: P2, P3, P4. 3 visits with 12 messages, all finished at time 13.');
    expect(r.rows.at(-1)!.ln).toEqual([0, 1, 1, 1]);
  });

  it('the holder enters without a message', () => {
    const r = run('3', '2', '2', 'P1@0');
    expect(r.answer).toBe('Order: P1. 1 visit with 0 messages, all finished at time 2.');
    expect(r.rows[0]!.note).toBe('P1 wants the CS and has the token already. It enters at once, without a message.');
  });

  it('the queue follows process numbers from the leaving process, not the time of asking', () => {
    const r = run('4', '1', '10', 'P1@0, P4@1, P2@3');
    expect(r.visits.map((v) => v.proc)).toEqual([1, 2, 4]);
    expect(r.rows.find((x) => x.note.startsWith('P1 leaves'))!.note).toBe('P1 leaves the CS and sets LN[P1] = 0. Waiting and not yet in the queue: P2, P4. The token goes to P2, the head of the queue; P4 stays in it.');
  });

  it('a second wish of a busy process waits for its own turn', () => {
    const r = run('3', '1', '4', 'P2@0, P2@3, P3@3');
    expect(r.visits.map((v) => [v.proc, v.asked, v.enter])).toEqual([
      [2, 0, 2],
      [3, 3, 7],
      [2, 6, 12],
    ]);
  });

  it('one inside at a time, everyone served, 0 or N messages, token never lost: 400 random runs', () => {
    let seed = 11;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    let free = 0;
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(5);
      const [d, c] = [1 + rnd(5), 1 + rnd(8)];
      const req = [...new Set(Array.from({ length: 1 + rnd(9) }, () => `P${1 + rnd(n)}@${rnd(40)}`))];
      const r = run(String(n), String(d), String(c), req.join(', '));
      expect(r.visits.length).toBe(req.length);
      for (let i = 1; i < r.visits.length; i++) expect(r.visits[i]!.enter).toBeGreaterThanOrEqual(r.visits[i - 1]!.leave);
      const count = r.moves.length * n;
      expect(r.messages).toBe(count);
      // Follow the token on its own: it always leaves from the place where it last arrived.
      let at = 1;
      for (const m of r.moves) {
        expect(m.from).toBe(at);
        expect(m.arrives - m.sent).toBe(d);
        at = m.to;
      }
      for (const v of r.visits) {
        expect([0, n]).toContain(v.messages);
        // Without the token: the request and the token both travel, unless the token was already on its way.
        if (v.messages) expect(v.enter - v.asked).toBeGreaterThanOrEqual(d);
        else free++;
      }
      // At the end every process that asked with messages has been served as often as it asked.
      const last = r.rows.at(-1)!;
      for (let j = 0; j < n; j++) expect(last.ln[j]).toBe(r.visits.filter((v) => v.proc === j + 1 && v.messages).length);
      // The token is passed on only for a request that is newer than the last one served.
      for (const m of r.moves) expect(r.rows.some((x) => x.t === m.sent && x.rn[m.from - 1]![m.to - 1] === x.ln[m.to - 1]! + 1)).toBe(true);
      for (const row of r.rows) if (row.inside) expect(row.holder).toBe(row.inside);
    }
    expect(free).toBeGreaterThan(50);
  });

  it('clear mistakes', () => {
    expect(parseSuzuki('1', '1', '1', 'P1@0').error).toBe('Use 2 to 6 processes (a whole number).');
    expect(parseSuzuki('3', '0', '1', 'P1@0').error).toBe('A message takes 1 to 10 time units (a whole number).');
    expect(parseSuzuki('3', '1', 'x', 'P1@0').error).toBe('A visit to the critical section takes 1 to 20 time units (a whole number).');
    expect(parseSuzuki('3', '1', '1', ' ').error).toBe('Type who asks and when, such as P2@0, P3@1.');
    expect(parseSuzuki('3', '1', '1', Array.from({ length: 11 }, (_, i) => `P1@${i}`).join(',')).error).toBe('Use at most 10 requests.');
    expect(parseSuzuki('3', '1', '1', 'P2').error).toBe('"P2" is not a request. Write the process and the time, such as P2@0.');
    expect(parseSuzuki('3', '1', '1', 'P5@0').error).toBe('"P5@0": there is no P5. The processes are P1 to P3.');
    expect(parseSuzuki('3', '1', '1', 'P2@61').error).toBe('"P2@61": the time can be 0 to 60.');
    expect(parseSuzuki('3', '1', '1', 'P2@4, p2@4').error).toBe('P2 asks twice at time 4. Give each request its own time.');
  });
});
