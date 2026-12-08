import { describe, expect, it } from 'vitest';
import { chooseRoot, entropy, gini, parseTable, PLAY_TENNIS, show3 } from '../src/dtree';

describe('decision tree root', () => {
  it('entropy and Gini of class counts', () => {
    expect(entropy([7, 7])).toBe(1);
    expect(entropy([5, 0])).toBe(0);
    expect(show3(entropy([9, 5]))).toBe('0.94');
    expect(show3(entropy([2, 3]))).toBe('0.971');
    expect(entropy([1, 1, 1, 1])).toBe(2);
    expect(gini([5, 5])).toBe(0.5);
    expect(gini([4, 0])).toBe(0);
    expect(show3(gini([9, 5]))).toBe('0.459');
    expect(entropy([])).toBe(0);
  });
  it('the play-tennis table: Outlook wins on every measure', () => {
    const r = chooseRoot(parseTable(PLAY_TENNIS).table!);
    expect(r.rows).toBe(14);
    expect(r.classes).toEqual(['No', 'Yes']);
    expect(r.counts).toEqual([5, 9]);
    expect(r.steps).toEqual(['14 rows: 5 No, 9 Yes.', 'Entropy(S) = −(5/14)log₂(5/14) − (9/14)log₂(9/14) = 0.94 bits.']);
    const by = Object.fromEntries(r.scores.map((s) => [s.attribute, s]));
    expect(show3(by.Outlook!.gain)).toBe('0.247');
    expect(show3(by.Humidity!.gain)).toBe('0.152');
    expect(show3(by.Wind!.gain)).toBe('0.048');
    expect(show3(by.Temperature!.gain)).toBe('0.029');
    expect(show3(by.Outlook!.splitInfo)).toBe('1.577');
    expect(show3(by.Outlook!.gainRatio)).toBe('0.156');
    expect(show3(by.Humidity!.gainRatio)).toBe('0.152');
    expect(show3(by.Outlook!.giniAfter)).toBe('0.343');
    expect(show3(by.Humidity!.giniAfter)).toBe('0.367');
    expect(show3(by.Wind!.giniAfter)).toBe('0.429');
    expect([r.bestGain, r.bestRatio, r.bestGini]).toEqual(['Outlook', 'Outlook', 'Outlook']);
    expect(by.Outlook!.values.map((v) => [v.value, v.counts])).toEqual([['Sunny', [3, 2]], ['Overcast', [0, 4]], ['Rain', [2, 3]]]);
    expect(by.Outlook!.steps).toEqual([
      'Outlook = Sunny: 5 rows (3 No, 2 Yes), entropy 0.971.',
      'Outlook = Overcast: 4 rows (0 No, 4 Yes), entropy 0.',
      'Outlook = Rain: 5 rows (2 No, 3 Yes), entropy 0.971.',
      'Entropy after the split = (5/14)(0.971) + (4/14)(0) + (5/14)(0.971) = 0.694.',
      'Gain(S, Outlook) = 0.94 − 0.694 = 0.247.',
    ]);
  });
  it('gain ratio can disagree with gain: an ID-like column', () => {
    const t = parseTable('Id, Size, Class\na, big, Yes\nb, big, Yes\nc, big, Yes\nd, small, No\ne, small, No\nf, small, Yes').table!;
    const r = chooseRoot(t);
    expect(r.bestGain).toBe('Id'); // six one-row branches, gain = whole entropy
    expect(show3(r.scores[0]!.gain)).toBe('0.918');
    expect(show3(r.scores[0]!.splitInfo)).toBe('2.585');
    expect(show3(r.scores[0]!.gainRatio)).toBe('0.355');
    expect(show3(r.scores[1]!.gainRatio)).toBe('0.459');
    expect([r.bestRatio, r.bestGini]).toEqual(['Size', 'Id']);
    expect(r.steps[1]).toBe('Entropy(S) = −(4/6)log₂(4/6) − (2/6)log₂(2/6) = 0.918 bits.');
    expect(chooseRoot(parseTable('A, B\nx, p\ny, q').table!).steps[1]).toBe('Entropy(S) = −(1/2)log₂(1/2) − (1/2)log₂(1/2) = 1 bit.');
  });
  it('reads tables and explains what is wrong', () => {
    const t = parseTable('A | B\nx | yes\nX | no\ny | YES').table!;
    expect(t.attributes).toEqual(['A']);
    expect(t.target).toBe('B');
    expect(t.rows).toEqual([['x', 'yes'], ['x', 'no'], ['y', 'yes']]);
    expect(parseTable('A, B').error).toContain('at least 2 rows');
    expect(parseTable('A\nx\ny').error).toContain('at least 2 columns');
    expect(parseTable('A, B\nx, yes\ny').error).toBe('Row 2 has 1 value; it needs 2, one for each column.');
    expect(parseTable('A, A\nx, yes\ny, no').error).toBe('Two columns have the same name.');
    expect(parseTable('A, B\nx, yes\ny, yes').error).toContain('same class');
    expect(parseTable('A, B\n1, y\n2, n\n3, y\n4, n\n5, y\n6, n\n7, y').error).toContain('"A" has 7 different values');
    expect(parseTable('A,B,C,D,E,F,G\n1,2,3,4,5,6,y\n1,2,3,4,5,6,n').error).toContain('at most 5 attributes');
  });
  it('random tables: gain is between 0 and the entropy, Gini after is at most Gini before', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 4 + Math.floor(rnd() * 12);
      const rows = Array.from({ length: n }, (_, i) => [`a${Math.floor(rnd() * 3)}`, `b${Math.floor(rnd() * 4)}`, i === 0 ? 'p' : i === 1 ? 'q' : rnd() < 0.5 ? 'p' : 'q']);
      const r = chooseRoot({ attributes: ['A', 'B'], target: 'C', rows });
      for (const s of r.scores) {
        expect(s.gain).toBeGreaterThanOrEqual(-1e-12);
        expect(s.gain).toBeLessThanOrEqual(r.entropy + 1e-12);
        expect(s.giniAfter).toBeLessThanOrEqual(r.gini + 1e-12);
        expect(s.values.reduce((a, v) => a + v.total, 0)).toBe(n);
      }
    }
  });
});
