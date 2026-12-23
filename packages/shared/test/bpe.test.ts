import { describe, expect, it } from 'vitest';
import { parseBpe, solveBpe } from '../src/bpe';

const run = (text: string, merges: number, word: string) => {
  const p = parseBpe({ text, merges: String(merges), word });
  if (!p.values) throw new Error(p.error);
  return solveBpe(p.values);
};
const BOOK = 'low*5 lower*2 newest*6 widest*3';

describe('byte-pair encoding', () => {
  it('the well-known example: low, lower, newest, widest', () => {
    const r = run(BOOK, 10, 'lowest');
    expect(r.merges.slice(0, 9).map((m) => `${m.left}+${m.right} ${m.count}`)).toEqual(['e+s 9', 'es+t 9', 'est+_ 9', 'l+o 7', 'lo+w 7', 'n+e 6', 'ne+w 6', 'new+est_ 6', 'low+_ 5']);
    expect(r.answer).toBe('“lowest” becomes 2 tokens: low | est_');
    // 5·4 + 2·6 + 6·7 + 3·7 pieces at the start.
    expect(r.before).toBe(95);
    expect(r.letters).toHaveLength(11);
  });

  it('says so when a letter was never seen, and stops when no pair is seen twice', () => {
    const r = run(BOOK, 3, 'fast');
    expect(r.tokens.filter((t) => !t.known).map((t) => t.text)).toEqual(['f', 'a']);
    expect(r.lines.at(-1)).toBe('f, a never came up in training, so this tokeniser has no token for it.');
    const s = run('ab cd', 5, 'ab');
    expect(s.merges).toEqual([]);
    expect(s.lines).toContain('It stops after 0 merges, because no pair is seen twice any more.');
    expect(run('aaa*2', 1, 'aaaa').answer).toBe('“aaaa” becomes 3 tokens: aa | aa | _');
  });

  it('300 random texts against a tokeniser that works on plain strings', () => {
    let s = 5;
    const rand = (n: number) => Math.floor(((s = (s * 16807) % 2147483647) / 2147483647) * n);
    const word = () => Array.from({ length: 1 + rand(7) }, () => 'abcd'[rand(4)]).join('');
    for (let k = 0; k < 300; k++) {
      const words = Array.from({ length: 1 + rand(6) }, () => ({ w: word(), n: 1 + rand(5) }));
      const target = word();
      const r = run(words.map((x) => `${x.w}*${x.n}`).join(' '), rand(15), target);
      // The same text written out in full, with spaces between the pieces and # between the words.
      let text = `# ${words.flatMap((x) => Array.from({ length: x.n }, () => `${[...x.w].join(' ')} _`)).join(' # ')} #`;
      let mine = ` ${[...target].join(' ')} _ `;
      for (const m of r.merges) {
        const count = (a: string, b: string) => {
          const xs = text.split(' ');
          return xs.filter((x, i) => x === a && xs[i + 1] === b).length;
        };
        const xs = text.split(' ');
        const most = Math.max(...xs.slice(0, -1).map((x, i) => (x === '#' || xs[i + 1] === '#' ? 0 : count(x, xs[i + 1]!))));
        expect(m.count).toBe(most);
        expect(count(m.left, m.right)).toBe(most);
        const swap = (t: string) => t.replace(new RegExp(`(?<= )${m.left} ${m.right}(?= )`, 'g'), m.left + m.right);
        text = swap(text);
        mine = swap(mine);
      }
      expect(r.tokens.map((t) => t.text).join(' ')).toBe(mine.trim());
      expect(r.after).toBe(text.split(' ').filter((x) => x !== '#').length);
      expect(r.tokens.map((t) => t.text).join('')).toBe(`${target}_`);
    }
  });

  it('counts a word given twice together', () => {
    expect(parseBpe({ text: 'Low low*3', merges: '1', word: 'LOW' }).values).toEqual({ words: [{ word: 'low', count: 4 }], merges: 1, word: 'low' });
  });

  it('mistakes', () => {
    const e = (text: string, merges: string, word: string) => parseBpe({ text, merges, word }).error;
    expect(e('low 5', '1', 'a')).toBe('“5” is not clear. Write words of the letters a to z, such as low or low*5.');
    expect(e('abcdefghijklm', '1', 'a')).toBe('“abcdefghijklm” is too long. Use words of at most 12 letters.');
    expect(e('low*0', '1', 'a')).toBe('The count of “low” must be 1 to 99.');
    expect(e(' ', '1', 'a')).toBe('Type some words to learn from.');
    expect(e('a b c d e f g h i j k', '1', 'a')).toBe('Use at most 10 different words.');
    expect(e('low', '2.5', 'a')).toBe('The number of merges must be a whole number from 0 to 20.');
    expect(e('low', '', 'a')).toBe('The number of merges must be a whole number from 0 to 20.');
    expect(e('low', '1', 'a b')).toBe('The word to split must be one word of the letters a to z.');
    expect(e('low', '1', 'abcdefghijklm')).toBe('Split a word of at most 12 letters.');
  });
});
