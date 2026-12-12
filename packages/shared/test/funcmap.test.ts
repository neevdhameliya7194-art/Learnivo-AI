import { describe, expect, it } from 'vitest';
import { funcMapCounts, parseFuncMap, solveFuncMap } from '../src/funcmap';

const run = (a: string, b: string, f: string) => {
  const r = parseFuncMap(a, b, f);
  if (!r.values) throw new Error(r.error);
  return solveFuncMap(r.values);
};

describe('functions: one-one, onto and inverse', () => {
  it('a bijection and its inverse', () => {
    const r = run('1 2 3', 'a b c', '1→b, 2→c, 3→a');
    expect(r.isFunction && r.oneOne && r.onto && r.bijective).toBe(true);
    expect(r.inverse).toEqual([
      ['a', '3'],
      ['b', '1'],
      ['c', '2'],
    ]);
    expect(r.answer).toBe('f is a bijection (one-one and onto), so f⁻¹ exists: a→3, b→1, c→2.');
    expect(r.steps[4]).toBe('From |A| = 3 to |B| = 3: 27 functions (3^3), 6 one-one (3!/0!), 6 onto (inclusion–exclusion) and 6 bijections.');
  });

  it('one-one but not onto, onto but not one-one, and neither', () => {
    const inj = run('1 2', 'a b c', '1->a, 2->c');
    expect(inj.answer).toBe('f is one-one but not onto: b has no preimage.');
    expect(inj.range).toEqual(['a', 'c']);
    const sur = run('1 2 3 4', 'x y', '(1, x), (2, y), (3, x), (4, y)');
    expect(sur.answer).toBe('f is onto but not one-one: f(1) = f(3) = x.');
    expect(sur.preimages).toEqual({ x: ['1', '3'], y: ['2', '4'] });
    expect(sur.steps[4]).toBe('From |A| = 4 to |B| = 2: 16 functions (2^4), 0 one-one (|A| > |B|), 14 onto (inclusion–exclusion) and 0 bijections.');
    const neither = run('1 2 3', 'a b c d', '1 a; 2 a; 3 b');
    expect(neither.answer).toBe('f is neither one-one nor onto: f(1) = f(2) = a, and c and d have no preimage.');
    expect(neither.inverse).toBeNull();
    expect(neither.steps[3]).toBe('Not a bijection, so f has no inverse function.');
  });

  it('relations that are not functions', () => {
    const two = run('1 2 3', 'a b', '1→a, 1→b, 2→a, 3→b');
    expect(two.isFunction).toBe(false);
    expect(two.oneOne || two.onto).toBe(false);
    expect(two.answer).toBe('Not a function: 1 has two images (a and b).');
    const none = run('1 2 3 4', 'a b', '1→a, 2→b');
    expect(none.answer).toBe('Not a function: 3 and 4 have no image.');
    const both = run('p q r', 'a b c', 'p=a, p=b, p=c');
    expect(both.answer).toBe('Not a function: p has 3 images (a, b and c); q and r have no image.');
    // Repeating the same arrow is still one image.
    expect(run('1', 'a', '1→a, 1→a').bijective).toBe(true);
  });

  it('counts match brute force over every function for small sets', () => {
    for (let m = 1; m <= 4; m++) {
      for (let n = 1; n <= 4; n++) {
        const A = Array.from({ length: m }, (_, i) => String(i + 1));
        const B = Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i));
        let all = 0;
        let oneOne = 0;
        let onto = 0;
        let bij = 0;
        for (let code = 0; code < n ** m; code++) {
          let c = code;
          const arrows = A.map((x) => {
            const y = B[c % n]!;
            c = Math.floor(c / n);
            return `${x}→${y}`;
          });
          const r = run(A.join(' '), B.join(' '), arrows.join(', '));
          expect(r.isFunction).toBe(true);
          all++;
          if (r.oneOne) oneOne++;
          if (r.onto) onto++;
          if (r.bijective) {
            bij++;
            // f⁻¹(f(x)) = x for every x.
            for (const x of A) expect(r.inverse!.find(([y]) => y === r.image[x])![1]).toBe(x);
          }
          expect(r.oneOne).toBe(new Set(Object.values(r.image)).size === m);
          expect(r.range.length + r.missed.length).toBe(n);
        }
        expect(funcMapCounts(m, n)).toEqual({ all, oneOne, onto, bijections: bij });
      }
    }
    // Stirling-number check: onto functions from 6 to 3 = 3! S(6,3) = 6 × 90.
    expect(funcMapCounts(6, 3).onto).toBe(540);
    expect(funcMapCounts(8, 8).bijections).toBe(40320);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseFuncMap('', 'a', '1→a').error).toBe('Type the elements of A, such as 1 2 3.');
    expect(parseFuncMap('1', ' ', '1→a').error).toBe('Type the elements of B, such as a b c.');
    expect(parseFuncMap('1 2 3 4 5 6 7 8 9', 'a', '1→a').error).toBe('Use at most 8 elements in A.');
    expect(parseFuncMap('1 2', 'a b c d e f g h i', '1→a').error).toBe('Use at most 8 elements in B.');
    expect(parseFuncMap('1 2', 'a$ b', '1→a').error).toBe('"a$" is not a valid element of B. Use 1 to 3 letters or digits.');
    expect(parseFuncMap('1 1', 'a', '1→a').error).toBe('A lists an element twice.');
    expect(parseFuncMap('1', 'a', '').error).toBe('Type the arrows of f, such as 1→a, 2→b.');
    expect(parseFuncMap('1', 'a', '1 => a').error).toBe('"1 => a" is not an arrow. Write each one like 1→a or 1->a.');
    expect(parseFuncMap('1', 'a', '(1, a) junk').error).toBe('Write ordered pairs like (1, a), (2, b).');
    expect(parseFuncMap('1', 'a', '5→a').error).toBe('5 is not in A, so it cannot have an arrow.');
    expect(parseFuncMap('1', 'a', '1→z').error).toBe('z is not in the codomain B.');
    expect(parseFuncMap('1', 'a', Array(25).fill('1→a').join(',')).error).toBe('Use at most 24 arrows.');
    expect(parseFuncMap('{1, 2}', '{a, b}', '{(1,a), (2,b)}').values).toEqual({ domain: ['1', '2'], codomain: ['a', 'b'], pairs: [['1', 'a'], ['2', 'b']] });
  });
});
