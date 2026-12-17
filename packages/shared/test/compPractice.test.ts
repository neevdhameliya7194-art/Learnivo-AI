import { describe, expect, it } from 'vitest';
import { compBankChapters, compChapterStock, compMockQuestions, compSet, COMP_MOCK_PRESETS, oftenAsked } from '../src/compPractice';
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
});
