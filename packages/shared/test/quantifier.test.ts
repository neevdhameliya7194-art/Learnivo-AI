import { describe, expect, it } from 'vitest';
import { parseQuantifier, solveQuantifier, QUANT_ORDERS, QUANT_PREDICATES, type QuantOrder, type QuantPredicate } from '../src/quantifier';

const run = (d: string, p: QuantPredicate, o: QuantOrder) => {
  const x = parseQuantifier(d, p, o);
  if (!x.values) throw new Error(x.error);
  return solveQuantifier(x.values);
};
const ORDERS = Object.keys(QUANT_ORDERS) as QuantOrder[];
const PREDS = Object.keys(QUANT_PREDICATES) as QuantPredicate[];

describe('Nested quantifiers over a finite domain', () => {
  it('order matters: ∀x∃y (x < y) fails at the largest x, and every x has a successor otherwise', () => {
    const r = run('1 2 3 4', 'lt', 'AxEy');
    expect(r.answer).toBe('∀x ∃y (x < y) is false on {1, 2, 3, 4}: x = 4 fails its inner test.');
    expect(r.negation).toBe('∃x ∀y (x ≥ y)');
    expect(r.rows.map((x) => x.inner ?? null)).toEqual([2, 3, 4, null]);
    expect(r.rows[3]!.note).toBe('x = 4: ∃y (4 < y) is false: no y works.');
    expect(r.decider).toBe(3);
  });

  it('divides on {1, 2, 3, 6}: ∃y∀x picks 6, ∃x∀y picks 1', () => {
    expect(run('1 2 3 6', 'divides', 'EyAx').answer).toBe('∃y ∀x (x divides y) is true on {1, 2, 3, 6}: y = 6 passes its inner test.');
    expect(run('1 2 3 6', 'divides', 'ExAy').answer).toBe('∃x ∀y (x divides y) is true on {1, 2, 3, 6}: x = 1 passes its inner test.');
    const r = run('1 2 3 6', 'divides', 'EyAx');
    expect(r.rows[0]!.note).toBe('y = 1: ∀x (x divides 1) is false: x = 2 is a counterexample.');
    expect(r.table[1]).toEqual([false, true, false, true]);
  });

  it('additive inverses: ∀x∃y (x + y = 0) is true on a symmetric domain, with negatives in brackets', () => {
    const r = run('−2 −1 0 1 2', 'sumZero', 'AxEy');
    expect(r.answer).toBe('∀x ∃y (x + y = 0) is true on {−2, −1, 0, 1, 2}: every x passes its inner test.');
    expect(r.rows[0]!.note).toBe('x = −2: ∃y ((−2) + y = 0) is true: y = 2 is a witness.');
    expect(r.decider).toBeUndefined();
    expect(run('−2 −1 0 1', 'sumZero', 'AxEy').value).toBe(false);
  });

  it('matches a direct nested loop, the negation is always the opposite, and ∃y∀x implies ∀x∃y, on random domains', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const set = new Set<number>();
      const size = 1 + Math.floor(rnd() * 6);
      while (set.size < size) set.add(Math.floor(rnd() * 13) - 4);
      const d = [...set];
      const text = d.map((n) => (n < 0 ? `−${-n}` : String(n))).join(' ');
      for (const p of PREDS) {
        const f = QUANT_PREDICATES[p].test;
        const brute: Record<QuantOrder, boolean> = {
          AxAy: d.every((x) => d.every((y) => f(x, y))),
          AxEy: d.every((x) => d.some((y) => f(x, y))),
          ExAy: d.some((x) => d.every((y) => f(x, y))),
          ExEy: d.some((x) => d.some((y) => f(x, y))),
          AyEx: d.every((y) => d.some((x) => f(x, y))),
          EyAx: d.some((y) => d.every((x) => f(x, y))),
        };
        for (const o of ORDERS) {
          const r = run(text, p, o);
          expect(r.value).toBe(brute[o]);
          // The negation, read with the negated predicate, has the opposite value.
          const O = QUANT_ORDERS[o];
          const outer = (g: (v: number) => boolean) => (O.outerAll ? d.some(g) : d.every(g));
          const inner = (g: (v: number) => boolean) => (O.innerAll ? d.some(g) : d.every(g));
          const neg = outer((a) => inner((b) => !(O.outer === 'x' ? f(a, b) : f(b, a))));
          expect(neg).toBe(!r.value);
        }
        if (brute.EyAx) expect(brute.AxEy).toBe(true);
        if (brute.ExAy) expect(brute.AyEx).toBe(true);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseQuantifier(' ', 'lt', 'AxAy').error).toBe('Type the domain: a few whole numbers such as 1 2 3 4.');
    expect(parseQuantifier('1 2.5', 'lt', 'AxAy').error).toBe('"2.5" is not a whole number from −99 to 99.');
    expect(parseQuantifier('1 100', 'lt', 'AxAy').error).toBe('"100" is not a whole number from −99 to 99.');
    expect(parseQuantifier('1 2 1', 'lt', 'AxAy').error).toBe('1 appears twice. A domain is a set, so list each number once.');
    expect(parseQuantifier('1 2 3 4 5 6 7 8 9', 'lt', 'AxAy').error).toBe('Use at most 8 numbers so the table fits.');
    expect(parseQuantifier('{1, 2, −3}', 'lt', 'AxAy').values?.domain).toEqual([1, 2, -3]);
  });
});
