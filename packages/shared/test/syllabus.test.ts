import { describe, expect, it } from 'vitest';
import { buildUnits, nextStatus, parseSyllabus, splitTopics, syllabusExamTopics, syllabusOutline, syllabusProgress, SYLLABUS_LIMITS, upNext } from '../src/syllabus';

const ANNA = `
CS8493 OPERATING SYSTEMS  L T P C 3 0 0 3
COURSE OBJECTIVES:
To understand the basic concepts and functions of operating systems.
UNIT I  OPERATING SYSTEM OVERVIEW  7
Computer System Overview – Basic Elements, Instruction Execution, Interrupts, Memory Hierarchy. Operating system overview – objectives and functions, Evolution of Operating System.
UNIT II PROCESS MANAGEMENT 11
Processes – Process Concept, Process Scheduling, Operations on Processes; Threads – Overview, Multicore Programming; Deadlock – System model, Deadlock characterization (necessary conditions, resource-allocation graph).
TEXT BOOK:
1. Abraham Silberschatz, Peter Baer Galvin and Greg Gagne, "Operating System Concepts", 9th Edition, John Wiley and Sons Inc., 2012.
REFERENCES:
1. William Stallings, "Operating Systems – Internals and Design Principles", 7th Edition.
`;

describe('splitTopics', () => {
  it('splits on commas, semicolons, spaced dashes and colons', () => {
    expect(splitTopics('Stacks, queues; linked lists – trees - graphs: BFS, DFS')).toEqual(['Stacks', 'Queues', 'Linked lists', 'Trees', 'Graphs', 'BFS', 'DFS']);
  });
  it('keeps bracketed lists and hyphenated words together', () => {
    expect(splitTopics('Sorting (bubble, merge, quick), divide-and-conquer, B-trees')).toEqual(['Sorting (bubble, merge, quick)', 'Divide-and-conquer', 'B-trees']);
  });
  it('ends a topic at a full stop that ends a sentence, not inside numbers or abbreviations', () => {
    expect(splitTopics('Binary trees. Graphs e.g. road maps. IEEE 802.11 frames')).toEqual(['Binary trees', 'Graphs e.g. road maps', 'IEEE 802.11 frames']);
  });
  it('drops bullets, numbering, hours, outcome tags and filler', () => {
    expect(splitTopics('1.2 Paging (CO2), segmentation [CO1, CO3], etc. 8 Hrs')).toEqual(['Paging', 'Segmentation']);
    expect(splitTopics('• Normal forms')).toEqual(['Normal forms']);
    expect(splitTopics('and, 12, ?')).toEqual([]);
  });
  it('starts each topic with a capital, except names that begin in lower case on purpose', () => {
    const kept = ['iOS apps', 'x86 assembly', 'k-means clustering', 'pH scale', 'malloc() and free()', 'e-commerce'];
    expect(splitTopics(kept.join(', '))).toEqual(kept);
    expect(splitTopics('system calls, divide-and-conquer, a')).toEqual(['System calls', 'Divide-and-conquer']);
  });
  it('turns all-capitals text into readable case and leaves abbreviations alone', () => {
    expect(splitTopics('PROCESS MANAGEMENT, DBMS, TCP/IP MODEL')).toEqual(['Process management', 'DBMS', 'TCP/IP model']);
  });
});

describe('parseSyllabus', () => {
  it('reads units, titles and topics from a typical university syllabus and leaves out books and objectives', () => {
    const p = parseSyllabus(ANNA);
    expect(p.units.map((u) => u.title)).toEqual(['Unit I: Operating system overview', 'Unit II: Process management']);
    expect(p.units[0]!.topics).toEqual(['Computer System Overview', 'Basic Elements', 'Instruction Execution', 'Interrupts', 'Memory Hierarchy', 'Operating system overview', 'Objectives and functions', 'Evolution of Operating System']);
    expect(p.units[1]!.topics).toContain('Deadlock characterization (necessary conditions, resource-allocation graph)');
    const all = p.units.flatMap((u) => u.topics).join(' | ');
    expect(all).not.toMatch(/Silberschatz|Stallings|To understand|L T P C/);
    expect(p.topicCount).toBe(p.units[0]!.topics.length + p.units[1]!.topics.length);
    expect(p.notes).toContain('Book lists, outcomes and similar sections were left out.');
  });

  it('understands "Module 1: Title (8 hours)" with topics on the next lines', () => {
    const p = parseSyllabus('Module 1: Introduction (8 hours)\nAsymptotic notations, recurrence relations: substitution method, master theorem.\n\nModule 2 - Greedy algorithms [6 Hrs]\n- Activity selection\n- Huffman codes');
    expect(p.units).toEqual([
      { title: 'Module 1: Introduction', topics: ['Asymptotic notations', 'Recurrence relations', 'Substitution method', 'Master theorem'] },
      { title: 'Module 2: Greedy algorithms', topics: ['Activity selection', 'Huffman codes'] },
    ]);
  });

  it('takes topics from the heading line when it has no title', () => {
    const p = parseSyllabus('Unit 3: Stacks, queues, linked lists\nChapter IV Trees, heaps, graphs');
    expect(p.units).toEqual([
      { title: 'Unit 3', topics: ['Stacks', 'Queues', 'Linked lists'] },
      { title: 'Chapter IV', topics: ['Trees', 'Heaps', 'Graphs'] },
    ]);
  });

  it('puts a plain list with no headings into one unit, one topic per line or comma', () => {
    const p = parseSyllabus('Arrays\nLinked lists\nStacks, queues\n\nlinked lists');
    expect(p.units).toEqual([{ title: 'Topics', topics: ['Arrays', 'Linked lists', 'Stacks', 'Queues'] }]);
  });

  it('does not mistake ordinary words for headings', () => {
    const p = parseSyllabus('Unit testing and integration testing\nPartial derivatives\nWeekly planning\nModules in Python');
    expect(p.units).toHaveLength(1);
    expect(p.units[0]!.topics).toEqual(['Unit testing and integration testing', 'Partial derivatives', 'Weekly planning', 'Modules in Python']);
  });

  it('says so when nothing was found, and never throws on odd input', () => {
    for (const s of ['', '   \n\n', '1234\n----', 'Text books:\nSome book']) {
      const p = parseSyllabus(s);
      expect(p.units).toEqual([]);
      expect(p.notes.at(-1)).toMatch(/No topics were found/);
    }
  });

  it('keeps within its limits and tells the student', () => {
    const many = Array.from({ length: 50 }, (_, u) => `Unit ${u + 1}: Part ${u + 1}\n` + Array.from({ length: 70 }, (_, t) => `Topic ${u + 1}x${t + 1}`).join(', ')).join('\n');
    const p = parseSyllabus(many);
    expect(p.units.length).toBeLessThanOrEqual(SYLLABUS_LIMITS.maxUnits);
    expect(Math.max(...p.units.map((u) => u.topics.length))).toBeLessThanOrEqual(SYLLABUS_LIMITS.maxTopicsPerUnit);
    expect(p.topicCount).toBeLessThanOrEqual(SYLLABUS_LIMITS.maxTopics);
    expect(p.notes.join(' ')).toMatch(/Some topics were left out/);
    const long = parseSyllabus('Unit 1\n' + 'Alpha beta, '.repeat(4000));
    expect(long.notes.join(' ')).toMatch(/Only the first/);
  });
});

describe('progress and next steps', () => {
  let n = 0;
  const id = () => `id${++n}`;
  const units = buildUnits(parseSyllabus('Unit 1: Basics\nA1, B1, C1\nUnit 2: More\nD2, E2').units, id);

  it('gives every unit and topic its own id and starts at "to do"', () => {
    const ids = units.flatMap((u) => [u.id, ...u.topics.map((t) => t.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(units.flatMap((u) => u.topics).every((t) => t.status === 'todo')).toBe(true);
    expect(syllabusProgress(units)).toEqual({ total: 5, done: 0, learning: 0, todo: 5, percent: 0 });
    expect(syllabusProgress([])).toEqual({ total: 0, done: 0, learning: 0, todo: 0, percent: 0 });
  });

  it('counts only finished topics towards the percentage', () => {
    units[0]!.topics[0]!.status = 'done';
    units[0]!.topics[1]!.status = 'learning';
    units[1]!.topics[1]!.status = 'learning';
    expect(syllabusProgress(units)).toEqual({ total: 5, done: 1, learning: 2, todo: 2, percent: 20 });
  });

  it('cycles to do → learning → done → to do', () => {
    expect([nextStatus('todo'), nextStatus('learning'), nextStatus('done')]).toEqual(['learning', 'done', 'todo']);
  });

  it('suggests started topics first, then untouched ones in syllabus order', () => {
    expect(upNext(units, 3).map((x) => x.topic.name)).toEqual(['B1', 'E2', 'C1']);
    expect(upNext(units, 0)).toEqual([]);
  });

  it('sends unfinished topics to Exam Rescue, or whole units when there are too many', () => {
    const exam = syllabusExamTopics(units);
    expect(exam.map((t) => t.name)).toEqual(['B1', 'C1', 'D2', 'E2']);
    expect(exam.map((t) => t.confidence)).toEqual([3, 2, 2, 3]);
    const big = buildUnits(parseSyllabus('Unit 1: One\n' + Array.from({ length: 15 }, (_, i) => `t${i}a`).join(', ') + '\nUnit 2: Two\n' + Array.from({ length: 15 }, (_, i) => `t${i}b`).join(', ')).units, id);
    expect(syllabusExamTopics(big).map((t) => t.name)).toEqual(['Unit 1: One', 'Unit 2: Two']);
  });

  it('writes an outline with the ticks', () => {
    const text = syllabusOutline('OS', units);
    expect(text).toContain('# OS');
    expect(text).toContain('1 of 5 topics done (20%)');
    expect(text).toContain('- [x] A1');
    expect(text).toContain('- [~] B1');
    expect(text).toContain('- [ ] C1');
  });
});
