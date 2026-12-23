import { describe, expect, it } from 'vitest';
import { parseRm, showRm, solveRm } from '../src/reedmuller';

const run = (t: string, neg: boolean[] = []) => {
  const p = parseRm(t, neg);
  if (!p.values) throw new Error(p.error);
  return solveRm(p.values);
};

/** Reads the written form and works it out for one row of the truth table. */
const evaluate = (form: string, row: number, n: number) => {
  if (form === '0') return 0;
  const value = (letter: string) => (row >> (n - 1 - 'ABCD'.indexOf(letter))) & 1;
  return form.split(' ⊕ ').reduce((sum, term) => sum ^ (term === '1' ? 1 : [...term.matchAll(/([A-D])(′?)/g)].reduce((p, m) => p & (value(m[1]!) ^ (m[2] ? 1 : 0)), 1)), 0);
};

describe('Reed–Muller form', () => {
  it('well-known functions', () => {
    expect(showRm(run('0110').form)).toBe('A ⊕ B');
    expect(showRm(run('0111').form)).toBe('A ⊕ B ⊕ AB');
    expect(showRm(run('1110').form)).toBe('1 ⊕ AB');
    expect(showRm(run('01101001').form)).toBe('A ⊕ B ⊕ C');
    expect(showRm(run('00010111').form)).toBe('AB ⊕ AC ⊕ BC');
    expect(showRm(run('00110101').form)).toBe('B ⊕ AB ⊕ AC');
    expect(run('0000').answer).toBe('F = 0. That is 0 terms, the fewest possible with fixed inputs.');
    expect(run('1111').form.terms).toEqual(['1']);
  });

  it('NOR of three inputs: eight terms plain, one term complemented', () => {
    const a = run('10000000');
    expect(a.form.terms).toHaveLength(8);
    expect(showRm(a.best)).toBe('A′B′C′');
    expect(a.lines[3]).toBe('The shortest form with one fixed choice for each input is F = A′B′C′, with 1 term.');
    const b = run('10000000', [true, true, true]);
    expect(showRm(b.form)).toBe('A′B′C′');
    expect(b.xorGates).toBe(0);
  });

  it('every function of two and three inputs, with every polarity, gives its truth table back', () => {
    for (const n of [2, 3]) for (let f = 0; f < 1 << (1 << n); f++) {
      const t = f.toString(2).padStart(1 << n, '0');
      let fewest = Infinity;
      for (let m = 0; m < 1 << n; m++) {
        const r = run(t, Array.from({ length: n }, (_, v) => Boolean((m >> v) & 1)));
        const form = showRm(r.form);
        for (let row = 0; row < 1 << n; row++) if (evaluate(form, row, n) !== Number(t[row])) throw new Error(`${t} ${form}`);
        fewest = Math.min(fewest, r.form.terms.length);
      }
      expect(run(t).best.terms).toHaveLength(fewest);
    }
  });

  it('four inputs: each plain coefficient is the XOR of the outputs of all rows below it', () => {
    let seed = 11;
    for (let k = 0; k < 300; k++) {
      const t = Array.from({ length: 16 }, () => ((seed = (seed * 1103515245 + 12345) % 2147483648) >> 16) & 1);
      const r = run(t.join(''));
      r.coeffs.forEach((c, i) => expect(c).toBe(t.reduce((a, v, j) => ((j & i) === j ? a ^ v : a), 0)));
      expect(r.frames).toHaveLength(5);
      for (let row = 0; row < 16; row++) expect(evaluate(showRm(r.best), row, 4)).toBe(t[row]);
    }
  });

  it('explains every mistake', () => {
    expect(parseRm(' ', []).error).toBe('Type the output column of the truth table, such as 0110.');
    expect(parseRm('0120', []).error).toBe('Use only 0 and 1 in the output column.');
    expect(parseRm('011', []).error).toBe('The column has 3 values. It needs 4 (two inputs), 8 (three inputs) or 16 (four inputs).');
    expect(parseRm('1', []).error).toContain('The column has 1 value.');
    expect(parseRm('0110 1001', []).values!.table).toHaveLength(8);
  });
});
