import { describe, expect, it } from 'vitest';
import { parseJobSeq, solveJobSeq, type JobSeqJob } from '../src/jobseq';

const run = (text: string) => {
  const p = parseJobSeq(text);
  if (!p.values) throw new Error(p.error);
  return solveJobSeq(p.values);
};

/** Best profit over every subset; a subset fits when, for each t, at most t of its jobs are due by t. */
const brute = (jobs: JobSeqJob[]) => {
  let best = 0;
  for (let mask = 0; mask < 1 << jobs.length; mask++) {
    const set = jobs.filter((_, i) => mask & (1 << i));
    let fits = true;
    for (let t = 1; t <= 10; t++) if (set.filter((j) => j.deadline <= t).length > t) fits = false;
    if (fits) best = Math.max(best, set.reduce((s, j) => s + j.profit, 0));
  }
  return best;
};

describe('Job sequencing with deadlines', () => {
  it('the textbook jobs: (100, 2), (10, 1), (15, 2), (27, 1) earn 127', () => {
    const r = run('J1 100 2\nJ2 10 1\nJ3 15 2\nJ4 27 1');
    expect(r.profit).toBe(127);
    expect(r.slots).toEqual(['J4', 'J1']);
    expect(r.dropped).toEqual(['J3', 'J2']);
    expect(r.answer).toBe('Best profit 127: do J4, J1 in that order, and drop J3, J2.');
    expect(r.steps[2]!.note).toBe('J3, profit 15, deadline 2. Slots 2, 1 are taken, so J3 cannot finish in time and is dropped.');
  });

  it('puts each job as late as it can, leaving early slots for others', () => {
    const r = run('A 20 2; B 15 2; C 10 1; D 5 3; E 1 3');
    expect(r.profit).toBe(40);
    expect(r.slots).toEqual(['B', 'A', 'D']);
    expect(r.steps[1]!.tried).toEqual([2, 1]);
    expect(r.steps[1]!.note).toContain('Slot 2 is taken, so it goes in slot 1.');
    expect(r.byDeadline).toBeLessThan(r.profit);
  });

  it('may leave slots empty, and says when every job fits', () => {
    const r = run('A 5 4');
    expect(r.slots).toEqual([null, null, null, 'A']);
    expect(r.answer).toBe('Best profit 5: do A. Every job fits.');
  });

  it('matches every subset tried, on random jobs', () => {
    let seed = 9;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let t = 0; t < 300; t++) {
      const jobs = Array.from({ length: 1 + rnd(9) }, (_, i) => ({ name: `J${i}`, profit: 1 + rnd(40), deadline: 1 + rnd(6) }));
      const r = solveJobSeq({ jobs });
      expect(r.profit).toBe(brute(jobs));
      expect(r.byDeadline).toBeLessThanOrEqual(r.profit);
      r.slots.forEach((name, i) => name && expect(jobs.find((j) => j.name === name)!.deadline).toBeGreaterThan(i));
      expect(r.done.reduce((s, n) => s + jobs.find((j) => j.name === n)!.profit, 0)).toBe(r.profit);
      expect(r.done.length + r.dropped.length).toBe(jobs.length);
    }
  });

  it('explains mistakes', () => {
    const e = (t: string) => parseJobSeq(t).error;
    expect(e(' ')).toBe('Type one job on each line: name, profit, deadline, like A 100 2.');
    expect(e('A 5')).toBe('"A 5" is not a job. Write a short name, the profit and the deadline as whole numbers, like A 100 2.');
    expect(e('A 5 1\nA 6 2')).toBe('There are two jobs called A.');
    expect(e('A 0 1')).toBe('The profit of A must be from 1 to 100000.');
    expect(e('A 5 11')).toBe('The deadline of A must be from 1 to 10.');
    expect(e(Array.from({ length: 11 }, (_, i) => `J${i} 5 1`).join('\n'))).toBe('Use at most 10 jobs.');
  });
});
