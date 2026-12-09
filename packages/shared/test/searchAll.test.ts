import { describe, expect, it } from 'vitest';
import { searchAll, searchTerms, snippetAround, type SearchItem } from '../src/searchAll';

const item = (kind: SearchItem['kind'], key: string, title: string, text: string, updatedAt = '2026-12-01T00:00:00Z'): SearchItem => ({ kind, key, title, text, route: `/${key}`, updatedAt });

const items: SearchItem[] = [
  item('note', 'n1', 'Deadlock', 'A deadlock happens when processes wait for each other forever. Coffman conditions: mutual exclusion, hold and wait, no preemption, circular wait.'),
  item('card', 'c1', 'What are the four Coffman conditions?', 'Mutual exclusion, hold and wait, no preemption, circular wait'),
  item('document', 'd1:p3', 'Operating Systems — page 3', 'Banker’s algorithm avoids deadlock by checking for a safe state before granting a request.'),
  item('task', 't1', 'Revise paging', ''),
  item('chat', 'm1', 'Chat: C++ templates', 'In C++ a template lets one function work for many types.'),
];

describe('searchTerms', () => {
  it('lower-cases, removes punctuation, keeps code characters and drops repeats', () => {
    expect(searchTerms('  Deadlock, DEADLOCK!  ')).toEqual(['deadlock']);
    expect(searchTerms('C++ and C#')).toEqual(['c++', 'and', 'c#']);
    expect(searchTerms('...')).toEqual([]);
  });
});

describe('searchAll', () => {
  it('needs every word, ranks title matches first', () => {
    const hits = searchAll(items, 'deadlock');
    expect(hits.map((h) => h.item.key)).toEqual(['n1', 'd1:p3']);
    expect(searchAll(items, 'deadlock banker').map((h) => h.item.key)).toEqual(['d1:p3']);
    expect(searchAll(items, 'deadlock unicorn')).toEqual([]);
  });

  it('finds words in titles only (empty text) and in card answers', () => {
    expect(searchAll(items, 'paging').map((h) => h.item.key)).toEqual(['t1']);
    expect(searchAll(items, 'circular wait').map((h) => h.item.key).sort()).toEqual(['c1', 'n1']);
  });

  it('matches code words like C++', () => {
    expect(searchAll(items, 'c++').map((h) => h.item.key)).toEqual(['m1']);
  });

  it('ignores accents and case', () => {
    expect(searchAll([item('note', 'x', 'Théorème', 'Fourier série')], 'theoreme serie')).toHaveLength(1);
  });

  it('marks every query word inside the snippet', () => {
    const [hit] = searchAll(items, 'banker safe');
    for (const [s, e] of hit!.marks) expect(['banker', 'safe']).toContain(hit!.snippet.slice(s, e).toLowerCase());
    expect(hit!.marks.length).toBeGreaterThanOrEqual(2);
  });

  it('newer first when scores tie, and respects the limit', () => {
    const many = Array.from({ length: 80 }, (_, i) => item('note', `k${i}`, 'Stack', 'push pop', `2026-12-${String((i % 28) + 1).padStart(2, '0')}T00:00:00Z`));
    const hits = searchAll(many, 'stack', 10);
    expect(hits).toHaveLength(10);
    expect(hits[0]!.item.updatedAt! >= hits[9]!.item.updatedAt!).toBe(true);
  });

  it('returns nothing for an empty query', () => {
    expect(searchAll(items, '   ')).toEqual([]);
  });
});

describe('snippetAround', () => {
  const long = 'alpha '.repeat(50) + 'TARGET word here ' + 'omega '.repeat(50);
  it('keeps the match inside a short, trimmed window with ellipses', () => {
    const at = long.indexOf('TARGET');
    const s = snippetAround(long, at, 80);
    expect(s.text).toContain('TARGET');
    expect(s.text.startsWith('…')).toBe(true);
    expect(s.text.endsWith('…')).toBe(true);
    expect(s.text.length).toBeLessThanOrEqual(84);
  });
  it('returns short text whole', () => {
    expect(snippetAround('  short   text ', 0).text).toBe('short text');
  });
});
