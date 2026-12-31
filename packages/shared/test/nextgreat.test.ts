import { describe, expect, it } from 'vitest';
import { NEXTGREAT_EXAMPLES, parseNextGreat, solveNextGreat, type NextGreatFields } from '../src/nextgreat';

const run = (f: NextGreatFields) => {
  const p = parseNextGreat(f);
  if (!p.values) throw new Error(p.error);
  return solveNextGreat(p.values);
};
let seed = 17;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const random = (find: 'greater' | 'smaller') => solveNextGreat({ list: Array.from({ length: 2 + rnd(13) }, () => 1 + rnd(t(rnd(2)))), find });
const t = (k: number) => (k ? 5 : 60);

describe('Next greater element', () => {
  it('days until a warmer one', () => {
    const r = run(NEXTGREAT_EXAMPLES[0]!.fields);
    expect(r.next).toEqual([4, 3, 3, 4, 6, 6, -1, -1]);
    expect(r.steps[3]!.note).toBe('Read 29. It is greater than 26 and 28, so they have their answers and leave the stack. The top is 31, so stop. Push 29.');
  });

  it('a falling list is the worst case for scanning, not for the stack', () => {
    const r = run(NEXTGREAT_EXAMPLES[1]!.fields);
    expect(r.scan).toBe(28);
    expect(r.comparisons).toBe(13);
    expect(r.deepest).toBe(7);
  });

  it('equal numbers do not answer each other', () => {
    expect(run({ list: '5 5 5', find: 'greater' }).next).toEqual([-1, -1, -1]);
    expect(run(NEXTGREAT_EXAMPLES[2]!.fields).next).toEqual([5, 2, 5, 5, 5, 7, 7, -1]);
  });

  it('agrees with the definition, and counts scanning by really scanning', () => {
    for (let k = 0; k < 800; k++) {
      const r = random(k % 2 ? 'greater' : 'smaller');
      const { list, find } = r.input;
      let looks = 0;
      const plain = list.map((v, i) => {
        for (let j = i + 1; j < list.length; j++) {
          looks++;
          if (find === 'greater' ? list[j]! > v : list[j]! < v) return j;
        }
        return -1;
      });
      expect(r.next).toEqual(plain);
      expect(r.scan).toBe(looks);
    }
  });

  it('the stack stays in order and uses at most 2n − 1 comparisons', () => {
    for (let k = 0; k < 500; k++) {
      const r = random(k % 2 ? 'greater' : 'smaller');
      const { list, find } = r.input;
      for (const s of r.steps) s.stack.forEach((p, i) => i && expect(find === 'greater' ? list[s.stack[i - 1]!]! >= list[p]! : list[s.stack[i - 1]!]! <= list[p]!).toBe(true));
      expect(r.comparisons).toBeLessThanOrEqual(2 * list.length - 1);
      expect(r.steps.at(-1)!.stack).toEqual(r.next.flatMap((p, i) => (p < 0 ? [i] : [])));
    }
  });

  it('clear mistakes', () => {
    expect(parseNextGreat({ list: '4 x', find: 'greater' }).error).toBe('"x" is not a whole number from 1 to 999.');
    expect(parseNextGreat({ list: '4 0', find: 'greater' }).error).toBe('"0" is not a whole number from 1 to 999.');
    expect(parseNextGreat({ list: '4', find: 'greater' }).error).toBe('Type 2 to 14 numbers with spaces between them.');
  });
});
