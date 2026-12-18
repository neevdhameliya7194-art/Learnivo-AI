import { describe, expect, it } from 'vitest';
import { parseLcom, solveLcom } from '../src/lcom';

const run = (t: string) => {
  const p = parseLcom(t);
  if (!p.values) throw new Error(p.error);
  return solveLcom(p.values);
};

describe('class cohesion (LCOM)', () => {
  it("matches Chidamber and Kemerer's own example", () => {
    const r = run('M1: a, b, c, d, e; M2: a, b, e; M3: x, y, z');
    expect([r.P, r.Q, r.ck]).toEqual([2, 1, 1]);
    expect(r.groups).toEqual([['M1', 'M2'], ['M3']]);
    expect(r.hs).toBeCloseTo(0.8125, 12);
    expect(r.answer).toBe('LCOM = max(2 − 1, 0) = 1; the methods fall into 2 separate groups, so the class does more than one job and could be split along them.');
  });

  it('a cohesive bank account, a fully cohesive rectangle and a class of three jobs', () => {
    const bank = run('deposit: balance, history\nwithdraw: balance, history, limit\ngetBalance: balance\nsetLimit: limit\nprintStatement: history, owner');
    expect([bank.P, bank.Q, bank.ck, bank.groups.length]).toEqual([4, 6, 0, 1]);
    expect(bank.answer).toBe('LCOM = max(4 − 6, 0) = 0; every method is connected through shared attributes, so the class is cohesive.');
    expect(bank.lines[5]).toBe('Henderson-Sellers LCOM* = (2.25 − 5) / (1 − 5) = 0.6875 (0 = fully cohesive, 1 = no sharing).');
    const rect = run('area: w, h; perimeter: w, h; scale(): w, h');
    expect(rect.hs).toBe(0);
    expect(rect.input.methods[2]!.name).toBe('scale');
    const person = run('getName: name; setName: name; getAge: age; setAge: age; save: dbConn; load: dbConn');
    expect([person.P, person.Q, person.ck]).toEqual([12, 3, 9]);
    expect(person.group).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('a chain of methods is one group even when LCOM is positive, and an empty method is its own group', () => {
    const chain = run('m1: a, b; m2: b, c; m3: c, d; m4: d, e; m5: e, f');
    expect([chain.P, chain.Q, chain.ck, chain.groups.length]).toEqual([6, 4, 2, 1]);
    expect(chain.answer).toBe('LCOM = max(6 − 4, 0) = 2; the methods still form one connected group, so splitting would cut shared data; the class is only loosely cohesive.');
    const car = run('start: speed; stop: speed, brake; honk: horn; log:');
    expect(car.groups).toEqual([['start', 'stop'], ['honk'], ['log']]);
    expect(car.ck).toBe(4);
  });

  it('agrees with a set-based count and a breadth-first search on random classes', () => {
    let seed = 5;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const pool = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    for (let trial = 0; trial < 200; trial++) {
      const m = 2 + Math.floor(rnd() * 8);
      const uses = Array.from({ length: m }, () => pool.filter(() => rnd() < 0.3));
      if (uses.every((u) => u.length === 0)) uses[0] = ['a'];
      const r = run(uses.map((u, i) => `f${i}: ${u.join(', ')}`).join('; '));
      let P = 0;
      let Q = 0;
      for (let i = 0; i < m; i++)
        for (let j = i + 1; j < m; j++) {
          const share = new Set(uses[i]).size + new Set(uses[j]).size > new Set([...uses[i]!, ...uses[j]!]).size;
          if (share) Q++;
          else P++;
        }
      expect([r.P, r.Q, r.ck]).toEqual([P, Q, Math.max(0, P - Q)]);
      const seen = new Array<boolean>(m).fill(false);
      let comps = 0;
      for (let s0 = 0; s0 < m; s0++) {
        if (seen[s0]) continue;
        comps++;
        const queue = [s0];
        seen[s0] = true;
        while (queue.length) {
          const x = queue.shift()!;
          for (let y = 0; y < m; y++) if (!seen[y] && uses[x]!.some((u) => uses[y]!.includes(u))) (seen[y] = true), queue.push(y);
        }
      }
      expect(r.groups.length).toBe(comps);
      expect(r.hs).toBeGreaterThanOrEqual(-1e-12);
      expect(r.hs).toBeLessThanOrEqual(1 + 1e-12);
    }
  });

  it('explains every mistake', () => {
    expect(parseLcom('only: a').error).toBe('List at least 2 methods, one per line or separated by semicolons, as method: attribute, attribute.');
    expect(parseLcom(Array.from({ length: 13 }, (_, i) => `m${i}: a`).join('; ')).error).toBe('Use at most 12 methods.');
    expect(parseLcom('m1: a; m2 b').error).toBe('"m2 b" needs a colon after the method name, as method: attribute, attribute (leave the list empty if it uses none).');
    expect(parseLcom('m1: a; 2m: b').error).toBe('"2m" is not a method name: use letters, digits and underscores, starting with a letter.');
    expect(parseLcom('m1: a; : b').error).toBe('": b" is not a method name: use letters, digits and underscores, starting with a letter.');
    expect(parseLcom('m1: a; m1: b').error).toBe('The method m1 is listed twice.');
    expect(parseLcom('m1: a; m2: b-c').error).toBe('In m2, "b-c" is not an attribute name: use letters, digits and underscores, starting with a letter.');
    expect(parseLcom('m1:; m2:').error).toBe('No method uses an attribute, so cohesion cannot be measured. Add the attributes each method reads or writes.');
    expect(parseLcom('m1: a b c d e f g; m2: h i j k l m n').error).toBe('Use at most 12 different attributes.');
    expect(parseLcom('m1: a, a, b; m2: b').values?.methods[0]!.uses).toEqual(['a', 'b']);
  });
});
