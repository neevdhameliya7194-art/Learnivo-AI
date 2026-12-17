import { describe, expect, it } from 'vitest';
import { parsePriInv, solvePriInv, type PriInvProtocol } from '../src/priinv';

const run = (...a: Parameters<typeof parsePriInv>) => {
  const p = parsePriInv(...a);
  if (!p.values) throw new Error(p.error);
  return solvePriInv(p.values);
};
const CLASSIC = 'L 1 0 NRRRN; M 2 2 NNNN; H 3 3 NRN';

describe('Priority inversion', () => {
  it('the classic case: a medium task delays the high one until inheritance or the ceiling stops it', () => {
    const none = run('none', CLASSIC);
    expect(none.answer).toBe('No protocol: H finishes at t = 11, a response time of 8, after 5 units of priority inversion.');
    expect(none.slots.map((s) => s.run)).toEqual([0, 0, 1, 2, 1, 1, 1, 0, 0, 2, 2, 0]);
    expect(none.slots[4]!.note).toBe('t = 4: H needs R, held by L, so it waits. M runs. Priority inversion: H is more urgent but waiting.');
    const pip = run('pip', CLASSIC);
    expect(pip.answer).toBe('Priority inheritance: H finishes at t = 8, a response time of 5, after 2 units of priority inversion.');
    expect(pip.slots[4]!.note).toBe('t = 4: H needs R, held by L, so it waits. L runs inside R at priority 3 (base 1), inherited from H. Priority inversion: M and H are more urgent but waiting.');
    expect(pip.slots[4]!.effective).toEqual([3, 2, 3]);
    const pcp = run('pcp', CLASSIC);
    expect(pcp.answer).toBe('Priority ceiling: H finishes at t = 7, a response time of 4, after 1 unit of priority inversion.');
    expect(pcp.ceiling).toBe(3);
    expect(pcp.slots[1]!.note).toBe('t = 1: L runs, locking R at priority 3 (base 1), the ceiling of R.');
    expect(pcp.tasks.map((k) => k.finish)).toEqual([12, 11, 7]);
    expect(pcp.tasks[2]!.blockedFor).toBe(0);
  });

  it('idles when nothing is ready and reports an unlock', () => {
    const r = run('none', 'A 2 2 RN; B 1 0 N');
    expect(r.slots[1]!.note).toBe('t = 1: Nothing is ready: the processor is idle.');
    expect(r.slots[2]!.note).toBe('t = 2: A arrives. A runs, locking R. A unlocks R.');
    expect(r.answer).toBe('No protocol: A finishes at t = 4, a response time of 2, after 0 units of priority inversion.');
  });

  it('without any R all three protocols match a plain fixed-priority scheduler', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 60; t++) {
      const k = 2 + Math.floor(rnd() * 3);
      const tasks = Array.from({ length: k }, (_, i) => ({ name: `T${i}`, priority: i + 1, arrival: Math.floor(rnd() * 6), len: 1 + Math.floor(rnd() * 5) }));
      const text = tasks.map((x) => `${x.name} ${x.priority} ${x.arrival} ${'N'.repeat(x.len)}`).join('; ');
      // Brute force: at each unit run the highest-priority ready task.
      const left = tasks.map((x) => x.len);
      const expected: number[] = [];
      for (let time = 0; left.some((l) => l > 0); time++) {
        let best = -1;
        tasks.forEach((x, i) => {
          if (x.arrival <= time && left[i]! > 0 && (best < 0 || x.priority > tasks[best]!.priority)) best = i;
        });
        expected.push(best);
        if (best >= 0) left[best]!--;
      }
      for (const p of ['none', 'pip', 'pcp'] as PriInvProtocol[]) expect(run(p, text).slots.map((s) => s.run)).toEqual(expected);
    }
  });

  it('keeps R exclusive, runs every step once, and bounds blocking of the top task by one critical section, before it starts under the ceiling', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 150; t++) {
      const k = 2 + Math.floor(rnd() * 3);
      const scripts = Array.from({ length: k }, () => Array.from({ length: 1 + Math.floor(rnd() * 7) }, () => (rnd() < 0.45 ? 'R' : 'N')).join(''));
      const text = scripts.map((s, i) => `T${i} ${i + 1} ${Math.floor(rnd() * 5)} ${s}`).join('; ');
      const longestLowerCs = Math.max(0, ...scripts.slice(0, -1).flatMap((s) => (s.match(/R+/g) ?? []).map((m) => m.length)));
      for (const p of ['none', 'pip', 'pcp'] as PriInvProtocol[]) {
        const r = run(p, text);
        scripts.forEach((s, i) => expect(r.slots.filter((x) => x.run === i).length).toBe(s.length));
        // While one task is inside R, no other task may run an R step.
        let owner = -1;
        for (const sl of r.slots) {
          if (sl.run >= 0 && sl.critical) {
            if (owner >= 0) expect(sl.run).toBe(owner);
            owner = sl.run;
            const steps = r.slots.filter((x) => x.run === owner && x.time <= sl.time).length;
            if (scripts[owner]![steps] !== 'R') owner = -1;
          }
        }
        if (p !== 'none' && scripts.at(-1)!.includes('R')) expect(r.tasks.at(-1)!.inversion).toBeLessThanOrEqual(longestLowerCs);
        if (p === 'pcp') {
          // Immediate ceiling: the top task is delayed at most once, before it first runs.
          const top = k - 1;
          const first = r.slots.find((x) => x.run === top)!.time;
          expect(r.tasks[top]!.blockedFor).toBe(0);
          const later = r.slots.filter((x) => x.time > first && x.time < r.tasks[top]!.finish && x.run !== top);
          expect(later).toEqual([]);
        }
      }
    }
  });

  it('clear mistakes', () => {
    expect(parsePriInv('none', ' ').error).toBe('Type one task per part, such as "L 1 0 NRRN; H 3 2 NRN".');
    expect(parsePriInv('none', 'A 1 0 N; B 2 0 N; C 3 0 N; D 4 0 N; E 5 0 N; F 6 0 N').error).toBe('Use at most 5 tasks.');
    expect(parsePriInv('none', 'A 1 0').error).toBe('"A 1 0" needs four parts: name, priority, arrival time and steps.');
    expect(parsePriInv('none', '1A 1 0 N').error).toBe('"1A" is not a task name. Use a letter and up to two more letters or digits.');
    expect(parsePriInv('none', 'A 1 0 N; a 2 0 N').error).toBe('Task a appears twice.');
    expect(parsePriInv('none', 'A 0 0 N').error).toBe('The priority of A must be a whole number from 1 to 9 (bigger is more urgent).');
    expect(parsePriInv('none', 'A 2 0 N; B 2 0 N').error).toBe('Two tasks have priority 2. Give every task a different priority.');
    expect(parsePriInv('none', 'A 2 21 N').error).toBe('The arrival time of A must be a whole number from 0 to 20.');
    expect(parsePriInv('none', 'A 2 0 NXN').error).toBe('The steps of A use only N (normal work) and R (one unit holding lock R).');
    expect(parsePriInv('none', 'A 2 0 NNNNNNNNNNNNN').error).toBe('Give A at most 12 steps.');
  });
});
