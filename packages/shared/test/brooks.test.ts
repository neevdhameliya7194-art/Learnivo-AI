import { describe, expect, it } from 'vitest';
import { BROOKS_LIMITS, brooksPaths, parseBrooks, solveBrooks } from '../src/brooks';

const run = (team: string, each: string, loss: string, added: string, newEach: string) => {
  const p = parseBrooks(team, each, loss, added, newEach);
  if (!p.values) throw new Error(p.error);
  return solveBrooks(p.values);
};

describe('Brooks’s law: communication paths', () => {
  it('textbook: four engineers at 5000 LOC, 250 lost per path, two late newcomers at 840', () => {
    const r = run('4', '5000', '250', '2', '840');
    expect(r.pathsBefore).toBe(6);
    expect(r.pathsAfter).toBe(15);
    expect(r.newPaths).toBe(9);
    expect(r.outputBefore).toBe(18500);
    expect(r.outputAfter).toBe(17930);
    expect(r.change).toBe(-570);
    expect(r.breakEven).toBe(1125);
    expect(r.bestTeam).toBe(20);
    expect(r.bestOutput).toBe(52500);
    expect(r.steps).toEqual([
      'Paths before = n(n − 1)/2 = 4 × 3 / 2 = 6',
      'Output before = 4 × 5000 − 6 × 250 = 18500 LOC a year',
      'Paths after = 6 × 5 / 2 = 15, so 9 new paths',
      'Output after = 4 × 5000 + 2 × 840 − 15 × 250 = 17930 LOC a year',
      'Break-even: each newcomer must produce more than 9 × 250 / 2 = 1125 LOC a year to pay for the new paths.',
      'With everyone at 5000 LOC a year, output is highest at a team of 20 (52500 LOC a year); a bigger team produces no more.',
    ]);
    expect(r.answer).toBe('Adding 2 people to a team of 4 raises the communication paths from 6 to 15 and takes the team’s output from 18500 to 17930 LOC a year: 570 lower. The newcomers add 1680, and the 9 new paths cost 2250.');
  });

  it('no one added: only the team as it is', () => {
    const r = run('4', '5000', '250', '0', '0');
    expect(r.breakEven).toBeUndefined();
    expect(r.change).toBe(0);
    expect(r.steps).toHaveLength(3);
    expect(r.answer).toBe('A team of 4 has 6 communication paths and produces 18500 LOC a year: 20000 from its people less 1500 lost to communication.');
    expect(run('2', '100', '10', '0', '0').answer).toBe('A team of 2 has 1 communication path and produces 190 LOC a year: 200 from its people less 10 lost to communication.');
  });

  it('newcomers who produce enough do help, and exactly at break-even nothing changes', () => {
    const up = run('4', '5000', '250', '1', '3000');
    expect(up.change).toBe(2000);
    expect(up.answer).toBe('Adding 1 person to a team of 4 raises the communication paths from 6 to 10 and takes the team’s output from 18500 to 20500 LOC a year: 2000 higher. The newcomers add 3000, and the 4 new paths cost 1000.');
    const flat = run('4', '5000', '250', '2', '1125');
    expect(flat.change).toBe(0);
    expect(flat.answer).toContain(': no change.');
    expect(run('2', '100', '10', '1', '50').steps[2]).toBe('Paths after = 3 × 2 / 2 = 3, so 2 new paths');
  });

  it('paths match a count of every pair', () => {
    for (let n = 0; n <= 25; n++) {
      let pairs = 0;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pairs++;
      expect(brooksPaths(n)).toBe(pairs);
    }
  });

  it('random inputs agree with adding people one at a time, and the best team is a true maximum', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 300; i++) {
      const team = 2 + Math.floor(rnd() * 11);
      const each = 100 + Math.floor(rnd() * 9000);
      const loss = 1 + Math.floor(rnd() * each);
      const added = Math.floor(rnd() * 9);
      const newEach = Math.floor(rnd() * (each + 1));
      const r = solveBrooks({ team, each, loss, added, newEach });
      // Every newcomer talks to everyone already there.
      let output = team * each - brooksPaths(team) * loss;
      for (let k = 0; k < added; k++) output += newEach - (team + k) * loss;
      expect(r.outputAfter).toBe(output);
      expect(r.change).toBe(r.outputAfter - r.outputBefore);
      if (added > 0) {
        // At the break-even output the change is zero.
        expect(solveBrooks({ team, each, loss, added, newEach: r.breakEven! }).change).toBeCloseTo(0, 6);
        expect(Math.sign(r.change)).toBe(Math.sign(newEach - r.breakEven!));
      }
      const f = (k: number) => k * each - brooksPaths(k) * loss;
      let best = 1;
      for (let k = 1; k <= 10000; k++) if (f(k) > f(best)) best = k;
      expect(r.bestTeam).toBe(best);
      expect(r.bestOutput).toBe(f(best));
      expect(r.sizes[0]).toEqual({ size: 1, paths: 0, output: each });
      expect(r.sizes.length).toBeGreaterThanOrEqual(team + added);
      for (const row of r.sizes) expect(row.output).toBe(f(row.size));
    }
  });

  it('decimals show four significant figures and negatives use a true minus', () => {
    const r = run('12', '100.5', '90.25', '1', '0');
    expect(r.steps[1]).toBe('Output before = 12 × 100.5 − 66 × 90.25 = −4751 LOC a year');
    expect(r.bestTeam).toBe(2);
  });

  it('every error message', () => {
    const e = (...a: [string, string, string, string, string]) => parseBrooks(...a).error;
    expect(e('four', '5000', '250', '2', '840')).toBe('Type the team size as a whole number, such as 4.');
    expect(e('1', '5000', '250', '2', '840')).toBe(`Use a team of ${BROOKS_LIMITS.minTeam} to ${BROOKS_LIMITS.maxTeam} people.`);
    expect(e('13', '5000', '250', '2', '840')).toBe('Use a team of 2 to 12 people.');
    expect(e('4', '', '250', '2', '840')).toBe('Type the output of one person as a number above 0, such as 5000.');
    expect(e('4', '0', '250', '2', '840')).toBe('Type the output of one person as a number above 0, such as 5000.');
    expect(e('4', '100001', '250', '2', '840')).toBe('Keep the output of one person at 100000 or less.');
    expect(e('4', '5000', '-250', '2', '840')).toBe('Type the loss on each path as a number above 0, such as 250.');
    expect(e('4', '5000', '0', '2', '840')).toBe('Type the loss on each path as a number above 0, such as 250.');
    expect(e('4', '5000', '5001', '2', '840')).toBe('The loss on one path cannot be more than one person produces.');
    expect(e('4', '5000', '250', '1.5', '840')).toBe('Type the number of people added as a whole number; 0 for none.');
    expect(e('4', '5000', '250', '9', '840')).toBe('Add at most 8 people.');
    expect(e('4', '5000', '250', '2', 'x')).toBe('Type the output of each newcomer as a number, such as 840; 0 if they only learn.');
    expect(e('4', '5000', '250', '2', '5001')).toBe('A newcomer cannot produce more than an experienced person here.');
    expect(parseBrooks(' 4 ', '5,000', '250', '2', '840').values).toEqual({ team: 4, each: 5000, loss: 250, added: 2, newEach: 840 });
  });
});
