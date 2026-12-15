import { describe, expect, it } from 'vitest';
import { ROC_EXAMPLES, parseRoc, solveRoc } from '../src/roc';

const run = (data: string, t = '0.5') => {
  const p = parseRoc(data, t);
  if (!p.values) throw new Error(p.error);
  return solveRoc(p.values);
};

describe('ROC curve and AUC', () => {
  it('ten examples: AUC 0.8, Youden at 0.55 and the counts at 0.54', () => {
    const e = ROC_EXAMPLES[0];
    const r = run(e.data, e.threshold);
    expect(r.P).toBe(5);
    expect(r.N).toBe(5);
    expect(r.points).toHaveLength(11);
    expect(r.auc).toBeCloseTo(0.8, 12);
    expect(r.pairs).toEqual({ right: 20, ties: 0, total: 25 });
    expect(r.best.threshold).toBe(0.55);
    expect(r.at).toMatchObject({ tp: 4, fp: 2, fn: 1, tn: 3 });
    expect(r.answer).toBe('AUC = 0.8 (good). At threshold 0.54, TPR = 0.8 and FPR = 0.4.');
    expect(r.steps[3]).toBe('Check by pairs: of the 25 (positive, negative) pairs, 20 have the positive scored higher: 20/25 = 0.8.');
    expect(r.points.at(-1)).toMatchObject({ tpr: 1, fpr: 1 });
  });

  it('perfect, tied, upside-down and a threshold above every score', () => {
    expect(run(ROC_EXAMPLES[1].data).auc).toBe(1);
    const t = run(ROC_EXAMPLES[2].data, '0.6');
    expect(t.auc).toBeCloseTo(0.625, 12);
    expect(t.steps[3]).toBe('Check by pairs: of the 16 (positive, negative) pairs, 8 have the positive scored higher and 4 are tied (half each): (8 + 4/2)/16 = 0.625.');
    const w = run(ROC_EXAMPLES[3].data);
    expect(w.auc).toBeCloseTo(1 / 9, 12);
    expect(w.steps[3]).toBe('Check by pairs: of the 9 (positive, negative) pairs, 1 has the positive scored higher: 1/9 = 0.1111.');
    // Flipping every label mirrors the AUC.
    const flipped = run(ROC_EXAMPLES[3].data.replace(/ 1/g, ' x').replace(/ 0/g, ' 1').replace(/ x/g, ' 0'));
    expect(flipped.auc).toBeCloseTo(1 - w.auc, 12);
    const none = run('0.9 1, 0.2 0', '5');
    expect(none.at.precision).toBeNull();
    expect(none.steps[5]).toBe('At your threshold 5: TP 0, FP 0, FN 1, TN 1, so TPR = 0, FPR = 0, nothing is predicted positive and accuracy = 0.5.');
    // Negative scores (margins) are fine.
    expect(run('−2 0, −1 1, 3 1', '0').auc).toBe(1);
  });

  it('on 400 random sets trapezoid AUC equals the pair count, and the curve only rises', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const n = 2 + Math.floor(rnd() * 20);
      const ex = Array.from({ length: n }, (_, i) => `${Math.floor(rnd() * 10) / 10} ${i === 0 ? 1 : i === 1 ? 0 : rnd() < 0.5 ? 1 : 0}`);
      const r = run(ex.join(', '), String(Math.floor(rnd() * 10) / 10));
      expect(r.auc).toBeCloseTo((r.pairs.right + r.pairs.ties / 2) / r.pairs.total, 12);
      for (let i = 1; i < r.points.length; i++) {
        expect(r.points[i]!.tpr).toBeGreaterThanOrEqual(r.points[i - 1]!.tpr);
        expect(r.points[i]!.fpr).toBeGreaterThanOrEqual(r.points[i - 1]!.fpr);
      }
      expect(r.at.tp + r.at.fn).toBe(r.P);
      expect(r.at.fp + r.at.tn).toBe(r.N);
      // No threshold beats Youden's choice.
      for (const p of r.points.slice(1)) expect(p.tpr - p.fpr).toBeLessThanOrEqual(r.best.tpr - r.best.fpr + 1e-12);
    }
  });

  it('clear mistakes', () => {
    expect(parseRoc('', '0.5').error).toBe('Type each example as a score and its true label (1 or 0), such as 0.9 1, 0.4 0.');
    expect(parseRoc('0.9', '0.5').error).toBe('"0.9" is not a score and label pair. Write the score, a space, then 1 or 0.');
    expect(parseRoc('a 1, 0.2 0', '0.5').error).toBe('"a 1" is not a score and label pair. Write the score, a space, then 1 or 0.');
    expect(parseRoc('0.9 2, 0.2 0', '0.5').error).toBe('The label in "0.9 2" must be 1 (positive) or 0 (negative).');
    expect(parseRoc('0.9 1, 0.2 1', '0.5').error).toBe('Give at least one positive (1) and one negative (0) example.');
    expect(parseRoc('0.9 1, 0.2 0', 'x').error).toBe('The threshold must be a number.');
    expect(parseRoc(Array.from({ length: 41 }, () => '0.5 1').join(','), '0.5').error).toBe('Use at most 40 examples.');
  });
});
