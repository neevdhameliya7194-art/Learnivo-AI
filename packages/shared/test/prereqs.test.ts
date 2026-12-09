import { describe, expect, it } from 'vitest';
import { buildPrereqLinks, canonicalTopic, computeMastery, createsCycle, recommendNext, SUGGESTED_PREREQS, suggestedLinks, type EvidenceEvent } from '../src';

const NOW = new Date('2026-12-07T00:00:00Z');
let n = 0;
const ev = (topicKey: string, correct: boolean): EvidenceEvent => ({ id: `e${n++}`, topicKey, correct, source: 'quiz', at: NOW.toISOString() });
const answers = (topicKey: string, right: number, wrong: number) => [...Array.from({ length: right }, () => ev(topicKey, true)), ...Array.from({ length: wrong }, () => ev(topicKey, false))];
const results = (events: EvidenceEvent[], keys: string[]) => keys.map((k) => computeMastery(k, events, NOW));

describe('topic names', () => {
  it('folds case, punctuation, plurals and common short forms', () => {
    expect(canonicalTopic('  Ohm’s   Law ')).toBe('ohms law');
    expect(canonicalTopic('DP')).toBe('dynamic programming');
    expect(canonicalTopic('Linked List')).toBe('linked lists');
    expect(canonicalTopic('K-Maps')).toBe('k-maps');
    expect(canonicalTopic('k maps')).toBe('karnaugh maps');
    expect(canonicalTopic('C++')).toBe('c++');
  });

  it('the curated list has no loops and no topic that needs itself', () => {
    const edges = SUGGESTED_PREREQS.map(([topicKey, requires]) => ({ topicKey, requires }));
    for (const [i, e] of edges.entries()) expect(createsCycle(edges.slice(0, i), e)).toBe(false);
  });
});

describe('suggested links', () => {
  it('apply only between the student’s own topics in the same subject', () => {
    const keys = ['dsa/dynamic programming', 'dsa/recursion', 'dsa/heap', 'os/binary trees', 'dsa/binary search tree'];
    const links = suggestedLinks(keys);
    expect(links).toContainEqual({ topicKey: 'dsa/dynamic programming', requires: 'dsa/recursion' });
    // "heap" needs "binary trees", but that topic is in a different subject here: no link.
    expect(links.some((l) => l.topicKey === 'dsa/heap')).toBe(false);
    // A suggestion never invents a topic the student does not have.
    expect(links.every((l) => keys.includes(l.topicKey) && keys.includes(l.requires))).toBe(true);
  });

  it('cover more subjects and short forms (added 2026-12-09)', () => {
    expect(suggestedLinks(['dsa/BFS', 'dsa/graphs'])).toEqual([{ topicKey: 'dsa/BFS', requires: 'dsa/graphs' }]);
    expect(suggestedLinks(['ml/CNNs', 'ml/neural networks'])).toEqual([{ topicKey: 'ml/CNNs', requires: 'ml/neural networks' }]);
    expect(suggestedLinks(['dbms/ER diagrams', 'dbms/relational model'])).toEqual([{ topicKey: 'dbms/ER diagrams', requires: 'dbms/relational model' }]);
    expect(suggestedLinks(['cn/congestion control', 'cn/TCP/IP'])).toEqual([{ topicKey: 'cn/congestion control', requires: 'cn/TCP/IP' }]);
    expect(suggestedLinks(['os/page replacement', 'os/virtual memory'])).toEqual([{ topicKey: 'os/page replacement', requires: 'os/virtual memory' }]);
    expect(suggestedLinks(['circuits/Thevenin theorem', 'circuits/KVL'])).toEqual([{ topicKey: 'circuits/Thevenin theorem', requires: 'circuits/KVL' }]);
    // Backpropagation now also points back to partial derivatives (same subject only).
    const bp = suggestedLinks(['ml/backpropagation', 'ml/neural networks', 'ml/partial derivatives']);
    expect(bp).toContainEqual({ topicKey: 'ml/backpropagation', requires: 'ml/partial derivatives' });
    expect(bp).toContainEqual({ topicKey: 'ml/backpropagation', requires: 'ml/neural networks' });
  });

  it('match plurals and short forms ("DP", "Heap")', () => {
    expect(suggestedLinks(['dsa/dp', 'dsa/recursion'])).toEqual([{ topicKey: 'dsa/dp', requires: 'dsa/recursion' }]);
    expect(suggestedLinks(['dsa/heap', 'dsa/binary tree'])).toEqual([{ topicKey: 'dsa/heap', requires: 'dsa/binary tree' }]);
    expect(suggestedLinks(['deadlocks', 'process synchronisation'])).toEqual([{ topicKey: 'deadlocks', requires: 'process synchronisation' }]);
  });
});

describe('building the links in use', () => {
  const keys = ['os/deadlocks', 'os/process synchronization', 'os/processes', 'os/paging'];

  it('combines suggestions with the student’s own links and respects switched-off suggestions', () => {
    const mine = [{ topicKey: 'os/paging', requires: 'os/processes' }];
    const all = buildPrereqLinks(keys, mine, []);
    expect(all).toContainEqual({ topicKey: 'os/deadlocks', requires: 'os/process synchronization', origin: 'suggested' });
    expect(all).toContainEqual({ topicKey: 'os/paging', requires: 'os/processes', origin: 'mine' });
    const off = buildPrereqLinks(keys, mine, [{ topicKey: 'os/deadlocks', requires: 'os/process synchronization' }]);
    expect(off.some((l) => l.topicKey === 'os/deadlocks')).toBe(false);
  });

  it('refuses loops, including ones that arrive through sync', () => {
    const edges = [
      { topicKey: 'a', requires: 'b' },
      { topicKey: 'b', requires: 'c' },
    ];
    expect(createsCycle(edges, { topicKey: 'c', requires: 'a' })).toBe(true);
    expect(createsCycle(edges, { topicKey: 'a', requires: 'a' })).toBe(true);
    expect(createsCycle(edges, { topicKey: 'a', requires: 'c' })).toBe(false);
    const built = buildPrereqLinks([], [...edges, { topicKey: 'c', requires: 'a' }, { topicKey: 'a', requires: 'b' }], []);
    expect(built.map((e) => `${e.topicKey}>${e.requires}`)).toEqual(['a>b', 'b>c']);
  });
});

describe('recommendations follow weak foundations', () => {
  it('goes down a chain to the deepest weak foundation and says what it is for', () => {
    const events = [...answers('os/deadlocks', 1, 4), ...answers('os/process synchronization', 1, 4), ...answers('os/processes', 1, 3)];
    const r = results(events, ['os/deadlocks', 'os/process synchronization', 'os/processes']);
    const links = buildPrereqLinks(['os/deadlocks', 'os/process synchronization', 'os/processes'], [], []);
    const rec = recommendNext(r, links);
    expect(rec[0]).toMatchObject({ topicKey: 'os/processes', forTopic: 'os/deadlocks' });
  });

  it('stops at a foundation that is already strong', () => {
    const events = [...answers('os/deadlocks', 1, 4), ...answers('os/process synchronization', 1, 4), ...answers('os/processes', 8, 0)];
    const r = results(events, ['os/deadlocks', 'os/process synchronization', 'os/processes']);
    const rec = recommendNext(r, buildPrereqLinks(['os/deadlocks', 'os/process synchronization', 'os/processes'], [], []));
    expect(rec[0]).toMatchObject({ topicKey: 'os/process synchronization', forTopic: 'os/deadlocks' });
  });

  it('prefers an unmeasured foundation, and ignores loops in stored links', () => {
    const events = [...answers('t', 1, 4), ...answers('weak', 2, 3)];
    const r = results(events, ['t', 'weak']);
    const rec = recommendNext(r, [
      { topicKey: 't', requires: 'weak' },
      { topicKey: 't', requires: 'new' },
      { topicKey: 'new', requires: 't' },
    ]);
    expect(rec[0]).toMatchObject({ topicKey: 'new', forTopic: 't' });
  });

  it('without links, recommends the weakest topic itself', () => {
    const r = results(answers('t', 1, 4), ['t']);
    expect(recommendNext(r)[0]).toEqual({ topicKey: 't', reason: expect.stringMatching(/^Mastery \d+%/) });
  });
});
