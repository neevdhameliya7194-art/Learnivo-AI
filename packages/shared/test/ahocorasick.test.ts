import { describe, expect, it } from 'vitest';
import { buildAho, parseAho, solveAho } from '../src/ahocorasick';

const run = (w: string, t: string) => {
  const p = parseAho(w, t);
  if (!p.values) throw new Error(p.error);
  return solveAho(p.values);
};

describe('Aho–Corasick', () => {
  it('the classic list he, she, his, hers on "ushers"', () => {
    const r = run('he she his hers', 'ushers');
    expect(r.nodes.map((n) => n.text)).toEqual(['', 'h', 'he', 's', 'sh', 'she', 'hi', 'his', 'her', 'hers']);
    expect(Object.fromEntries(r.nodes.slice(1).map((n) => [n.text, r.nodes[n.fail]!.text]))).toEqual({ h: '', he: '', s: '', sh: 'h', she: 'he', hi: '', his: 's', her: '', hers: 's' });
    expect(r.nodes[5]!.out).toBe(2);
    expect(r.answer).toBe('3 matches in one pass: she at 2, he at 3, hers at 3.');
    expect(r.steps[3]!.note).toBe('Letter 4 is e. The edge e leads from “sh” to “she”. Found: she and he.');
    expect(r.steps[4]!.note).toBe('Letter 5 is r. “she” has no edge r: failure link to “he”. From there the edge r leads to “her”.');
    expect(r.steps[0]!.note).toBe('Letter 1 is u. The root has no edge u, so we stay there.');
    expect(r.moves).toBe(7);
  });

  it('finds a short word inside a longer one that is not finished', () => {
    const r = run('abcd bc c', 'abce');
    expect(r.answer).toBe('2 matches in one pass: bc at 2, c at 3.');
    expect(r.steps[3]!.note).toBe('Letter 4 is e. “abc” has no edge e: failure links to “bc”, then to “c”, then to the root. The root has no edge e either, so we stay there.');
    expect(run('bc', 'a bc').steps[1]!.note).toBe('Letter 2 is ␣. The root has no edge ␣, so we stay there.');
    expect(run('xyz', 'ab c').answer).toBe('None of the words is in the text.');
  });

  it('agrees with simple searching and with the definition of the links on random lists', () => {
    let seed = 9;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    const word = (n: number, k: number) => Array.from({ length: n }, () => 'abc'[rnd(k)]).join('');
    for (let t = 0; t < 600; t++) {
      const k = 1 + rnd(3);
      const words = [...new Set(Array.from({ length: 1 + rnd(6) }, () => word(1 + rnd(6), k)))];
      const text = word(1 + rnd(40), k);
      const r = solveAho({ words, text });
      const want: string[] = [];
      for (let e = 1; e <= text.length; e++) for (const w of [...words].sort((a, b) => b.length - a.length)) if (text.slice(0, e).endsWith(w)) want.push(`${w}@${e - w.length + 1}-${e}`);
      expect(r.matches.map((m) => `${m.word}@${m.start}-${m.end}`)).toEqual(want);
      expect(r.moves).toBeLessThanOrEqual(2 * text.length);
      const { nodes, order } = buildAho(words);
      const all = nodes.map((n) => n.text);
      expect(new Set(all)).toEqual(new Set(['', ...words.flatMap((w) => Array.from(w, (_, i) => w.slice(0, i + 1)))]));
      expect(order).toHaveLength(nodes.length - 1);
      for (const n of nodes.slice(1)) {
        const suffixes = Array.from({ length: n.text.length }, (_, i) => n.text.slice(i + 1));
        expect(nodes[n.fail]!.text).toBe(suffixes.find((s) => all.includes(s)));
        expect(n.out < 0 ? undefined : nodes[n.out]!.text).toBe(suffixes.find((s) => words.includes(s)));
      }
      // The state after every letter is the longest suffix of the text so far that is in the trie.
      r.steps.forEach((s, i) => {
        const seen = text.slice(0, i + 1);
        expect(nodes[s.to]!.text).toBe(Array.from({ length: seen.length + 1 }, (_, j) => seen.slice(j)).find((x) => all.includes(x)));
      });
    }
  });

  it('clear mistakes', () => {
    const e = (w: string, t = 'abc') => parseAho(w, t).error;
    expect(e(' ')).toBe('Type at least one word to look for.');
    expect(e('a b c d e f g')).toBe('Use at most 6 words.');
    expect(e('a-b')).toBe('"a-b": use only letters a to z and digits.');
    expect(e('abcdefghi')).toBe('"abcdefghi" is too long. A word has at most 8 letters.');
    expect(e('ab AB')).toBe('"ab" is in the list twice.');
    expect(e('abcdefgh bcdefgha cdefghab defghabc')).toBe('These words need 33 nodes. The picture has room for 26, so use fewer or shorter words.');
    expect(e('a', ' ')).toBe('Type a text to search in.');
    expect(e('a', 'a'.repeat(41))).toBe('The text has 41 characters. Use at most 40.');
    expect(e('a', 'a.b')).toBe('The text may have only letters a to z, digits and spaces.');
  });
});
