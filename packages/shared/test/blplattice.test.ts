import { describe, expect, it } from 'vitest';
import { BLP_EXAMPLES, blpDecide, blpDominates, parseBlp, solveBlp, type BlpFields, type BlpInput, type BlpLabel, type BlpPolicy } from '../src/blplattice';

const run = (f: BlpFields) => {
  const p = parseBlp(f);
  if (!p.values) throw new Error(p.error);
  return solveBlp(p.values);
};
let seed = 5;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const label = (name: string): BlpLabel => ({ name, level: rnd(4), topics: ['a', 'b'].filter(() => rnd(2)) });
const random = (policy: BlpPolicy): BlpInput => {
  const people = ['p', 'q', 'r'].map(label);
  const files = ['f', 'g', 'h', 'i'].map(label);
  return { people, files, policy, acts: Array.from({ length: 10 }, () => ({ who: rnd(3), kind: rnd(2) ? ('read' as const) : ('write' as const), file: rnd(4) })) };
};

describe('Bell–LaPadula and Biba', () => {
  it('no read up, no write down', () => {
    const r = run(BLP_EXAMPLES[0]!.fields);
    expect(r.steps.map((s) => s.allowed)).toEqual([true, false, false, true]);
    expect(r.leaks).toEqual([]);
  });

  it('the table of all levels for one topic-free person', () => {
    const at = (level: number): BlpLabel => ({ name: 'x', level, topics: [] });
    for (let s = 0; s < 4; s++)
      for (let o = 0; o < 4; o++) {
        expect(blpDecide('blp', at(s), 'read', at(o)).allowed).toBe(s >= o);
        expect(blpDecide('blp', at(s), 'write', at(o)).allowed).toBe(s <= o);
        expect(blpDecide('biba', at(s), 'read', at(o)).allowed).toBe(s <= o);
        expect(blpDecide('biba', at(s), 'write', at(o)).allowed).toBe(s >= o);
      }
  });

  it('dominance is a partial order', () => {
    for (let t = 0; t < 500; t++) {
      const [a, b, c] = [label('a'), label('b'), label('c')];
      expect(blpDominates(a, a)).toBe(true);
      if (blpDominates(a, b) && blpDominates(b, c)) expect(blpDominates(a, c)).toBe(true);
      if (blpDominates(a, b) && blpDominates(b, a)) expect([a.level, a.topics]).toEqual([b.level, b.topics]);
    }
  });

  it('under Bell–LaPadula no information ever reaches a lower label; under Biba none reaches a higher one', () => {
    let leaky = 0;
    for (let t = 0; t < 600; t++) {
      const input = random('blp');
      const r = solveBlp(input);
      expect(r.leaks).toEqual([]);
      const end = r.steps.at(-1)!;
      end.personHas.forEach((v, i) => v.forEach((f) => expect(blpDominates(input.people[i]!, input.files[f]!)).toBe(true)));
      const b = solveBlp({ ...input, policy: 'biba' }).steps.at(-1)!;
      b.fileHas.forEach((v, i) => v.forEach((f) => expect(blpDominates(input.files[f]!, input.files[i]!)).toBe(true)));
      if (solveBlp({ ...input, policy: 'none' }).leaks.length) leaky++;
    }
    expect(leaky).toBeGreaterThan(100);
  });

  it('follows contents exactly as a search backwards through time', () => {
    for (let t = 0; t < 300; t++) {
      const input = random((['blp', 'biba', 'none'] as const)[t % 3]!);
      const r = solveBlp(input);
      // Could file `from` have reached person or file `x` by the end of step k?
      const reach = (from: number, x: string, k: number): boolean => {
        if (x === `f${from}`) return true;
        if (k < 0) return false;
        const s = r.steps[k]!;
        const [src, dst] = s.act.kind === 'read' ? [`f${s.act.file}`, `p${s.act.who}`] : [`p${s.act.who}`, `f${s.act.file}`];
        return reach(from, x, k - 1) || (s.allowed && dst === x && reach(from, src, k - 1));
      };
      const end = r.steps.at(-1)!;
      for (let f = 0; f < 4; f++) {
        end.fileHas.forEach((v, i) => expect(v.includes(f)).toBe(reach(f, `f${i}`, 9)));
        end.personHas.forEach((v, i) => expect(v.includes(f)).toBe(reach(f, `p${i}`, 9)));
      }
    }
  });

  it('names the missing topic', () => {
    expect(run(BLP_EXAMPLES[2]!.fields).steps[1]!.note).toBe('Asha reads planes: refused. Asha is Secret (navy), planes is Secret (air). Asha lacks the topic air, so “no read up” forbids it.');
  });

  it('examples work and mistakes are explained', () => {
    for (const e of BLP_EXAMPLES) expect(parseBlp(e.fields).error).toBeUndefined();
    const f = BLP_EXAMPLES[0]!.fields;
    expect(parseBlp({ ...f, people: '' }).error).toBe('Type 1 to 6 people with commas between, each with a level.');
    expect(parseBlp({ ...f, files: 'plan High' }).error).toBe('"plan High" is not a name and a level. The levels are Public, Internal, Secret, TopSecret; topics follow a colon, such as Secret:navy.');
    expect(parseBlp({ ...f, people: 'Asha Secret, asha Public' }).error).toBe('The name asha is used twice.');
    expect(parseBlp({ ...f, files: 'a Secret:p+q, b Secret:r+s' }).error).toBe('Use at most 3 different topics.');
    expect(parseBlp({ ...f, acts: '' }).error).toBe('Type 1 to 10 actions, such as Asha reads plan, Ben writes menu.');
    expect(parseBlp({ ...f, acts: 'Asha eats plan' }).error).toBe('"Asha eats plan" is not an action. Write a person, reads or writes, and a file.');
    expect(parseBlp({ ...f, acts: 'Zoe reads plan' }).error).toBe('There is no person called Zoe.');
    expect(parseBlp({ ...f, acts: 'Asha reads diary' }).error).toBe('There is no file called diary.');
  });
});
