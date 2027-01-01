import { describe, expect, it } from 'vitest';
import { parseBully, solveBully } from '../src/bully';

const run = (...a: Parameters<typeof parseBully>) => {
  const p = parseBully(...a);
  if (!p.values) throw new Error(p.error);
  return solveBully(p.values);
};

describe('Bully election', () => {
  it('textbook: 8 processes, P8 crashed, P5 notices', () => {
    const r = run('8', '8', '5');
    expect(r.winner).toBe(7);
    expect(r.electors).toEqual([5, 6, 7]);
    expect([r.election, r.ok, r.coordinator, r.total]).toEqual([6, 3, 6, 15]);
    expect(r.ring).toBe(14);
    expect(r.steps[0]!.note).toBe('P5 notices the coordinator is down and sends ELECTION to P6, P7, P8. P6, P7 answer OK, so P5 drops out and waits. P8 has crashed and stays silent.');
    expect(r.steps[1]!.note).toBe('P6, having answered OK, sends ELECTION to P7, P8. P7 answers OK, so P6 drops out and waits. P8 has crashed and stays silent.');
    expect(r.steps[2]!.note).toBe('P7, having answered OK, sends ELECTION to P8. No OK comes back before the timeout, so P7 wins.');
    expect(r.steps[3]!.note).toBe('P7 sends COORDINATOR to P1, P2, P3, P4, P5, P6.');
    expect(r.answer).toBe('P7 becomes the coordinator after 3 elections: 6 ELECTION, 3 OK and 6 COORDINATOR messages, 15 in all.');
  });

  it('the highest live process notices: it wins at once', () => {
    const r = run('5', '', '5');
    expect(r.electors).toEqual([5]);
    expect([r.election, r.ok, r.coordinator]).toEqual([0, 0, 4]);
    expect(r.steps[0]!.note).toBe('P5 notices the coordinator is down and is the highest process, so it wins at once without sending any ELECTION.');
  });

  it('crashed lower processes still get the COORDINATOR message', () => {
    const r = run('6', '2, P6, 4', '1');
    expect(r.input.crashed).toEqual([2, 4, 6]);
    expect(r.winner).toBe(5);
    expect(r.steps.at(-1)!.note).toBe('P5 sends COORDINATOR to P1, P2, P3, P4; the 2 live ones record P5 as the new coordinator.');
    expect(r.answer).toBe('P5 becomes the coordinator after 3 elections: 9 ELECTION, 3 OK and 4 COORDINATOR messages, 16 in all.');
  });

  it('worst case n live, lowest starts: n(n−1)/2 ELECTION and OK, n−1 COORDINATOR', () => {
    for (let n = 2; n <= 12; n++) {
      const r = run(String(n), '', '1');
      expect(r.election).toBe((n * (n - 1)) / 2);
      expect(r.ok).toBe((n * (n - 1)) / 2);
      expect(r.coordinator).toBe(n - 1);
    }
  });

  it('only the top process crashed and P1 starts: n(n−1)/2 ELECTION, (n−1)(n−2)/2 OK', () => {
    for (let n = 3; n <= 12; n++) {
      const r = run(String(n), String(n), '1');
      expect([r.election, r.ok, r.coordinator]).toEqual([(n * (n - 1)) / 2, ((n - 1) * (n - 2)) / 2, n - 2]);
    }
  });

  it('matches a message-by-message simulation on random cases', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 11);
      const dead = new Set<number>();
      for (let p = 1; p <= n; p++) if (rnd() < 0.3) dead.add(p);
      const live = [...Array(n)].map((_, i) => i + 1).filter((p) => !dead.has(p));
      if (!live.length) continue;
      const init = live[Math.floor(rnd() * live.length)]!;
      // Queue simulation: each process that receives an ELECTION (or starts) holds one election once.
      const held = new Set<number>();
      const queue = [init];
      let el = 0;
      let ok = 0;
      let winner = 0;
      while (queue.length) {
        const p = queue.shift()!;
        if (held.has(p)) continue;
        held.add(p);
        let answered = false;
        for (let q = p + 1; q <= n; q++) {
          el++;
          if (!dead.has(q)) {
            ok++;
            answered = true;
            queue.push(q);
          }
        }
        if (!answered) winner = p;
      }
      const r = solveBully({ n, crashed: [...dead].sort((a, b) => a - b), initiator: init });
      expect([r.winner, r.election, r.ok, r.coordinator]).toEqual([winner, el, ok, winner - 1]);
      expect(r.winner).toBe(Math.max(...live));
      expect(r.electors.length).toBe(held.size);
    }
  });

  it('clear mistakes', () => {
    expect(parseBully('1', '', '1').error).toBe('Use 2 to 12 processes (a whole number).');
    expect(parseBully('', '', '1').error).toBe('Use 2 to 12 processes (a whole number).');
    expect(parseBully('13', '', '1').error).toBe('Use 2 to 12 processes (a whole number).');
    expect(parseBully('6', '9', '1').error).toBe('"9" is not a process. Crashed processes are numbers from 1 to 6, such as 8 or P7.');
    expect(parseBully('6', 'x', '1').error).toBe('"X" is not a process. Crashed processes are numbers from 1 to 6, such as 8 or P7.');
    expect(parseBully('6', '', '0').error).toBe('The process that starts the election is a number from 1 to 6.');
    expect(parseBully('6', '', '').error).toBe('The process that starts the election is a number from 1 to 6.');
    expect(parseBully('6', '6', 'P6').error).toBe('P6 has crashed, so it cannot start an election. Pick a live process.');
    expect(parseBully('6', '', 'p3').values).toEqual({ n: 6, crashed: [], initiator: 3 });
  });
});
