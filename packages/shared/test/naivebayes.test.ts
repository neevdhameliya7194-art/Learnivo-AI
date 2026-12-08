import { describe, expect, it } from 'vitest';
import { parseTable, PLAY_TENNIS } from '../src/dtree';
import { naiveBayes, parseNbQuery, showSmall } from '../src/naivebayes';

const tennis = parseTable(PLAY_TENNIS).table!;

describe('naive Bayes', () => {
  it('the play-tennis example: Sunny, Cool, High, Strong is No', () => {
    const q = parseNbQuery('Outlook = sunny, Temperature = Cool, Humidity = High, Wind = Strong', tennis).query!;
    expect(q[0]).toEqual({ attribute: 'Outlook', value: 'Sunny' });
    const r = naiveBayes(tennis, q, false);
    const [no, yes] = r.classes;
    expect([no!.name, no!.count, yes!.name, yes!.count]).toEqual(['No', 5, 'Yes', 9]);
    expect(yes!.factors.map((f) => f.fraction)).toEqual(['2/9', '3/9', '3/9', '3/9']);
    expect(no!.factors.map((f) => f.fraction)).toEqual(['3/5', '1/5', '4/5', '3/5']);
    expect(yes!.score).toBeCloseTo(0.005291, 6);
    expect(no!.score).toBeCloseTo(0.020571, 6);
    expect(no!.probability).toBeCloseTo(0.795, 3);
    expect(r.predicted).toBe('No');
    expect(r.tie).toBe(false);
    expect(r.notes).toEqual([]);
    expect(yes!.working).toBe('P(Yes) × P(Sunny | Yes) × P(Cool | Yes) × P(High | Yes) × P(Strong | Yes) = 9/14 × 2/9 × 3/9 × 3/9 × 3/9 = 0.00529');
  });
  it('a zero factor wipes out the product, and Laplace smoothing repairs it', () => {
    const q = parseNbQuery('Outlook = Overcast', tennis).query!;
    const plain = naiveBayes(tennis, q, false);
    expect(plain.classes[0]!.score).toBe(0); // no "No" row is Overcast
    expect(plain.predicted).toBe('Yes');
    expect(plain.notes).toEqual(['No has a zero factor, which wipes out the whole product. Laplace smoothing avoids this.']);
    const smooth = naiveBayes(tennis, q, true);
    expect(smooth.classes[0]!.factors[0]!.fraction).toBe('(0+1)/(5+3)');
    expect(smooth.classes[1]!.factors[0]!.fraction).toBe('(4+1)/(9+3)');
    expect(smooth.classes[0]!.score).toBeCloseTo((5 / 14) * (1 / 8), 12);
    expect(smooth.notes).toEqual([]);
    expect(smooth.predicted).toBe('Yes');
  });
  it('a value never seen, all-zero products and ties are explained', () => {
    const q = parseNbQuery('Outlook = Foggy', tennis).query!;
    const plain = naiveBayes(tennis, q, false);
    expect(plain.notes).toEqual(['Outlook = Foggy never appears in the table, so every class gets 0 for it.', 'Every class has a zero factor, so the products are all 0 and nothing can be decided. Turn on Laplace smoothing.']);
    expect(plain.classes.every((c) => c.probability === 0)).toBe(true);
    const smooth = naiveBayes(tennis, q, true);
    expect(smooth.classes[0]!.factors[0]!.fraction).toBe('(0+1)/(5+4)');
    expect(smooth.notes).toEqual(['Outlook = Foggy never appears in the table; smoothing still gives it a small probability.']);
    const even = parseTable('A, C\nx, p\nx, q\ny, p\ny, q').table!;
    const tie = naiveBayes(even, parseNbQuery('A = x', even).query!, false);
    expect(tie.tie).toBe(true);
    expect(tie.notes).toEqual(['p and q have the same score, so this is a tie; the first one listed is shown.']);
  });
  it('reads the example and explains mistakes', () => {
    expect(parseNbQuery('', tennis).error).toBe('Type the example to classify, like Outlook = Sunny.');
    expect(parseNbQuery('Sunny', tennis).error).toBe('"Sunny" is not in the form attribute = value.');
    expect(parseNbQuery('Sky = Blue', tennis).error).toBe('There is no attribute "Sky". The attributes are Outlook, Temperature, Humidity, Wind.');
    expect(parseNbQuery('Play = Yes', tennis).error).toBe('Play is the class being predicted, so leave it out of the example.');
    expect(parseNbQuery('Wind = Weak; wind: Strong', tennis).error).toBe('Wind is given twice.');
    expect(parseNbQuery('wind: STRONG', tennis).query).toEqual([{ attribute: 'Wind', value: 'Strong' }]);
  });
  it('small numbers are shown readably', () => {
    expect(showSmall(0)).toBe('0');
    expect(showSmall(0.020571)).toBe('0.0206');
    expect(showSmall(0.5)).toBe('0.5');
    expect(showSmall(0.0000529)).toBe('5.29 × 10^−5');
  });
  it('random tables: probabilities add up to 1, smoothing leaves no zero, the winner has the largest score', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 4 + Math.floor(rnd() * 14);
      const rows = Array.from({ length: n }, (_, i) => [`a${Math.floor(rnd() * 3)}`, `b${Math.floor(rnd() * 2)}`, i === 0 ? 'p' : i === 1 ? 'q' : rnd() < 0.3 ? 'r' : rnd() < 0.5 ? 'p' : 'q']);
      const table = { attributes: ['A', 'B'], target: 'C', rows };
      const query = [{ attribute: 'A', value: `a${Math.floor(rnd() * 3)}` }, { attribute: 'B', value: `b${Math.floor(rnd() * 2)}` }];
      for (const laplace of [false, true]) {
        const r = naiveBayes(table, query, laplace);
        const sum = r.classes.reduce((s, c) => s + c.probability, 0);
        if (r.classes.some((c) => c.score > 0)) expect(sum).toBeCloseTo(1, 9);
        if (laplace) expect(r.classes.every((c) => c.score > 0)).toBe(true);
        const best = Math.max(...r.classes.map((c) => c.score));
        expect(r.classes.find((c) => c.name === r.predicted)!.score).toBeCloseTo(best, 12);
        for (const c of r.classes) for (const f of c.factors) expect(f.p).toBeGreaterThanOrEqual(0), expect(f.p).toBeLessThanOrEqual(1);
      }
    }
  });
});
