import { describe, expect, it } from 'vitest';
import { contFracNote, parseContFrac, rootTerms, solveContFrac } from '../src/contfrac';

const run = (t: string) => {
  const p = parseContFrac(t);
  if (!p.values) throw new Error(p.error);
  return solveContFrac(p.values);
};
const error = (t: string) => parseContFrac(t).error;
const conv = (t: string) => run(t).steps.map((x) => `${x.p}/${x.q}`);

describe('Continued fractions', () => {
  it('textbook fractions and decimals', () => {
    expect(run('415/93').answer).toBe('415/93 = [4; 2, 6, 7].');
    expect(run('355/113').answer).toBe('355/113 = [3; 7, 16].');
    expect(conv('3.14159265').slice(0, 4)).toEqual(['3/1', '22/7', '333/106', '355/113']);
    expect(run('0.75').answer).toBe('3/4 = [0; 1, 3].');
    expect(run('10/4').answer).toBe('5/2 = [2; 2].');
    expect(run('7').answer).toBe('7/1 = [7].');
    expect(run('7').lines[1]).toBe('This is a whole number, so there is only one term.');
  });

  it('known blocks and Pell solutions', () => {
    const block = (n: number) => rootTerms(n).period.map(Number);
    expect(block(2)).toEqual([2]);
    expect(block(3)).toEqual([1, 2]);
    expect(block(7)).toEqual([1, 1, 1, 4]);
    expect(block(13)).toEqual([1, 1, 1, 1, 6]);
    expect(block(19)).toEqual([2, 1, 3, 1, 2, 8]);
    const pell = (n: number) => { const { x, y } = run(`√${n}`).pell!; return [x, y]; };
    expect(pell(2)).toEqual([3n, 2n]);
    expect(pell(7)).toEqual([8n, 3n]);
    expect(pell(13)).toEqual([649n, 180n]);
    expect(pell(61)).toEqual([1766319049n, 226153980n]);
  });

  it('every root up to 999: the block is a palindrome before its last term, and the Pell solution holds', () => {
    for (let n = 2; n <= 999; n++) {
      if (Number.isInteger(Math.sqrt(n))) continue;
      const { period, pell, steps } = solveContFrac({ kind: 'root', n });
      const inner = period.slice(0, -1);
      expect(inner).toEqual([...inner].reverse());
      expect(pell!.x ** 2n - BigInt(n) * pell!.y ** 2n).toBe(1n);
      steps.forEach((x, i) => expect(Math.sign(x.error)).toBe(i % 2 ? 1 : -1));
    }
    // The smallest solution, by trying every y.
    for (let n = 2; n <= 60; n++) {
      if (Number.isInteger(Math.sqrt(n)) || n === 46 || n === 53) continue;
      let y = 1;
      while (!Number.isInteger(Math.sqrt(n * y * y + 1))) y++;
      expect(Number(solveContFrac({ kind: 'root', n }).pell!.y)).toBe(y);
    }
  });

  it('random fractions: rebuilt from their terms, and every convergent beats all smaller bottoms', () => {
    let seed = 17;
    const rnd = (k: number) => 1 + Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 200; t++) {
      const [p, q] = [rnd(900), rnd(400)];
      const r = run(`${p}/${q}`);
      const back = r.steps.map((x) => Number(x.a)).reduceRight((acc, a) => (acc === null ? a : a + 1 / acc), null as number | null)!;
      expect(back).toBeCloseTo(p / q, 9);
      expect(r.steps.at(-1)!.error).toBe(0);
      r.steps.slice(1).forEach((x, i) => {
        const before = r.steps[i]!;
        expect([1n, -1n]).toContain(x.p * before.q - before.p * x.q);
        expect(x.error).toBeCloseTo(Number(x.p) / Number(x.q) - p / q, 12);
        for (let b = 1; b < Number(x.q); b++) expect(Math.abs(Math.round((p / q) * b) / b - p / q)).toBeGreaterThanOrEqual(Math.abs(x.error) - 1e-12);
      });
    }
  });

  it('notes', () => {
    const r = run('355/113');
    expect(contFracNote(r, 0)).toBe('The whole part is 3: 3 squares fit side by side. Stopping here gives 3/1, too small by 0.1416.');
    expect(contFracNote(r, 1)).toBe('Term 1 is 7: 7 squares fit into the strip that was left. Stopping here gives 22/7, too large by 0.001264.');
    expect(contFracNote(r, 2)).toContain('355/113, which is exact.');
    expect(contFracNote(run('3/4'), 0)).toContain('not even one square fits, so the next term cuts across');
  });

  it('one square, tiny errors and where the Pell solution sits', () => {
    expect(contFracNote(run('1.5'), 0)).toBe('The whole part is 1: 1 square fits. Stopping here gives 1/1, too small by 0.5.');
    expect(contFracNote(run('√7'), 1)).toContain('Term 1 is 1: 1 square fits into the strip that was left.');
    expect(contFracNote(run('3.14159265'), 9)).toContain('too large by less than 10⁻¹².');
    expect(run('√13').lines.at(-1)).toBe('Smallest whole numbers with x² − 13y² = 1: x = 649, y = 180. They come from the convergent just before the last term of the second block, because the block length is odd.');
    expect(run('√7').lines.at(-1)).toContain('the first block, because the block length is even');
  });

  it('mistakes', () => {
    expect(error('pi')).toBe('Type a fraction such as 355/113, a decimal such as 3.1416, or a root such as √7 or sqrt 7.');
    expect(error('√9')).toBe('√9 is the whole number 3. Choose a number that is not a square.');
    expect(error('sqrt 1000')).toBe('The number under the root must be 2 to 999.');
    expect(error('5/0')).toBe('The number under the line cannot be 0.');
    expect(error('0')).toBe('The number must be larger than 0.');
    expect(error('1/12345678901')).toBe('Use at most 9 digits above and below the line.');
  });
});
