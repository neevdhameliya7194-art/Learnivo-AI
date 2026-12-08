import { describe, expect, it } from 'vitest';
import { classMetrics, confusionFromLabels, parseConfusion } from '../src/confusion';

const get = (r: ReturnType<typeof classMetrics>, id: string) => r.metrics.find((m) => m.id === id)!;

describe('confusion matrix metrics', () => {
  it('a standard example: TP 40, FP 10, FN 20, TN 30', () => {
    const r = classMetrics(parseConfusion('40', '10', '20', '30').c!);
    expect(r.total).toBe(100);
    expect([r.actualPositive, r.actualNegative]).toEqual([60, 40]);
    expect(get(r, 'accuracy').text).toBe('0.7 (70%)');
    expect(get(r, 'error').text).toBe('0.3 (30%)');
    expect(get(r, 'precision').text).toBe('0.8 (80%)');
    expect(get(r, 'precision').working).toBe('40 ÷ (40 + 10)');
    expect(get(r, 'recall').text).toBe('0.6667 (66.67%)');
    expect(get(r, 'specificity').text).toBe('0.75 (75%)');
    expect(get(r, 'fpr').text).toBe('0.25 (25%)');
    expect(get(r, 'f1').text).toBe('0.7273 (72.73%)');
    expect(get(r, 'f1').working).toBe('2 × 40 ÷ (2 × 40 + 10 + 20)');
    expect(r.notes).toEqual([]);
  });
  it('the accuracy trap on unbalanced data, and undefined values', () => {
    const r = classMetrics({ tp: 1, fp: 1, fn: 9, tn: 989 });
    expect(get(r, 'accuracy').text).toBe('0.99 (99%)');
    expect(get(r, 'recall').text).toBe('0.1 (10%)');
    expect(r.notes).toEqual(['Accuracy looks high (99%) only because 99% of the examples are negative. Recall shows the model misses most positives.', 'Precision is much higher than recall: when it says positive it is usually right, but it misses many positives.']);
    const none = classMetrics({ tp: 0, fp: 0, fn: 5, tn: 95 });
    expect(get(none, 'precision').value).toBeNull();
    expect(get(none, 'precision').text).toBe('not defined (division by 0)');
    expect(get(none, 'recall').value).toBe(0);
    expect(get(none, 'f1').value).toBe(0);
    expect(none.notes[0]).toBe('Nothing was predicted positive, so precision has no value.');
    const allPos = classMetrics({ tp: 3, fp: 0, fn: 1, tn: 0 });
    expect(allPos.notes).toContain('There are no actual negatives, so specificity and the false positive rate have no value.');
    expect(classMetrics({ tp: 0, fp: 2, fn: 0, tn: 5 }).notes).toContain('There are no actual positives, so recall has no value.');
  });
  it('builds the matrix from two lists of labels', () => {
    const r = confusionFromLabels('1 0 1 1 0 1 0 0 1 0', '1 0 0 1 0 1 1 0 1 0');
    expect(r).toEqual({ c: { tp: 4, fp: 1, fn: 1, tn: 4 }, positive: '1', negative: '0' });
    const spam = confusionFromLabels('spam, ham, Spam, ham', 'spam, spam, ham, ham');
    expect(spam).toEqual({ c: { tp: 1, fp: 1, fn: 1, tn: 1 }, positive: 'spam', negative: 'ham' });
    const cat = confusionFromLabels('cat dog cat', 'cat cat dog', 'dog');
    expect(cat).toEqual({ c: { tp: 0, fp: 1, fn: 1, tn: 1 }, positive: 'dog', negative: 'cat' });
    expect(confusionFromLabels('cat dog', 'cat dog').positive).toBe('cat');
    expect(confusionFromLabels('1 0 1', '1 0').error).toBe('There are 3 actual labels but 2 predicted ones. The two lists must be the same length.');
    expect(confusionFromLabels('a b c', 'a b c').error).toContain('3 different labels');
    expect(confusionFromLabels('', '1').error).toContain('actual labels');
    expect(confusionFromLabels('1', '').error).toContain('predicted labels');
    expect(confusionFromLabels('1 0', '1 0', 'yes').error).toBe('The positive class "yes" is not one of the labels (1, 0).');
  });
  it('reads counts and explains mistakes', () => {
    expect(parseConfusion('1,000', '0', '5', '7').c).toEqual({ tp: 1000, fp: 0, fn: 5, tn: 7 });
    expect(parseConfusion('', '1', '1', '1').error).toBe('Type a count for TP.');
    expect(parseConfusion('1', '-2', '1', '1').error).toBe('FP must be a whole number, 0 or more.');
    expect(parseConfusion('1', '1', '1.5', '1').error).toBe('FN must be a whole number, 0 or more.');
    expect(parseConfusion('0', '0', '0', '0').error).toBe('All four counts are 0, so there is nothing to measure.');
    expect(parseConfusion('1', '1', '1', '99999999').error).toBe('Keep TN at 1,000,000 or less.');
  });
  it('random matrices: identities hold', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const c = { tp: Math.floor(rnd() * 50), fp: Math.floor(rnd() * 50), fn: Math.floor(rnd() * 50), tn: 1 + Math.floor(rnd() * 50) };
      const r = classMetrics(c);
      const v = (id: string) => get(r, id).value;
      expect(v('accuracy')! + v('error')!).toBeCloseTo(1, 12);
      expect(v('specificity')! + v('fpr')!).toBeCloseTo(1, 12);
      for (const m of r.metrics) if (m.value !== null) expect(m.value).toBeGreaterThanOrEqual(0), expect(m.value).toBeLessThanOrEqual(1);
      const [p, q, f] = [v('precision'), v('recall'), v('f1')];
      if (p !== null && q !== null && p + q > 0) {
        expect(f!).toBeCloseTo((2 * p * q) / (p + q), 12);
        expect(f!).toBeLessThanOrEqual(Math.max(p, q) + 1e-12);
        expect(f!).toBeGreaterThanOrEqual(Math.min(p, q) - 1e-12);
      }
    }
  });
});
