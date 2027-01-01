import { describe, expect, it } from 'vitest';
import { TRIGRAM_EXAMPLES, parseTrigram, solveTrigram, trigramSet, type TrigramFields } from '../src/trigram';

const base = TRIGRAM_EXAMPLES[0]!.fields;
const run = (f: Partial<TrigramFields>) => {
  const p = parseTrigram({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveTrigram(p.values);
};
const err = (f: Partial<TrigramFields>) => parseTrigram({ ...base, ...f }).error;
let seed = 13;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const word = (n: number) => Array.from({ length: n }, () => 'abn'[rnd(3)]).join('');

describe('Trigram index', () => {
  it('the examples of the PostgreSQL manual', () => {
    expect(trigramSet('cat').sort()).toEqual(['  c', ' ca', 'at ', 'cat']);
    expect(trigramSet('foo|bar').sort()).toEqual(['  b', '  f', ' ba', ' fo', 'ar ', 'bar', 'foo', 'oo ']);
    const r = run({ rows: 'two words', query: 'word' });
    expect(r.rows[0]!.similarity).toBeCloseTo(0.363636, 6);
  });

  it('the same text is 1, nothing in common is 0, and both ways round give the same', () => {
    expect(run({ rows: 'Delhi', query: 'delhi' }).rows[0]!.similarity).toBe(1);
    const none = run({ rows: 'xyz', query: 'delhi' });
    expect([none.rows[0]!.similarity, none.candidates]).toEqual([0, 0]);
    for (let t = 0; t < 200; t++) {
      const [a, b] = [word(1 + rnd(8)), word(1 + rnd(8))];
      expect(run({ rows: a, query: b }).rows[0]!.similarity).toBe(run({ rows: b, query: a }).rows[0]!.similarity);
    }
  });

  it('similarity agrees with sets built letter by letter', () => {
    const plain = (s: string) => {
      const p = `  ${s} `;
      const o: string[] = [];
      for (let i = 0; i + 2 < p.length; i++) if (!o.includes(p[i]! + p[i + 1]! + p[i + 2]!)) o.push(p[i]! + p[i + 1]! + p[i + 2]!);
      return o;
    };
    for (let t = 0; t < 300; t++) {
      const rows = Array.from({ length: 5 }, () => word(1 + rnd(10)));
      const q = word(1 + rnd(10));
      const r = run({ rows: rows.join('\n'), query: q, threshold: '0.4' });
      rows.forEach((w, k) => {
        const [a, b] = [plain(w), plain(q)];
        const both = a.filter((g) => b.includes(g)).length;
        const all = [...a, ...b.filter((g) => !a.includes(g))].length;
        expect(r.rows[k]!.similarity).toBeCloseTo(both / all, 12);
        expect(r.rows[k]!.found).toBe(both / all >= 0.4);
      });
    }
  });

  it('contains: the index never loses a match, and checking removes the false ones', () => {
    let wrong = 0;
    for (let t = 0; t < 500; t++) {
      const rows = Array.from({ length: 6 }, () => word(2 + rnd(9)));
      const query = word(1 + rnd(6));
      const r = run({ rows: rows.join('\n'), query, mode: 'contains' });
      r.rows.forEach((x, k) => {
        expect(x.found).toBe(rows[k]!.indexOf(query) >= 0);
        if (x.found) expect(x.candidate).toBe(true);
        if (x.candidate && !x.found) wrong++;
      });
    }
    expect(wrong).toBeGreaterThan(0);
  });

  it('the examples', () => {
    expect(run(TRIGRAM_EXAMPLES[1]!.fields).rows.filter((x) => x.found).map((x) => x.text)).toEqual(['Srinivasan', 'Shrinivasan']);
    const f = run(TRIGRAM_EXAMPLES[2]!.fields);
    expect(f.rows.filter((x) => x.candidate).map((x) => x.text)).toEqual(['Power station', 'Static friction', 'Substation']);
    expect(f.rows.filter((x) => x.found).map((x) => x.text)).toEqual(['Power station', 'Substation']);
    expect(run({ query: 'va', mode: 'contains' }).answer).toBe('Found: Srinivasan, Shrinivasan, Sreenivas, Srivastava. All 7 rows had to be read.');
  });

  it('clear mistakes', () => {
    expect(err({ rows: '' })).toBe('Type 1 to 10 rows, one on each line.');
    expect(err({ rows: 'café' })).toBe('"café" has a character that is not used here. Use English letters, digits and spaces.');
    expect(err({ rows: 'a'.repeat(30) })).toContain('is too long; use at most 24 characters.');
    expect(err({ query: '' })).toBe('Type what to search for: 1 to 24 English letters, digits or spaces.');
    expect(err({ query: 'a b', mode: 'contains' })).toBe('For a piece of a word, leave out the spaces.');
    expect(err({ threshold: '0' })).toBe('The threshold must be a number above 0 and up to 1.');
  });
});
