import { describe, expect, it } from 'vitest';
import { boundedEditDistance, checkTypedAnswer, normalizeAnswer } from '../src/typedAnswer';

describe('typed answers', () => {
  it('normalizes case, punctuation and Markdown but keeps numbers and operators', () => {
    expect(normalizeAnswer('  **Round-Robin**, scheduling! ')).toBe('round-robin scheduling');
    expect(normalizeAnswer('O(n log n)')).toBe('o n log n');
    expect(normalizeAnswer('3.14 m/s^2')).toBe('3.14 m/s^2');
  });

  it('counts edits, stopping early past the limit', () => {
    expect(boundedEditDistance('kitten', 'sitting')).toBe(3);
    expect(boundedEditDistance('abc', 'xyzxyz', 1)).toBe(2);
    expect(boundedEditDistance('netwrok', 'network')).toBe(1);
    expect(boundedEditDistance('abcdef', 'badcfe')).toBe(3);
    expect(boundedEditDistance('abcdefgh', 'hgfedcba', 2)).toBe(3);
  });

  it('stopping early never changes the answer within the limit', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const word = () => Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => 'abc'[Math.floor(rnd() * 3)]).join('');
    for (let i = 0; i < 500; i++) {
      const a = word();
      const b = word();
      const full = boundedEditDistance(a, b);
      for (const max of [0, 1, 2, 3]) expect(boundedEditDistance(a, b, max)).toBe(Math.min(full, max + 1));
    }
  });

  it('accepts exact and near-exact answers', () => {
    expect(checkTypedAnswer('Atomicity', 'atomicity')).toMatchObject({ match: 'exact', suggested: 'good' });
    expect(checkTypedAnswer('atomicty', 'Atomicity')).toMatchObject({ match: 'close', suggested: 'good' });
    expect(checkTypedAnswer('netwrok layer', 'Network layer').match).toBe('close');
  });

  it('grades longer answers by key words covered', () => {
    const back = 'A minimal set of attributes that uniquely identifies each row';
    expect(checkTypedAnswer('minimal attributes uniquely identifies each row set', back).match).toBe('close');
    expect(checkTypedAnswer('identifies each row', back)).toMatchObject({ match: 'partial', suggested: 'hard' });
    expect(checkTypedAnswer('foreign key', back)).toMatchObject({ match: 'miss', suggested: 'again' });
  });

  it('treats an empty answer as a miss', () => {
    expect(checkTypedAnswer('   ', 'TCP')).toMatchObject({ match: 'miss', coverage: 0 });
  });
});

describe('typed answers: numbers, symbols and short words', () => {
  it('never calls a different number, complexity or short term right', () => {
    for (const [typed, answer] of [['O(1)', 'O(n)'], ['3', '2'], ['ROM', 'RAM'], ['1024', '1025'], ['n^2', 'n^3'], ['O(n^2)', 'O(n log n)']]) {
      expect(checkTypedAnswer(typed!, answer!).suggested, `${typed} vs ${answer}`).not.toBe('good');
    }
  });
  it('still accepts the same number with different wording or spacing', () => {
    expect(checkTypedAnswer('o(n log n)', 'O(n log n)').suggested).toBe('good');
    expect(checkTypedAnswer('1024 bytes', '1024 bytes').match).toBe('exact');
    expect(checkTypedAnswer('Data link layr', 'Data link layer').match).toBe('close');
  });
});
