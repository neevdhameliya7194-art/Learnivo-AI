import { describe, expect, it } from 'vitest';
import { compNumericChapters } from '../src/compGen';
import { compBankChapters, compChapterForTopic, compChapterStock, compMockQuestions, compSet, compTopicLabel, COMP_MOCK_PRESETS, oftenAsked } from '../src/compPractice';
import { isValidQuestion } from '../src/quiz';
import { COMP_CHAPTERS, compChapters } from '../src/competitive';

describe('JEE / NEET practice bank', () => {
  it('every chapter of both exams has questions to offer', () => {
    for (const c of COMP_CHAPTERS) {
      const s = compChapterStock(c.id);
      expect(s.written > 0 || s.generated, c.id).toBe(true);
    }
    expect(compBankChapters().length).toBe(COMP_CHAPTERS.length);
  });

  it('builds a set of the requested size with no repeated prompt, from the chosen chapters only', () => {
    const set = compSet({ chapters: ['bio-genetics', 'chem-bonding'], count: 12, seed: 42 });
    expect(set).toHaveLength(12);
    expect(new Set(set.map((q) => q.prompt)).size).toBe(12);
    expect(new Set(set.map((q) => q.chapter))).toEqual(new Set(['bio-genetics', 'chem-bonding']));
    expect(compSet({ chapters: ['bio-genetics', 'chem-bonding'], count: 12, seed: 42 })).toEqual(set);
  });

  it('fills generated numericals once written questions run out', () => {
    const set = compSet({ chapters: ['phy-current'], count: 25, seed: 7 });
    expect(set).toHaveLength(25);
    expect(set.some((q) => q.source === 'generated')).toBe(true);
    expect(set.some((q) => q.source === 'pattern')).toBe(true);
  });

  it('stops short rather than repeating when a written-only chapter runs out', () => {
    const set = compSet({ chapters: ['bio-evolution'], count: 30, seed: 3 });
    expect(set.length).toBe(compChapterStock('bio-evolution').written);
  });

  it('marks often-asked chapters for each exam', () => {
    expect(oftenAsked('neet', 'biology')).toContain('bio-genetics');
    expect(oftenAsked('jee', 'maths').every((id) => id.startsWith('math-'))).toBe(true);
    expect(oftenAsked('jee').some((id) => id.startsWith('bio-'))).toBe(false);
  });

  it('mock papers follow the exam pattern and subject order', () => {
    const quick = compMockQuestions('jee', 'quick', 1);
    expect(quick).toHaveLength(30);
    expect(quick.slice(0, 10).every((q) => q.topicLabel.startsWith('Physics'))).toBe(true);
    expect(quick.slice(20).every((q) => q.topicLabel.startsWith('Mathematics'))).toBe(true);
    const full = compMockQuestions('neet', 'full', 9);
    const bio = full.filter((q) => q.topicLabel.startsWith('Biology')).length;
    expect(full.length).toBe(COMP_MOCK_PRESETS[2].perSubject.physics + COMP_MOCK_PRESETS[2].perSubject.chemistry + bio);
    expect(bio).toBeGreaterThanOrEqual(80);
    expect(new Set(full.map((q) => q.prompt)).size).toBe(full.length);
    expect(new Set(full.map((q) => q.id)).size).toBe(full.length);
  });

  it('JEE chapters never include biology and NEET chapters never include maths', () => {
    expect(compChapters('jee').some((c) => c.subject === 'biology')).toBe(false);
    expect(compChapters('neet').some((c) => c.subject === 'maths')).toBe(false);
  });

  it('numerical-value sets: only, mixed, and multiple-choice by default', () => {
    const chapters = ['math-sequences', 'math-pnc', 'phy-kinematics'];
    const only = compSet({ chapters, count: 10, seed: 5, numeric: 'only' });
    expect(only).toHaveLength(10);
    expect(only.every((q) => q.kind === 'numeric' && isValidQuestion(q))).toBe(true);
    expect(new Set(only.map((q) => q.prompt)).size).toBe(10);
    expect(compSet({ chapters, count: 10, seed: 5, numeric: 'only' })).toEqual(only);

    const mixed = compSet({ chapters, count: 10, seed: 5, numeric: true });
    expect(mixed).toHaveLength(10);
    expect(mixed.filter((q) => q.kind === 'numeric')).toHaveLength(2);
    expect(new Set(mixed.map((q) => q.prompt)).size).toBe(10);
    expect(new Set(mixed.map((q) => q.id)).size).toBe(10);
    // Spread through the set, not bunched at the end.
    expect(mixed.slice(0, 6).some((q) => q.kind === 'numeric')).toBe(true);

    expect(compSet({ chapters, count: 10, seed: 5 }).some((q) => q.kind === 'numeric')).toBe(false);
    expect(compSet({ chapters, count: 10, seed: 5, numeric: false })).toEqual(compSet({ chapters, count: 10, seed: 5 }));
  });

  it('numerical-only practice of chapters without a numeric template gives nothing, mixed falls back to MCQs', () => {
    expect(compNumericChapters()).not.toContain('bio-evolution');
    expect(compSet({ chapters: ['bio-evolution'], count: 5, seed: 1, numeric: 'only' })).toEqual([]);
    const mixed = compSet({ chapters: ['bio-evolution'], count: 5, seed: 1, numeric: true });
    expect(mixed).toHaveLength(5);
    expect(mixed.some((q) => q.kind === 'numeric')).toBe(false);
  });

  it('JEE mocks end each subject with its numerical section; NEET stays multiple-choice', () => {
    for (const p of COMP_MOCK_PRESETS) {
      const paper = compMockQuestions('jee', p.id, 11);
      expect(paper).toHaveLength(3 * p.perSubject.physics);
      for (const subject of ['Physics', 'Chemistry', 'Mathematics']) {
        const part = paper.filter((q) => q.topicLabel.startsWith(subject));
        expect(part).toHaveLength(p.perSubject.physics);
        const num = part.filter((q) => q.kind === 'numeric');
        expect(num).toHaveLength(p.jeeNumeric);
        // Section A (MCQ) first, then Section B (numerical).
        expect(part.slice(-p.jeeNumeric).every((q) => q.kind === 'numeric')).toBe(true);
        expect(num.every((q) => isValidQuestion(q) && q.options.length === 0)).toBe(true);
      }
      expect(new Set(paper.map((q) => q.prompt)).size).toBe(paper.length);
      expect(new Set(paper.map((q) => q.id)).size).toBe(paper.length);
    }
    expect(COMP_MOCK_PRESETS.map((p) => [p.perSubject.maths - p.jeeNumeric, p.jeeNumeric])).toEqual([
      [8, 2],
      [12, 3],
      [20, 5],
    ]);
    expect(compMockQuestions('neet', 'half', 4).some((q) => q.kind === 'numeric')).toBe(false);
  });

  it('maps a mock topic label back to its chapter', () => {
    const paper = compMockQuestions('jee', 'quick', 2);
    for (const q of paper) {
      const id = compChapterForTopic(q.topicLabel);
      expect(id, q.topicLabel).not.toBeNull();
      expect(compTopicLabel(id!)).toBe(q.topicLabel);
    }
    expect(compChapterForTopic('Operating Systems · Deadlocks')).toBeNull();
  });
});
