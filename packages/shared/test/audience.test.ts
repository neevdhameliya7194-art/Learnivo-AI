import { describe, expect, it } from 'vitest';
import { aiContext, defaultSubjects, goalsFor, gradesFor, pickShortcuts, stageOf } from '../src/audience';

describe('stageOf', () => {
  it('treats older profiles without a stage as college students', () => {
    expect(stageOf({})).toBe('college');
    expect(stageOf({ stage: 'nonsense' })).toBe('college');
    expect(stageOf({ stage: 'neet' })).toBe('neet');
  });
});

describe('classes and subjects', () => {
  it('offers Class 8–12 to school students and 11, 12 or dropper to entrance aspirants', () => {
    expect(gradesFor('school')).toEqual(['8', '9', '10', '11', '12']);
    expect(gradesFor('jee')).toEqual(['11', '12', 'Dropper']);
    expect(gradesFor('college')).toEqual([]);
  });
  it('picks the right starting subjects', () => {
    expect(defaultSubjects('school', '9')).toEqual(['Mathematics', 'Science', 'English', 'Social Science']);
    expect(defaultSubjects('school', '12')).toContain('Physics');
    expect(defaultSubjects('jee', '12')).toEqual(['Physics', 'Chemistry', 'Mathematics']);
    expect(defaultSubjects('neet', 'Dropper')).toEqual(['Physics', 'Chemistry', 'Biology']);
    expect(defaultSubjects('college', '')).toContain('Operating Systems');
  });
  it('gives each stage four goals with unique ids', () => {
    for (const s of ['school', 'jee', 'neet', 'college'] as const) {
      const g = goalsFor(s);
      expect(g).toHaveLength(4);
      expect(new Set(g.map((x) => x.id)).size).toBe(4);
    }
  });
});

describe('aiContext', () => {
  it('tells the AI the class level for school and entrance students', () => {
    expect(aiContext({ stage: 'school', grade: '8', branch: 'Computer Science', year: '' }).branch).toMatch(/^School student, Class 8/);
    expect(aiContext({ stage: 'jee', grade: 'Dropper', branch: '', year: '' }).branch).toMatch(/JEE Main aspirant, dropper/);
  });
  it('keeps college branch and year, and stays within the API field limits', () => {
    expect(aiContext({ branch: 'Mechanical', year: '2' })).toEqual({ branch: 'Mechanical', year: '2' });
    for (const stage of ['school', 'jee', 'neet'] as const) expect(aiContext({ stage, grade: 'Dropper', branch: '', year: '' }).branch!.length).toBeLessThanOrEqual(80);
  });
});

describe('pickShortcuts', () => {
  it('uses the stage defaults until something is used twice', () => {
    expect(pickShortcuts('jee', {})).toEqual(['practice', 'mock', 'visualize']);
    expect(pickShortcuts('school', { scan: 1 })).toEqual(['visualize', 'scan', 'quiz']);
  });
  it('moves the most-used tools to the front without repeats', () => {
    expect(pickShortcuts('school', { flashcards: 5, focus: 3 })).toEqual(['flashcards', 'focus', 'visualize']);
    expect(pickShortcuts('college', { code: 9, import: 2 })).toEqual(['code', 'import', 'visualize']);
  });
  it('ignores tools that the stage does not offer', () => {
    expect(pickShortcuts('school', { placement: 50 })).not.toContain('placement');
  });
});
