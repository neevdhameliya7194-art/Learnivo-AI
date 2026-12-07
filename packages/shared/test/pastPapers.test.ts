import { describe, expect, it } from 'vitest';
import { AiPaperSchema, analysePapers, analysisCaution, contentTokens, groundedQuestions, tidyTopic, topicKey } from '../src/pastPapers';

const PAPER = `B.Tech Semester IV Examination, May 2024. Operating Systems. Max marks: 70.
Q1 (a) Explain the process state diagram with a neat sketch. [7]
(b) Compare FCFS and round robin CPU scheduling with an example. [7]
Q2 (a) What is a deadlock? State the four necessary conditions. [7]
(b) Explain Banker's algorithm for deadlock avoidance. [7]
Q3 Describe paging and segmentation. How is a logical address translated? [14]`;

describe('groundedQuestions', () => {
  it('keeps questions that are in the paper and drops invented and repeated ones', () => {
    const kept = groundedQuestions(
      [
        { text: 'Explain the process state diagram with a neat sketch.', topic: 'process management', marks: 7 },
        { text: 'Compare FCFS and round robin CPU scheduling with an example', topic: 'the CPU scheduling.', marks: 7 },
        { text: 'Explain the process state diagram with a neat sketch', topic: 'Processes' },
        { text: 'Explain virtual machines and hypervisors in cloud computing.', topic: 'Virtualisation', marks: 5 },
        { text: 'Explain.', topic: 'Misc' },
      ],
      PAPER,
    );
    expect(kept).toEqual([
      { text: 'Explain the process state diagram with a neat sketch.', topic: 'Process management', marks: 7 },
      { text: 'Compare FCFS and round robin CPU scheduling with an example', topic: 'CPU scheduling', marks: 7 },
    ]);
  });
  it('tokenises without common words', () => {
    expect(contentTokens('What is a deadlock? State the four necessary conditions.')).toEqual(['deadlock', 'four', 'necessary', 'conditions']);
    expect(contentTokens('Explain C++ and C# in 2024')).toEqual(['c++', '2024']);
  });
});

describe('topic names', () => {
  it('treats spelling variants as the same topic', () => {
    expect(topicKey('Deadlocks')).toBe(topicKey('deadlock'));
    expect(topicKey('Paging & Segmentation')).toBe(topicKey('paging and segmentation'));
    expect(topicKey('Memory-Management')).toBe(topicKey('memory management'));
    expect(topicKey('Process')).not.toBe(topicKey('Processor scheduling'));
    expect(tidyTopic('  the file_systems: ')).toBe('File systems');
    expect(tidyTopic(' - ')).toBe('Other');
  });
});

describe('analysePapers', () => {
  const q = (text: string, topic: string, marks: number | null = 7) => ({ text, topic, marks });
  const papers = [
    { id: 'p24', title: 'May 2024', questions: [q('What is a deadlock? State the four necessary conditions.', 'Deadlocks'), q("Explain Banker's algorithm for deadlock avoidance.", 'Deadlocks'), q('Compare FCFS and round robin scheduling.', 'CPU scheduling'), q('Describe paging and segmentation.', 'Memory management', 14)] },
    { id: 'p23', title: 'May 2023', questions: [q('State the four necessary conditions for a deadlock. What is a deadlock?', 'Deadlock'), q('Explain SJF scheduling with a Gantt chart.', 'CPU Scheduling'), q('Explain file allocation methods.', 'File systems')] },
    { id: 'p22', title: 'Dec 2022', questions: [q('Explain deadlock prevention.', 'deadlock'), q('Explain demand paging and page faults.', 'Memory management')] },
    { id: 'empty', title: 'Unreadable', questions: [] },
  ];
  const a = analysePapers(papers);
  it('counts topics across papers and ranks the most frequent first', () => {
    expect(a.paperCount).toBe(3);
    expect(a.questionCount).toBe(9);
    expect(a.marksKnown).toBe(true);
    expect(a.topics.map((t) => [t.name, t.count, t.papers, t.priority])).toEqual([
      ['Deadlocks', 4, 3, 3],
      ['Memory management', 2, 2, 3], // same counts as CPU scheduling, more marks
      ['CPU scheduling', 2, 2, 3],
      ['File systems', 1, 1, 1],
    ]);
    expect(a.topics[0]!.marks).toBe(28);
    expect(a.topics[0]!.share).toBeCloseTo(4 / 9);
    expect(a.topics.reduce((n, t) => n + t.count, 0)).toBe(a.questionCount);
  });
  it('finds a question that came up in two papers, even when reworded', () => {
    expect(a.repeated).toEqual([{ text: 'What is a deadlock? State the four necessary conditions.', topic: 'Deadlocks', paperIds: ['p24', 'p23'] }]);
  });
  it('one paper never gives top priority, marks are flagged when mostly missing, and empty input is safe', () => {
    const one = analysePapers([{ id: 'x', title: 'One', questions: [q('Explain deadlock prevention.', 'Deadlock', null), q('Explain deadlock avoidance.', 'Deadlock', null), q('Explain deadlock detection.', 'Deadlock', null)] }]);
    expect(one.topics[0]).toMatchObject({ priority: 2, papers: 1, marks: 0 });
    expect(one.marksKnown).toBe(false);
    expect(one.repeated).toEqual([]);
    expect(analysePapers([])).toEqual({ paperCount: 0, questionCount: 0, marksKnown: false, topics: [], repeated: [] });
    expect(analysePapers(papers)).toEqual(a);
  });
  it('says how far to trust it', () => {
    expect(analysisCaution(1)).toMatch(/one paper/);
    expect(analysisCaution(3)).toMatch(/too few to rely on/);
    expect(analysisCaution(5)).toMatch(/not what will be asked next/);
  });
});

describe('AI output shape', () => {
  it('accepts printed or missing marks and refuses an empty list', () => {
    expect(AiPaperSchema.safeParse({ session: 'May 2024', questions: [{ text: 'Explain paging in detail.', topic: 'Memory', marks: null }] }).success).toBe(true);
    expect(AiPaperSchema.safeParse({ questions: [{ text: 'Explain paging in detail.', topic: 'Memory' }] }).success).toBe(true);
    expect(AiPaperSchema.safeParse({ questions: [] }).success).toBe(false);
    expect(AiPaperSchema.safeParse({ questions: [{ text: 'Explain paging in detail.', topic: 'Memory', marks: 0 }] }).success).toBe(false);
  });
});
