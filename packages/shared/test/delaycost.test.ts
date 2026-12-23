import { describe, expect, it } from 'vitest';
import { delayPlan, parseDelay, solveDelay } from '../src/delaycost';

const run = (text: string, rule = 'wsjf') => {
  const p = parseDelay({ text, rule });
  if (!p.values) throw new Error(p.error);
  return solveDelay(p.values);
};

describe('Cost of delay and WSJF', () => {
  it('a small backlog by hand', () => {
    const text = 'A 1 10\nB 4 3\nC 10 1';
    // A, B, C: 1×10 + 4×13 + 10×14; C, B, A: 10×1 + 4×4 + 1×14.
    expect(run(text, 'typed').chosen.total).toBe(202);
    expect(run(text).chosen.total).toBe(40);
    expect(run(text, 'typed').answer).toBe('A, B, C: the delay costs 202 in all. The best order, C, B, A, costs 40.');
    expect(run(text).answer).toBe('C, B, A: the delay costs 40 in all. No order costs less.');
    expect(run(text, 'typed').lines[3]).toBe('Swap A and B: A waits 3 weeks longer (+3) and B is ready 10 weeks sooner (−40). That saves 37.');
  });

  it('neither the shortest nor the most costly job has to come first', () => {
    const text = 'Long 9 9\nTiny 1 2\nGood 6 3';
    expect(run(text).chosen.rows.map((r) => r.job)).toEqual([2, 0, 1]);
    expect(run(text, 'short').chosen.total).toBeGreaterThan(run(text).chosen.total);
    expect(run(text, 'value').chosen.total).toBeGreaterThan(run(text).chosen.total);
  });

  it('beats every order of 300 random backlogs, and the swap line is right', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const orders = (xs: number[]): number[][] => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map((o) => [x, ...o])));
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const text = Array.from({ length: n }, (_, i) => `J${i} ${Math.floor(rnd() * 12)} ${1 + Math.floor(rnd() * 8)}`).join('\n');
      const r = run(text, 'typed');
      const jobs = r.input.jobs;
      const least = Math.min(...orders(jobs.map((_, i) => i)).map((o) => delayPlan(jobs, o, 'typed').total));
      expect(r.best.total).toBe(least);
      const m = /That saves (\d+)/.exec(r.lines[3]!);
      expect(m === null).toBe(r.chosen.total === least);
      if (m) {
        const names = /Swap (J\d) and (J\d)/.exec(r.lines[3]!)!.slice(1).map((x) => Number(x[1]));
        const swapped = jobs.map((_, i) => (i === names[0] ? names[1]! : i === names[1] ? names[0]! : i));
        expect(r.chosen.total - delayPlan(jobs, swapped, 'typed').total).toBe(Number(m[1]));
      }
    }
  });

  it('clear mistakes', () => {
    const e = (text: string) => parseDelay({ text, rule: 'wsjf' }).error;
    expect(e('A 1 2')).toBe('Type at least two jobs, one on each line.');
    expect(e(Array.from({ length: 9 }, (_, i) => `J${i} 1 1`).join('\n'))).toBe('Use at most 8 jobs.');
    expect(e('A 1 2\nB 3')).toBe('"B 3" is not a job. Write a name, the cost of delay for each week and the weeks of work, such as Login 8 2.');
    expect(e('A 1 2\nA 3 1')).toBe('The name A is there twice.');
    expect(e('Authentication 1 2\nB 3 1')).toBe('The name "Authentication" is too long. Use at most 10 letters.');
    expect(e('A -1 2\nB 3 1')).toBe('A: the cost of delay must be 0 to 10000.');
    expect(e('A 1 0\nB 3 1')).toBe('A: the work must be 0.1 to 100 weeks.');
  });
});
