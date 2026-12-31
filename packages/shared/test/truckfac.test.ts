import { describe, expect, it } from 'vitest';
import { parseTruck, solveTruck, truckLost, TRUCK_EXAMPLES, type TruckInput } from '../src/truckfac';

const run = (text: string, limit: string) => {
  const p = parseTruck(text, limit);
  if (!p.values) throw new Error(p.error);
  return solveTruck(p.values);
};

describe('Truck factor', () => {
  it('one expert', () => {
    const r = run(TRUCK_EXAMPLES[0]!.text, '50');
    expect(r).toMatchObject({ factor: 1, group: ['Asha'], lost: ['login', 'payment', 'reports'], counts: [4, 1, 1] });
    expect(r.answer).toBe('Truck factor 1. Without Asha, nobody knows 3 of the 5 files.');
    expect(r.single).toHaveLength(4);
  });

  it('every file shared by a different pair: three people must leave', () => {
    const r = run(TRUCK_EXAMPLES[1]!.text, '40');
    expect(r).toMatchObject({ factor: 3, groups: 4, single: [] });
    expect(r.lost).toHaveLength(3);
  });

  it('the quick method takes the busiest person and needs one more', () => {
    const r = run(TRUCK_EXAMPLES[2]!.text, '40');
    expect(r.group).toEqual(['Ravi', 'Meena']);
    expect(r.greedy).toEqual(['Asha', 'Ravi', 'Meena']);
  });

  it('matches a recursive search on 300 random teams, and the quick method is never better', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const names = 'ABCDEF'.split('').slice(0, 2 + Math.floor(rnd() * 5));
      const files = Array.from({ length: 2 + Math.floor(rnd() * 9) }, (_, i) => {
        const some = names.filter(() => rnd() < 0.4);
        return { name: `f${i}`, people: some.length ? some : [names[0]!] };
      });
      const people = [...new Set(files.flatMap((f) => f.people))];
      const input: TruckInput = { files, people, limit: Math.floor(rnd() * 90) };
      // Fewest people by taking them away one at a time, in every order.
      const fewest = (gone: string[], from: number): number => {
        const orphan = files.filter((f) => !f.people.some((p) => !gone.includes(p))).length;
        if (orphan / files.length > input.limit / 100 + 1e-12) return gone.length;
        let best = Infinity;
        for (let i = from; i < people.length; i++) best = Math.min(best, fewest([...gone, people[i]!], i + 1));
        return best;
      };
      const r = solveTruck(input);
      expect(r.factor).toBe(fewest([], 0));
      expect(r.greedy.length).toBeGreaterThanOrEqual(r.factor);
      expect(truckLost(input, r.group)).toEqual(r.lost);
    }
  });

  it('clear mistakes', () => {
    expect(parseTruck('a: X', '50').error).toBe('Type 2 to 12 files, one on each line.');
    expect(parseTruck('a: X\nb', '50').error).toBe('“b” needs a file, a colon and the people who know it, such as login: Asha, Ravi.');
    expect(parseTruck('a: X\nabcdefghijklm: Y', '50').error).toBe('“abcdefghijklm” is too long. Use at most 12 letters for a file.');
    expect(parseTruck('a: X\na: Y', '50').error).toBe('The file “a” is listed twice.');
    expect(parseTruck('a: X\nb: abcdefghijk', '50').error).toBe('“abcdefghijk” is too long. Use at most 10 letters for a name.');
    expect(parseTruck('a: 1,2,3,4,5\nb: 6,7,8,9', '50').error).toBe('Use at most 8 people.');
    expect(parseTruck('a: X\nb: Y', '100').error).toBe('The limit is a number from 0 to 99 percent.');
  });
});
