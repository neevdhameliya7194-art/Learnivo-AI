import { describe, expect, it } from 'vitest';
import { followposAccepts, parseFollowpos, solveFollowpos } from '../src/followpos';

const run = (text: string) => {
  const p = parseFollowpos(text);
  if (!p.values) throw new Error(p.error);
  return solveFollowpos(p.values);
};

describe('Regular expression straight to a DFA', () => {
  it('the textbook (a|b)*abb: followpos table and four states', () => {
    const r = run('(a|b)*abb');
    expect(r.symbols.join('')).toBe('ababb#');
    expect(r.follow).toEqual([[1, 2, 3], [1, 2, 3], [4], [5], [6], []]);
    const root = r.nodes[r.nodes.length - 1]!;
    expect(root).toMatchObject({ label: '·', nullable: false, first: [1, 2, 3], last: [6] });
    expect(r.states.map((s) => s.positions)).toEqual([[1, 2, 3], [1, 2, 3, 4], [1, 2, 3, 5], [1, 2, 3, 6]]);
    expect(r.states.map((s) => s.moves.join(''))).toEqual(['BA', 'BC', 'BD', 'BA']);
    expect(r.states.filter((s) => s.accepting).map((s) => s.name)).toEqual(['D']);
    expect(r.answer).toBe('(a|b)*abb becomes a DFA with 4 states, without an NFA in between. No smaller DFA exists.');
  });

  it('says when a smaller DFA exists, and goes to a dead state', () => {
    const r = run('aa|ba');
    expect(r.states).toHaveLength(5);
    expect(r.minimal).toBe(4);
    expect(r.answer).toContain('It is not the smallest: 4 states are enough.');
    expect(r.lines.some((l) => l.includes('dead state'))).toBe(true);
    expect(r.states.some((s) => s.positions.length === 0)).toBe(true);
  });

  it('nullable follows the rules, and ε has no position', () => {
    const r = run('(a|ε)b*');
    expect(r.symbols).toEqual(['a', 'b', '#']);
    expect(r.nodes.filter((n) => n.nullable).map((n) => n.label)).toEqual(['ε', '|', '*', '·']);
    expect(r.states[0]!.accepting).toBe(true);
  });

  it('accepts exactly what the JavaScript regular expression accepts, for random expressions', () => {
    let seed = 5;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    const make = (d: number): string => {
      const k = d === 0 ? 0 : rnd(5);
      if (k <= 1) return 'ab'[rnd(2)]!;
      if (k === 2) return `(${make(d - 1)}|${make(d - 1)})`;
      if (k === 3) return `(${make(d - 1)})*`;
      return `${make(d - 1)}${make(d - 1)}`;
    };
    const words = [''];
    for (let i = 0; words[i]!.length < 7; i++) words.push(`${words[i]}a`, `${words[i]}b`);
    let used = 0;
    for (let t = 0; t < 400; t++) {
      const text = make(4);
      const p = parseFollowpos(text);
      if (!p.values) continue;
      used++;
      const r = solveFollowpos(p.values);
      const js = new RegExp(`^(?:${text})$`);
      expect(r.minimal).toBeLessThanOrEqual(r.states.length);
      for (const w of words) if (followposAccepts(r, w) !== js.test(w)) throw new Error(`${text} on "${w}"`);
    }
    expect(used).toBeGreaterThan(200);
  });

  it('explains mistakes', () => {
    const e = (t: string) => parseFollowpos(t).error;
    expect(e('')).toBe('Type a regular expression, such as (a+b)*abb.');
    expect(e('ε')).toBe('Use at least one letter or digit, such as a*b.');
    expect(e('aaaaaaaaaaaa')).toBe('Use at most 11 symbols, so that the tree stays readable.');
    expect(e('abcde')).toBe('Use at most 4 different symbols.');
    expect(e('(a|b)*a(a|b)(a|b)(a|b)(a|b)')).toBe('This DFA has more than 16 states, which is too many to show. Try a shorter expression.');
    expect(e('(ab')).toBe('A bracket "(" is never closed.');
  });
});
