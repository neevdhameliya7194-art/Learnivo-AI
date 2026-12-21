import { describe, expect, it } from 'vitest';
import { BOARD_CHAPTERS, BOARD_CLASSES, boardChapter, boardChapters, boardClassOf, boardSubjects, isSeniorChapter } from '../src/board';
import { COMP_CHAPTERS } from '../src/competitive';

describe('CBSE board chapter map', () => {
  it('has unique ids and every chapter belongs to a subject offered for its class', () => {
    expect(new Set(BOARD_CHAPTERS.map((c) => c.id)).size).toBe(BOARD_CHAPTERS.length);
    for (const c of BOARD_CHAPTERS) {
      expect(BOARD_CLASSES, c.id).toContain(c.cls);
      expect(boardSubjects(c.cls), c.id).toContain(c.subject);
      expect(c.name.trim().length, c.id).toBeGreaterThan(3);
    }
  });

  it('covers Maths and Science for Class 8–10 with the rationalised NCERT chapter counts', () => {
    expect(boardChapters(9, 'maths')).toHaveLength(12);
    expect(boardChapters(9, 'science')).toHaveLength(12);
    expect(boardChapters(10, 'maths')).toHaveLength(14);
    expect(boardChapters(10, 'science')).toHaveLength(13);
    expect(boardChapters(8, 'maths').length).toBeGreaterThanOrEqual(8);
    expect(boardChapters(8, 'science').length).toBeGreaterThanOrEqual(8);
    // Removed in the 2023 rationalisation.
    const names = BOARD_CHAPTERS.map((c) => c.name.toLowerCase());
    expect(names.some((n) => n.includes('periodic classification'))).toBe(false);
    expect(names.some((n) => n.includes('sources of energy'))).toBe(false);
    expect(names.some((n) => n.includes('constructions'))).toBe(false);
  });

  it('reuses the JEE/NEET chapter ids for Class 11–12 PCMB', () => {
    for (const cls of [11, 12] as const) {
      const ids = boardChapters(cls).map((c) => c.id);
      expect(ids.length).toBeGreaterThan(20);
      expect(ids.every(isSeniorChapter)).toBe(true);
      expect(new Set(boardChapters(cls).map((c) => c.subject))).toEqual(new Set(['physics', 'chemistry', 'maths', 'biology']));
    }
    expect(boardChapters(11).length + boardChapters(12).length).toBe(COMP_CHAPTERS.length);
    expect(boardChapter('m10-ap')?.cls).toBe(10);
    expect(isSeniorChapter('m10-ap')).toBe(false);
  });

  it('marks some high-mark chapters for Class 9–12 but none for Class 8 (no board exam)', () => {
    expect(boardChapters(8).some((c) => c.boardWeight)).toBe(false);
    for (const cls of [9, 10, 11, 12] as const) {
      for (const s of boardSubjects(cls)) {
        const all = boardChapters(cls, s);
        const heavy = all.filter((c) => c.boardWeight);
        expect(heavy.length, `${cls} ${s}`).toBeGreaterThan(0);
        expect(heavy.length, `${cls} ${s}`).toBeLessThan(all.length);
      }
    }
  });

  it('reads the class from a profile grade', () => {
    expect(boardClassOf('9')).toBe(9);
    expect(boardClassOf('12')).toBe(12);
    expect(boardClassOf('Dropper', 12)).toBe(12);
    expect(boardClassOf(undefined)).toBe(10);
    expect(boardClassOf('7')).toBe(10);
  });
});
