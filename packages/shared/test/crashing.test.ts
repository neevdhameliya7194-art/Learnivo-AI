import { describe, expect, it } from 'vitest';
import { crashNote, crashSchedule, crashSlope, parseCrashing, solveCrashing, type CrashActivity } from '../src/crashing';

const run = (t: string, perDay = '100') => {
  const p = parseCrashing(t, perDay);
  if (!p.values) throw new Error(p.error);
  return solveCrashing(p.values.acts, p.values.perDay);
};
const error = (t: string, perDay = '100') => parseCrashing(t, perDay).error;

const BRIDGE = 'A - 3 1 0 10\nB - 5 4 0 20\nM A 3 1 0 2\nC A 5 4 0 20\nD B,M 3 1 0 10';

describe('Project crashing', () => {
  it('one chain: the cheapest day first, and the total falls until a day costs too much', () => {
    const r = run('A - 5 3 100 180\nB A 4 2 200 440', '100');
    expect(r.acts.map(crashSlope)).toEqual([40, 120]);
    expect(r.plans.map((p) => [p.duration, p.direct, p.total])).toEqual([[9, 300, 1200], [8, 340, 1140], [7, 380, 1080], [6, 500, 1100], [5, 620, 1120]]);
    expect(r.answer).toBe('The cheapest plan takes 7 days and costs 1080. The shortest takes 5 days and costs 1120.');
    expect(crashNote(r, 2)).toBe('Cut A by 1 day: 40 more direct cost, 100 less indirect cost. Now 7 days, total 1080. This is the lowest total.');
  });

  it('two critical paths must both get shorter', () => {
    const r = run('A - 5 4 100 150\nB - 5 4 100 130\nC A,B 2 1 50 140');
    expect(r.plans[1]!.change).toEqual([-1, -1, 0]);
    expect(crashNote(r, 1)).toBe('Cut A and B by 1 day: 80 more direct cost, 100 less indirect cost. Now 6 days, total 930.');
    expect(r.best).toBe(r.plans[2]);
    expect(r.plans[2]!.change).toEqual([0, 0, -1]);
  });

  it('gives a day back when that is cheaper', () => {
    // M is cut first. Then A–C and B–D are critical too, and cutting A and D shortens A–M–D twice.
    const r = run(BRIDGE);
    expect(r.plans[1]!.change).toEqual([0, 0, -1, 0, 0]);
    expect(r.plans[2]!.change).toEqual([-1, 0, 1, 0, -1]);
    expect(crashNote(r, 2)).toBe('Cut A and D by 1 day and give M 1 day back: 9 more direct cost, 100 less indirect cost. Now 7 days, total 710.');
  });

  it('random projects: every plan is the cheapest for its length, by trying all lengths', () => {
    let seed = 9;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    let back = 0;
    const bridge = [[], [], [0], [0], [1, 2]];
    for (let t = 0; t < 400; t++) {
      // Every second project has the shape in which a day can be given back.
      const n = t % 2 ? 5 : 4 + rnd(3);
      const acts: CrashActivity[] = Array.from({ length: n }, (_, i) => {
        const outer = t % 2 === 1 && (i === 1 || i === 3);
        const normal = t % 2 ? (outer ? 4 + rnd(3) : 3 + rnd(2)) : 1 + rnd(5);
        const crash = outer ? normal - 1 : t % 2 ? 1 : Math.max(1, normal - rnd(4));
        const base = rnd(50);
        return { name: `A${i}`, after: t % 2 ? bridge[i]! : Array.from({ length: i }, (_, j) => j).filter(() => rnd(10) < 4), normal, crash, normalCost: base, crashCost: base + (normal - crash) * (outer ? 20 : 1 + rnd(t % 2 ? 6 : 20)) };
      });
      const r = solveCrashing(acts, 10);
      const cheapest = new Map<number, number>();
      const days = acts.map((a) => a.normal);
      const all = (i: number, cost: number) => {
        if (i === n) {
          const d = crashSchedule(acts, days).duration;
          if (cost < (cheapest.get(d) ?? Infinity)) cheapest.set(d, cost);
          return;
        }
        for (let d = acts[i]!.crash; d <= acts[i]!.normal; d++) {
          days[i] = d;
          all(i + 1, cost + acts[i]!.normalCost + (d === acts[i]!.normal ? 0 : (acts[i]!.normal - d) * crashSlope(acts[i]!)));
        }
        days[i] = acts[i]!.normal;
      };
      all(0, 0);
      expect(r.plans.at(-1)!.duration).toBe(Math.min(...cheapest.keys()));
      r.plans.forEach((p, k) => {
        expect(p.duration).toBe(r.plans[0]!.duration - k);
        expect(p.direct).toBeCloseTo(cheapest.get(p.duration)!, 6);
        if (p.change.includes(1)) back++;
      });
      expect(r.best.total).toBeCloseTo(Math.min(...[...cheapest].map(([d, c]) => c + 10 * d)), 6);
    }
    expect(back).toBeGreaterThan(3);
  });

  it('words when crashing does not pay or is impossible', () => {
    expect(run('A - 5 3 100 500\nB A 4 4 200 200', '50').lines[2]).toBe('The first day saved already costs at least as much as a day of indirect cost, so crashing does not pay.');
    const stuck = run('A - 5 5 100 100\nB A 4 4 200 200');
    expect(stuck.lines[3]).toBe('No set of cuts can shorten this project.');
    expect(stuck.lines[0]).toContain('A cannot be cut');
    expect(stuck.answer).toBe('The cheapest plan takes 9 days and costs 1200. It is also the shortest.');
  });

  it('mistakes', () => {
    const ok = 'A - 5 3 100 180';
    expect(error(ok)).toBe('Write at least 2 activities, one on each line.');
    expect(error('ABCDEFGHIJ'.split('').map((x) => `${x} - 1 1 0 0`).join('\n'))).toBe('Use at most 9 activities.');
    expect(error(`${ok}\nB A 4`)).toBe('“B A 4” needs 6 parts: name, what comes before (or -), normal days, crash days, normal cost, crash cost.');
    expect(error(`${ok}\n1B A 4 2 0 9`)).toBe('“1B” is not a name. Use 1 to 4 letters and digits, starting with a letter.');
    expect(error(`${ok}\n${ok}`)).toBe('A is written twice.');
    expect(error(`${ok}\nB C 4 2 0 9`)).toBe('C comes before B, so its own line must be above.');
    expect(error(`${ok}\nB A 4.5 2 0 9`)).toBe('The normal time of B must be a whole number of days from 1 to 30.');
    expect(error(`${ok}\nB A 4 5 0 9`)).toBe('The crash time of B must be a whole number of days from 1 to 4.');
    expect(error(`${ok}\nB A 4 2 9 3`)).toBe('The costs of B must be 0 or more, and crashing cannot be cheaper than normal work.');
    expect(error(`${ok}\nB A 4 4 3 9`)).toBe('B cannot be shortened, so its two costs must be equal.');
    expect(error(`${ok}\nB A 4 2 3 9`, '')).toBe('The indirect cost must be 0 to 1000000 a day.');
  });
});
