import { describe, expect, it } from 'vitest';
import { buildTrie, parseTrieQuery, parseTrieWords, queryTrie } from '../src/trie';

describe('trie', () => {
  const words = parseTrieWords('app, apple, apt, bat, bath, cat').words!;

  it('insertions share prefixes', () => {
    const r = buildTrie(words);
    expect(r.inserts.map((i) => [i.word, i.shared, i.created])).toEqual([
      ['app', 0, 3],
      ['apple', 3, 2],
      ['apt', 2, 1],
      ['bat', 0, 3],
      ['bath', 3, 1],
      ['cat', 0, 3],
    ]);
    expect(r.inserts[0]!.line).toBe('app: shares nothing with the tree so far and creates 3 nodes for "app".');
    expect(r.inserts[1]!.line).toBe('apple: reuses the 3 nodes of "app" and creates 2 nodes for "le".');
    expect(r.inserts[2]!.line).toBe('apt: reuses the 2 nodes of "ap" and creates 1 node for "t".');
    expect(r.nodes).toBe(13);
    expect(r.letters).toBe(21);
    expect(r.height).toBe(5);
    expect(r.countLine).toBe('13 nodes besides the root for 21 letters in 6 words: shared prefixes save 8 nodes.');
  });

  it('the outline lists the tree in alphabetical order with the words marked', () => {
    const r = buildTrie(words);
    expect(r.outline.map((o) => o.text + (o.word ? ' = ' + o.word : ''))).toEqual(['a', '· p', '· · p = app', '· · · l', '· · · · e = apple', '· · t = apt', 'b', '· a', '· · t = bat', '· · · h = bath', 'c', '· a', '· · t = cat']);
  });

  it('a word that is a prefix of an earlier word, and duplicates', () => {
    const r = buildTrie(['apple', 'app', 'apple']);
    expect(r.inserts[1]!.line).toBe('app: reuses the 3 nodes of "app" and creates no node; the node of its last letter is marked as the end of a word.');
    expect(r.inserts[2]!.duplicate).toBe(true);
    expect(r.inserts[2]!.line).toBe('apple: already stored, so nothing changes.');
    expect(r.words).toEqual(['apple', 'app']);
    expect(r.nodes).toBe(5);
    expect(buildTrie(['dog', 'cat']).countLine).toBe('6 nodes besides the root: no two words share a first letter, so nothing is shared.');
  });

  it('searching and prefix lookups', () => {
    const q = queryTrie(words, 'ap');
    expect([q.isPrefix, q.isWord, q.matched]).toEqual([true, false, 2]);
    expect(q.matches).toEqual(['app', 'apple', 'apt']);
    expect(q.walk).toBe('Walk: root → a → p. All 2 letters found, in 2 steps.');
    expect(q.wordLine).toBe('"ap" is not a stored word: the walk ends on a node that is not marked as the end of a word.');
    expect(q.prefixLine).toBe('3 stored words start with "ap": app, apple, apt.');
    const w = queryTrie(words, 'bat');
    expect([w.isPrefix, w.isWord]).toEqual([true, true]);
    expect(w.wordLine).toBe('"bat" is a stored word: the walk ends on a node marked as the end of a word.');
    expect(w.prefixLine).toBe('2 stored words start with "bat": bat, bath.');
    const miss = queryTrie(words, 'bad');
    expect([miss.isPrefix, miss.isWord, miss.matched]).toEqual([false, false, 2]);
    expect(miss.walk).toBe('Walk: root → b → a, then there is no child "d" under "ba", so the walk stops.');
    expect(miss.prefixLine).toBe('No stored word starts with "bad".');
    expect(queryTrie(words, 'dog').walk).toBe('Walk: root, then there is no child "d" under the root, so the walk stops.');
    expect(queryTrie(words, 'apples').matched).toBe(5);
    expect(queryTrie(words, 'cat').prefixLine).toBe('1 stored word starts with "cat": cat.');
  });

  it('reading mistakes', () => {
    expect(parseTrieWords('').error).toContain('Type the words to store');
    expect(parseTrieWords('app, b2b').error).toBe('"b2b" is not a word. Use letters only.');
    expect(parseTrieWords('extraordinarily').error).toContain('too long');
    expect(parseTrieWords(Array.from({ length: 17 }, () => 'a').join(' ')).error).toBe('Use at most 16 words.');
    expect(parseTrieWords('App APPLE').words).toEqual(['app', 'apple']);
    expect(parseTrieQuery('').error).toContain('Type a word');
    expect(parseTrieQuery('a-b').error).toContain('letters only');
    expect(parseTrieQuery(' Ap ').query).toBe('ap');
  });

  it('random word lists agree with plain string checks', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const word = () => Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => 'abc'[Math.floor(rnd() * 3)]).join('');
    for (let t = 0; t < 300; t++) {
      const list = Array.from({ length: 1 + Math.floor(rnd() * 12) }, word);
      const r = buildTrie(list);
      const distinct = [...new Set(list)];
      // One node per distinct non-empty prefix.
      const prefixes = new Set(distinct.flatMap((w) => Array.from({ length: w.length }, (_, i) => w.slice(0, i + 1))));
      expect(r.nodes).toBe(prefixes.size);
      expect(r.outline.length).toBe(r.nodes);
      expect(r.inserts.reduce((acc, i) => acc + i.created, 0)).toBe(r.nodes);
      expect(r.outline.filter((o) => o.word).map((o) => o.word)).toEqual([...distinct].sort());
      for (let k = 0; k < 6; k++) {
        const q = word();
        const got = queryTrie(list, q);
        expect(got.isWord).toBe(distinct.includes(q));
        expect(got.isPrefix).toBe(distinct.some((w) => w.startsWith(q)));
        expect(got.matches).toEqual(distinct.filter((w) => w.startsWith(q)).sort());
      }
    }
  });
});
