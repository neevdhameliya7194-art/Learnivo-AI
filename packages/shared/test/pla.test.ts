import { describe, expect, it } from 'vitest';
import { parsePla, plaTermCovers, solvePla } from '../src/pla';

const run = (...a: Parameters<typeof parsePla>) => {
  const p = parsePla(...a);
  if (!p.values) throw new Error(p.error);
  return solvePla(p.values);
};

/** Every output's PLA terms OR together to exactly its minterms. */
function coversExactly(r: ReturnType<typeof solvePla>) {
  for (const o of r.outputs) {
    const ones: number[] = [];
    for (let v = 0; v < 2 ** r.input.n; v++) if (o.terms.some((t) => plaTermCovers(r.terms.find((x) => x.name === t)!.bits, v))) ones.push(v);
    expect(ones).toEqual(o.minterms);
  }
}

describe('PLA, PAL and PROM', () => {
  it('shares AB between two outputs', () => {
    const r = run('3', 'F1: 4 6 7; F2: 3 6 7');
    expect(r.outputs.map((o) => o.sop)).toEqual(["AB + AC'", 'AB + BC']);
    expect(r.terms.map((t) => [t.name, t.bits, t.usedBy.join(',')])).toEqual([
      ['T1', '11-', 'F1,F2'],
      ['T2', '1-0', 'F1'],
      ['T3', '-11', 'F2'],
    ]);
    expect(r.answer).toBe('The PLA needs 3 product terms (3 × 3 × 2), 1 shared by more than one output; a PAL needs 4, and a PROM stores 8 × 2 = 16 bits.');
    expect([r.andLinks, r.orLinks]).toEqual([6, 4]);
    coversExactly(r);
  });

  it('a term that is not minimal for one output can still save a term overall', () => {
    const r = run('3', 'F1: 5 6 7; F2: 6');
    expect(r.outputs.map((o) => [o.sop, o.alone])).toEqual([
      ["AC + ABC'", 'AC + AB'],
      ["ABC'", "ABC'"],
    ]);
    expect([r.terms.length, r.palTerms, r.shared]).toEqual([2, 3, 1]);
    coversExactly(r);
  });

  it('four inputs: three outputs built from three shared terms', () => {
    const r = run('4', 'X: 0 1 2 3 8 9 10 11; Y: 0 2 8 10 15; Z: 1 3 9 11 15');
    expect(r.outputs.map((o) => o.sop)).toEqual(["B'D + B'D'", "B'D' + ABCD", "B'D + ABCD"]);
    expect(r.outputs[0]!.alone).toBe("B'");
    expect(r.answer).toBe('The PLA needs 3 product terms (4 × 3 × 3), 3 shared by more than one output; a PAL needs 5, and a PROM stores 16 × 3 = 48 bits.');
    expect(r.exact).toBe(true);
    coversExactly(r);
  });

  it('constant outputs: 1 is a term with no inputs, 0 uses none', () => {
    const r = run('3', 'F1: 1 3 5 7; F2: 1 3; F3: 0 1 2 3 4 5 6 7; F4:');
    expect(r.outputs.map((o) => o.sop)).toEqual(['C', "A'C", '1', '0']);
    expect(r.terms.find((t) => t.term === '1')!.bits).toBe('---');
    expect([r.terms.length, r.promWords, r.promBits]).toEqual([3, 8, 32]);
    coversExactly(r);
  });

  it('accepts Σm(…) lists and default names', () => {
    const r = run('2', 'Σm(1, 2)\nm(3)');
    expect(r.outputs.map((o) => [o.name, o.minterms.join(' ')])).toEqual([
      ['F1', '1 2'],
      ['F2', '3'],
    ]);
  });

  it('is never worse than the PAL and is the true minimum (checked by brute force on random 3-input pairs)', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const cubes: { bits: string; mask: number }[] = [];
    for (let k = 0; k < 27; k++) {
      const bits = [Math.floor(k / 9), Math.floor(k / 3) % 3, k % 3].map((d) => '01-'[d]).join('');
      let mask = 0;
      for (let v = 0; v < 8; v++) if (plaTermCovers(bits, v)) mask |= 1 << v;
      cubes.push({ bits, mask });
    }
    const works = (set: number[], on: number[]) => on.every((f) => set.reduce((u, i) => ((cubes[i]!.mask & f) === cubes[i]!.mask ? u | cubes[i]!.mask : u), 0) === f);
    const anyOfSize = (size: number, on: number[], useful: number[]): boolean => {
      const pick = (start: number, set: number[]): boolean => {
        if (set.length === size) return works(set, on);
        for (let i = start; i < useful.length; i++) if (pick(i + 1, [...set, useful[i]!])) return true;
        return false;
      };
      return pick(0, []);
    };
    for (let t = 0; t < 40; t++) {
      const sets = [0, 1].map(() => Array.from({ length: 8 }, (_, v) => v).filter(() => rnd() < 0.45));
      const r = run('3', sets.map((s, i) => `F${i + 1}: ${s.join(' ')}`).join('; '));
      coversExactly(r);
      expect(r.terms.length).toBeLessThanOrEqual(new Set(r.outputs.flatMap((o) => o.alone.split(' + '))).size || 0);
      expect(r.terms.length).toBeLessThanOrEqual(r.palTerms);
      const on = sets.map((s) => s.reduce((m, v) => m | (1 << v), 0));
      const useful = cubes.map((_, i) => i).filter((i) => on.some((f) => (cubes[i]!.mask & f) === cubes[i]!.mask));
      if (r.terms.length) expect(anyOfSize(r.terms.length - 1, on, useful)).toBe(false);
      expect(anyOfSize(r.terms.length, on, useful)).toBe(true);
    }
  });

  it('clear mistakes', () => {
    expect(parsePla('5', 'F1: 1').error).toBe('Use 2 to 4 input variables.');
    expect(parsePla('3', ' ; ').error).toBe('Type at least one output function, such as F1: 1 3 5 7.');
    expect(parsePla('3', '1;2;3;4;5').error).toBe('Use at most 4 output functions, separated by semicolons.');
    expect(parsePla('3', 'F1: 1 x').error).toBe('In F1, "x" is not a minterm number.');
    expect(parsePla('3', 'F1: 1; F2: 9').error).toBe('In F2, minterm 9 is too big: with 3 variables they go from 0 to 7.');
    expect(parsePla('3', 'F1: 1 1').error).toBe('In F1, minterm 1 is listed twice.');
    expect(parsePla('3', 'F1: 1; f1: 2').error).toBe('Two outputs are both called f1.');
  });
});
