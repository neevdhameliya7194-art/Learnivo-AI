import { describe, expect, it } from 'vitest';
import { parseSuperkeys, solveSuperkeys } from '../src/superkey';

const run = (...a: Parameters<typeof parseSuperkeys>) => {
  const p = parseSuperkeys(...a);
  if (!p.values) throw new Error(p.error);
  return solveSuperkeys(p.values);
};

describe('Counting superkeys', () => {
  it('one key leaves the other attributes free: 2^(n − k)', () => {
    const r = run('ABCD', 'A');
    expect(r.total).toBe(8);
    expect(r.sum).toBe('2³ = 8');
    expect(r.answer).toBe('R(A, B, C, D) has 8 superkeys out of 2⁴ = 16 attribute sets: every set that contains A.');
    expect(run('A B C D E F', 'AB').total).toBe(16);
  });

  it('two overlapping keys: textbook values', () => {
    // R(A1…An) with keys A1 and A2: 3 × 2^(n − 2).
    expect(run('ABCDE', 'A, B').total).toBe(24);
    const r = run('ABCD', 'AB, CD');
    expect(r.total).toBe(7);
    expect(r.sum).toBe('2² + 2² − 2⁰ = 4 + 4 − 1 = 7');
    expect(r.terms.map((t) => [t.keys.join('+'), t.union, t.sign, t.count])).toEqual([
      ['AB', 'AB', 1, 4],
      ['CD', 'CD', 1, 4],
      ['AB+CD', 'ABCD', -1, 1],
    ]);
    // Keys AB and AC share A.
    expect(run('ABCDE', 'AB, AC').total).toBe(12);
  });

  it('three keys: every group of the inclusion–exclusion', () => {
    const r = run('ABCDEF', 'A, BC, DE');
    expect(r.terms.map((t) => (t.sign > 0 ? '+' : '−') + t.count).join(' ')).toBe('+32 +16 +16 −8 −8 −4 +2');
    expect(r.total).toBe(46);
    expect(r.answer).toContain('every set that contains A, BC or DE.');
  });

  it('cells, sizes, prime attributes and the order of key letters', () => {
    const r = run('ABCD', 'BA, DC');
    expect(r.input.keys).toEqual([['A', 'B'], ['C', 'D']]);
    expect(r.cells.map((c) => c.set).slice(0, 6)).toEqual(['∅', 'A', 'B', 'C', 'D', 'AB']);
    expect(r.cells.filter((c) => c.kind === 'key').map((c) => c.set)).toEqual(['AB', 'CD']);
    expect(r.cells.filter((c) => c.kind === 'super').map((c) => c.set)).toEqual(['ABC', 'ABD', 'ACD', 'BCD', 'ABCD']);
    expect(r.bySize.map((s) => s.superkeys)).toEqual([0, 0, 2, 4, 1]);
    expect(r.bySize.map((s) => s.sets)).toEqual([1, 4, 6, 4, 1]);
    expect(run('ABCDE', 'AB, C').prime).toEqual(['A', 'B', 'C']);
    expect(run('ABCDE', 'AB, C').nonPrime).toEqual(['D', 'E']);
    expect(run('ABCDEFGHI', 'A').cells).toEqual([]);
  });

  it('matches a count of every set on random schemas', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const letters = 'ABCDEFGHIJ';
    let checked = 0;
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 9);
      const attrs = letters.slice(0, n);
      const keys: string[] = [];
      for (let k = 0; k < 1 + Math.floor(rnd() * 5); k++) {
        const key = [...attrs].filter(() => rnd() < 0.35).join('') || attrs[Math.floor(rnd() * n)]!;
        keys.push(key);
      }
      const p = parseSuperkeys(attrs, keys.join(', '));
      if (!p.values) continue;
      const r = solveSuperkeys(p.values);
      // Independent count by brute force with strings.
      let brute = 0;
      for (let m = 0; m < 1 << n; m++) {
        const set = [...attrs].filter((_, i) => m & (1 << i));
        if (p.values.keys.some((k) => k.every((a) => set.includes(a)))) brute++;
      }
      expect(r.total).toBe(brute);
      expect(r.listed).toBe(brute);
      expect(r.bySize.reduce((s, x) => s + x.superkeys, 0)).toBe(brute);
      checked++;
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('clear mistakes', () => {
    expect(parseSuperkeys('', 'A').error).toBe('Type the attributes of R, such as ABCDE.');
    expect(parseSuperkeys('AB1', 'A').error).toBe('"1" is not an attribute. Use single letters A to Z.');
    expect(parseSuperkeys('ABA', 'A').error).toBe('A is listed twice in R.');
    expect(parseSuperkeys('ABCDEFGHIJK', 'A').error).toBe('Use at most 10 attributes.');
    expect(parseSuperkeys('ABC', ' , ').error).toBe('Type at least one candidate key, such as AB, CD.');
    expect(parseSuperkeys('ABCDEF', 'A, B, C, D, E, F').error).toBe('Use at most 5 candidate keys.');
    expect(parseSuperkeys('ABC', 'A-B').error).toBe('"A-B" is not a key. Write each key as letters, such as AB, and separate keys with commas.');
    expect(parseSuperkeys('ABC', 'AX').error).toBe('Key AX uses X, which is not an attribute of R.');
    expect(parseSuperkeys('ABC', 'AA').error).toBe('Key AA lists A twice.');
    expect(parseSuperkeys('ABC', 'AB, BA').error).toBe('The key BA is listed twice.');
    expect(parseSuperkeys('ABC', 'ABC, AB').error).toBe('ABC contains the key AB, so it is not a candidate key (not minimal).');
  });
});
