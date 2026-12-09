import { describe, expect, it } from 'vitest';
import { BLANK, blankOut, clozeFromText, plainSentence, reversedCards } from '../src/cloze';
import { formulaSheet, formulaSheetMarkdown } from '../src/formulaSheet';

const note = `# Deadlock

A **deadlock** happens when every process in a set waits for a resource held by another.
The four Coffman conditions are mutual exclusion, hold and wait, no preemption and **circular wait**.
Banker's algorithm avoids deadlock by checking for a safe state before granting a request.
A safe state means the system can finish every process in some order.

| Condition | Meaning |
|---|---|
| Mutual exclusion | one at a time |

\`\`\`c
lock(a); lock(b); // deadlock-prone
\`\`\``;

describe('clozeFromText', () => {
  const cards = clozeFromText(note);

  it('blanks bold terms first, inside the student’s own sentence', () => {
    expect(cards[0]).toEqual({ front: `A ${BLANK} happens when every process in a set waits for a resource held by another.`, back: 'deadlock' });
    expect(cards.some((c) => c.back === 'circular wait' && c.front.endsWith(`no preemption and ${BLANK}.`))).toBe(true);
  });

  it('every card has exactly one blank and the answer is not left in the front', () => {
    expect(cards.length).toBeGreaterThanOrEqual(3);
    for (const c of cards) {
      expect(c.front.split(BLANK)).toHaveLength(2);
      expect(c.front).not.toMatch(/\*\*/);
    }
  });

  it('skips headings, tables and code', () => {
    for (const c of cards) {
      expect(c.front).not.toMatch(/^#|\||lock\(a\)/);
    }
  });

  it('uses each sentence once and each term at most twice', () => {
    const fronts = cards.map((c) => c.front);
    expect(new Set(fronts).size).toBe(fronts.length);
    const counts = new Map<string, number>();
    for (const c of cards) counts.set(c.back.toLowerCase(), (counts.get(c.back.toLowerCase()) ?? 0) + 1);
    for (const n of counts.values()) expect(n).toBeLessThanOrEqual(2);
  });

  it('respects the maximum and handles empty text', () => {
    expect(clozeFromText(note, 1)).toHaveLength(1);
    expect(clozeFromText('')).toEqual([]);
  });
});

describe('blankOut', () => {
  it('matches whole words only, ignoring case', () => {
    expect(blankOut('Paging divides memory into frames of equal size.', 'paging')).toBe(`${BLANK} divides memory into frames of equal size.`);
    expect(blankOut('Pagination is a different idea entirely here.', 'paging')).toBeNull();
  });
  it('refuses when too little context is left', () => {
    expect(blankOut('Deadlock everywhere.', 'deadlock')).toBeNull();
  });
});

describe('plainSentence', () => {
  it('removes markdown emphasis, code ticks, links and list markers', () => {
    expect(plainSentence('- The **stack** uses `push` and [pop](https://x.y) _only_.')).toBe('The stack uses push and pop only.');
  });
});

describe('formulaSheet', () => {
  const sources = [
    { id: 'n1', title: 'Kinematics', text: 'Intro text.\nv = u + a t\ns = u t + 0.5 a t^2\n- v = u + a t\nNot a formula line.' },
    { id: 'n2', title: 'Sorting', text: 'Merge sort runs in O(n log n) time.\nv = u + a t' },
    { id: 'n3', title: 'History', text: 'No formulas here at all.' },
  ];

  it('collects formula lines per note, without repeats across notes, skipping notes with none', () => {
    const s = formulaSheet(sources);
    expect(s.map((x) => x.title)).toEqual(['Kinematics', 'Sorting']);
    expect(s[0]!.formulas).toEqual(['v = u + a t', 's = u t + 0.5 a t^2']);
    expect(s[1]!.formulas).toEqual(['Merge sort runs in O(n log n) time.']);
  });

  it('writes Markdown with one section per note', () => {
    const md = formulaSheetMarkdown('Physics formula sheet', formulaSheet(sources));
    expect(md).toBe('# Physics formula sheet\n\n## Kinematics\n\n- v = u + a t\n- s = u t + 0.5 a t^2\n\n## Sorting\n\n- Merge sort runs in O(n log n) time.\n');
  });
});

describe('reversedCards', () => {
  it('makes back-to-front copies of short-answer cards, once', () => {
    const deck = [
      { front: 'Port of HTTPS', back: '443' },
      { front: 'Protocol on port 22', back: 'SSH' },
      { front: 'SSH', back: 'Protocol on port 22' }, // already the reverse of the card above
    ];
    expect(reversedCards(deck)).toEqual([{ front: '443', back: 'Port of HTTPS' }]);
    expect(reversedCards([...deck, ...reversedCards(deck)])).toEqual([]);
  });

  it('skips fill-in-the-blank cards, long answers and identical sides', () => {
    const deck = [
      { front: `A deadlock needs ${BLANK} conditions.`, back: 'four' },
      { front: 'Explain paging', back: 'x'.repeat(121) },
      { front: 'TCP', back: ' tcp ' },
      { front: 'BCNF', back: 'Boyce–Codd normal form' },
    ];
    expect(reversedCards(deck)).toEqual([{ front: 'Boyce–Codd normal form', back: 'BCNF' }]);
  });

  it('ignores case and spacing when looking for an existing reverse, and handles an empty deck', () => {
    expect(reversedCards([{ front: 'RAM', back: 'Random  access memory' }, { front: 'random access memory', back: 'ram' }])).toEqual([]);
    expect(reversedCards([])).toEqual([]);
  });
});
