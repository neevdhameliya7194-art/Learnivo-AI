import { describe, expect, it } from 'vitest';
import { parseRaft, raftCopy, solveRaft, type RaftServer } from '../src/raftlog';

const run = (...a: Parameters<typeof parseRaft>) => {
  const p = parseRaft(...a);
  if (!p.values) throw new Error(p.error);
  return solveRaft(p.values);
};
const winners = (r: ReturnType<typeof run>) => r.canWin.map((i) => r.input.servers[i]!.name).join(' ');

describe('Raft logs', () => {
  it('commits what a majority has from the current term', () => {
    const r = run('S1: 1 1 2 3 3\nS2: 1 1 2 3\nS3: 1 1 2 3 3\nS4: 1 1\nS5: 1 1 2', 'S1', '3');
    expect(r.copies).toEqual([5, 5, 4, 3, 2]);
    expect(r.commit).toBe(4);
    expect(winners(r)).toBe('S1 S2 S3');
    expect(r.answer).toBe('Entries 1 to 4 are committed. If S1 fails, only S1, S2 and S3 can be the next leader.');
  });

  it('an old entry on a majority is not committed by counting (the known trap)', () => {
    const r = run('S1: 1 2 4\nS2: 1 2\nS3: 1 2\nS4: 1\nS5: 1 3', 'S1', '4');
    expect([r.onMajority, r.commit]).toEqual([2, 0]);
    expect(r.commitNote).toContain('Entry 2 is on 3 of 5 servers, but it was made in term 2, not in term 4.');
    expect(r.commitNote).toContain('S5 could still win an election and replace it.');
    // S5 can win with S2, S3 and S4 and would replace entry 2.
    expect(r.elections[4]!.note).toBe('S5 asks for votes. Its log ends with term 3 at index 2. Yes: S2, S3, S4 and S5. No: S1. 4 of 5 votes, 3 needed: S5 can win.');
    expect(run('S1: 1 2 4\nS2: 1 2 4\nS3: 1 2 4\nS4: 1\nS5: 1 3', 'S1', '4')).toMatchObject({ commit: 3, canWin: [0, 1, 2] });
  });

  it('a longer log with an older term loses', () => {
    const r = run('A: 1 1 1 1 1\nB: 1 2\nC: 1 2', 'B', '2');
    expect(r.elections.map((e) => e.wins)).toEqual([false, true, true]);
    expect(r.elections[0]!.votes[1]!.why).toBe('last term 1 is older than 2');
  });

  it('on random Raft histories a committed entry is in every log that can win', () => {
    let seed = 17;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    let committed = 0;
    for (let t = 0; t < 400; t++) {
      const n = 3 + rnd(5);
      const servers: RaftServer[] = Array.from({ length: n }, (_, i) => ({ name: `S${i + 1}`, log: [] }));
      let safe: number[] = [];
      let leader = 0;
      for (let term = 1; term <= 6; term++) {
        // An honest election: a random server that the vote rule allows.
        const can = solveRaft({ servers, leader, term }).canWin;
        leader = can[rnd(can.length)]!;
        const own = servers[leader]!;
        // Whatever was committed before must be in the new leader's log.
        expect(own.log.slice(0, safe.length)).toEqual(safe);
        for (let k = rnd(3); k > 0 && own.log.length < 12; k--) own.log.push(term);
        for (const s of servers) if (s !== own && rnd(2)) s.log = raftCopy(s.log, own.log, Math.max(0, own.log.length - rnd(2)));
        const p = parseRaft(servers.map((s) => `${s.name}: ${s.log.join(' ')}`).join('\n'), own.name, String(term));
        expect(p.error).toBeUndefined();
        const r = solveRaft(p.values!);
        if (r.commit > safe.length) (safe = own.log.slice(0, r.commit)), committed++;
        for (const w of r.canWin) expect(servers[w]!.log.slice(0, r.commit)).toEqual(own.log.slice(0, r.commit));
      }
    }
    expect(committed).toBeGreaterThan(200);
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseRaft>) => parseRaft(...a).error;
    expect(e('A: 1\nB: 1', 'A', '1')).toBe('Type 3 to 7 servers, one per line, such as S1: 1 1 2.');
    expect(e('A 1\nB: 1\nC: 1', 'A', '1')).toBe('"A 1" is not a server. Write a short name, a colon and the terms of its entries, such as S1: 1 1 2.');
    expect(e('A: 1\nA: 1\nC: 1', 'A', '1')).toBe('Server A is there twice.');
    expect(e('A: 1 1 1 1 1 1 1 1 1 1 1 1 1\nB: 1\nC: 1', 'A', '1')).toBe('A: use at most 12 entries.');
    expect(e('A: 0\nB: 1\nC: 1', 'A', '1')).toBe('A: every term must be a whole number from 1 to 99.');
    expect(e('A: 2 1\nB: 1\nC: 1', 'A', '2')).toBe('A: terms can never go down inside a log.');
    expect(e('A: 1 3\nB: 2 3\nC: 1', 'A', '3')).toBe('A and B both have term 3 at index 2, but differ before it. Raft never lets this happen.');
    expect(e('A: 1\nB: 1\nC: 1', 'D', '1')).toBe('The leader must be one of the servers.');
    expect(e('A: 1\nB: 1\nC: 1', 'A', '0')).toBe('The current term must be a whole number from 1 to 99.');
    expect(e('A: 1\nB: 1 3\nC: 1', 'A', '2')).toBe('B has an entry of term 3, but the current term is only 2.');
    expect(e('A: 1\nB: 1 3\nC: 1', 'A', '3')).toBe('B has an entry of term 3 that the leader A does not have. Only the leader makes entries in its term.');
  });
});
