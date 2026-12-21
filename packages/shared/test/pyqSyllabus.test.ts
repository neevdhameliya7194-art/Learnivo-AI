import { describe, expect, it } from 'vitest';
import { PYQ_CHAPTERS, PYQ_EXAMS, PYQ_UNITS, pyqChapter, pyqChaptersFor, pyqSyllabusStatus } from '../src/pyqSyllabus';

describe('pyq syllabus', () => {
  it('has unique ids, a known unit and topics for every chapter', () => {
    const ids = new Set<string>();
    for (const c of PYQ_CHAPTERS) {
      expect(ids.has(c.id), c.id).toBe(false);
      ids.add(c.id);
      expect(PYQ_UNITS[c.subject], c.id).toContain(c.unit);
      expect(c.topics.length, c.id).toBeGreaterThan(0);
      expect(c.topics.every((t) => t.trim().length > 0), c.id).toBe(true);
    }
  });

  it('gives each exam a fine chapter list for each of its subjects', () => {
    for (const e of PYQ_EXAMS)
      for (const s of e.subjects) expect(pyqChaptersFor(e.id, s).length, `${e.id} ${s}`).toBeGreaterThanOrEqual(19);
    expect(pyqChaptersFor('jee-main', 'zoology')).toHaveLength(0);
    expect(pyqChaptersFor('neet', 'maths')).toHaveLength(0);
  });

  it('marks dropped chapters as removed but keeps them for old papers', () => {
    const comm = pyqChapter('p-comm')!;
    expect(pyqChaptersFor('jee-main', 'physics')).toContain(comm);
    expect(pyqSyllabusStatus(comm, 'jee-main')).toBe('removed');
    expect(pyqSyllabusStatus(pyqChapter('p-estat')!, 'neet')).toBe('current');
    expect(pyqChaptersFor('jee-adv', 'maths').some((c) => c.id === 'm-reasoning')).toBe(false);
  });
});
