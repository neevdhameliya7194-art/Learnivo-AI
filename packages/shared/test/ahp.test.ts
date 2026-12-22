import { describe, expect, it } from 'vitest';
import { parseAhp, showJudgement, solveAhp } from '../src/ahp';

const base = { criteria: 'Cost Speed Support', judgements: '3 5\n2', options: 'Alpha 7 8 6\nBeta 9 5 7' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseAhp({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveAhp(p.values);
};

describe('Analytic hierarchy process', () => {
  it('judgements 3, 5 and 2: weights 0.648, 0.230, 0.122 and CR 0.003', () => {
    const r = run();
    // For three criteria the eigenvector equals the row geometric means, a textbook identity.
    const g = [Math.cbrt(15), Math.cbrt(2 / 3), Math.cbrt(1 / 10)];
    const sum = g.reduce((a, b) => a + b);
    r.weights.forEach((w, i) => expect(w).toBeCloseTo(g[i]! / sum, 10));
    expect(r.weights.map((w) => Number(w.toFixed(3)))).toEqual([0.648, 0.23, 0.122]);
    expect(r.lambda).toBeCloseTo(3.0037, 4);
    expect(r.cr).toBeCloseTo(0.0032, 4);
    expect(r.consistent).toBe(true);
    expect(r.totals[0]).toBeCloseTo((7 * g[0]! + 8 * g[1]! + 6 * g[2]!) / sum, 9);
    expect(r.ranking).toEqual([1, 0]);
  });

  it('judgements made from known weights give those weights back, with CR 0', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const raw = Array.from({ length: n }, () => 1 + rnd() * 3);
      const total = raw.reduce((a, b) => a + b);
      const criteria = raw.map((_, i) => `C${i}`);
      const r = solveAhp({ criteria, matrix: raw.map((a) => raw.map((b) => a / b)), options: [{ name: 'A', scores: raw.map(() => 5) }, { name: 'B', scores: raw.map(() => 5) }] });
      r.weights.forEach((w, i) => expect(w).toBeCloseTo(raw[i]! / total, 9));
      expect(r.cr).toBeCloseTo(0, 9);
      expect(r.answer).toContain('A and B tie at 5 out of 10');
    }
  });

  it('random judgements: A·w = λ·w, λ is at least n, and all weights are positive', () => {
    let seed = 13;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 200; t++) {
      const n = 3 + rnd(4);
      const judgements = Array.from({ length: n - 1 }, (_, i) => Array.from({ length: n - 1 - i }, () => (rnd(2) ? `${1 + rnd(9)}` : `1/${1 + rnd(9)}`)).join(' ')).join('\n');
      const r = run({ criteria: Array.from({ length: n }, (_, i) => `C${i}`).join(' '), judgements, options: `A ${'5 '.repeat(n)}\nB ${'6 '.repeat(n)}` });
      expect(r.lambda).toBeGreaterThanOrEqual(n - 1e-9);
      r.input.matrix.forEach((row, i) => expect(row.reduce((s, a, j) => s + a * r.weights[j]!, 0)).toBeCloseTo(r.lambda * r.weights[i]!, 8));
      expect(Math.min(...r.weights)).toBeGreaterThan(0);
      expect(r.ranking[0]).toBe(1);
    }
  });

  it('a circle of preferences is caught, and the worst judgement is named', () => {
    const r = run({ judgements: '3 1/3\n3' });
    expect(r.consistent).toBe(false);
    expect(r.answer).toBe('Alpha and Beta tie at 7 out of 10. All criteria count equally, 33.3% each. The judgements contradict each other, so check them first.');
    const one = run({ criteria: 'A B C D', judgements: '2 4 1/8\n2 4\n2', options: 'x 1 1 1 1\ny 2 2 2 2' });
    expect(one.input.criteria[one.worst.row]).toBe('A');
    expect(one.input.criteria[one.worst.col]).toBe('D');
    expect(showJudgement(1 / 3)).toBe('1/3');
  });

  it('explains mistakes', () => {
    const e = (f: Partial<typeof base>) => parseAhp({ ...base, ...f }).error;
    expect(e({ criteria: 'Cost' })).toBe('Name 2 to 6 criteria, one word each, such as Cost Speed Support.');
    expect(e({ criteria: 'Cost cost Speed' })).toBe('Two criteria have the same name.');
    expect(e({ criteria: 'Maintainability Cost Speed' })).toBe('Keep the names of the criteria to 10 letters.');
    expect(e({ judgements: '3 5' })).toBe('3 criteria need 2 lines of judgements, one for each criterion but the last.');
    expect(e({ judgements: '3\n2' })).toBe('Line 1 compares Cost with Speed, Support, so it needs 2 numbers.');
    expect(e({ judgements: '3 10\n2' })).toBe('"10" is not a judgement from 1/9 to 9. Write 3, or 1/3 for the other way round.');
    expect(e({ judgements: '3 1/0\n2' })).toContain('"1/0" is not a judgement');
    expect(e({ options: 'Alpha 1 2 3' })).toBe('Type 2 to 6 options, one on each line: a name and a score from 0 to 10 for every criterion.');
    expect(e({ options: 'Alpha 1 2 3\nBeta 1 2 11' })).toBe('Option 2 needs a one-word name and 3 scores from 0 to 10.');
    expect(e({ options: 'Alpha 1 2 3\nAlpha 1 2 3' })).toBe('The option Alpha is listed twice.');
  });
});
