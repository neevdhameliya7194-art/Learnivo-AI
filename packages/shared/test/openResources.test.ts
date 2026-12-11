import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRACTICE_TOPICS } from '../src/labPractice';
import { STUDY_AREAS, allResources, matchStudyArea, searchResources, studyArea } from '../src/openResources';

describe('Free study resources', () => {
  it('has unique ids, https links and a licence on every entry', () => {
    const all = allResources();
    expect(all.length).toBeGreaterThanOrEqual(70);
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
    expect(new Set(STUDY_AREAS.map((a) => a.id)).size).toBe(STUDY_AREAS.length);
    for (const r of all) {
      expect(r.url).toMatch(/^https:\/\/[^\s]+$/);
      expect(r.licence.trim()).not.toBe('');
      expect(r.note.length).toBeLessThanOrEqual(120);
      // "open" only for licences that allow reuse.
      expect(r.open).toBe(r.licence !== 'Free to read online');
    }
  });

  it('gives every area at least one openly licensed course and one textbook or course', () => {
    for (const a of STUDY_AREAS) {
      expect(a.resources.some((r) => r.open), a.id).toBe(true);
      expect(a.resources.length, a.id).toBeGreaterThanOrEqual(4);
    }
  });

  it('puts every lab-practice subject in exactly one area', () => {
    const subjects = new Set(PRACTICE_TOPICS.map((t) => t.subject));
    for (const s of subjects) {
      expect(STUDY_AREAS.filter((a) => a.practiceSubjects.includes(s)).map((a) => a.id), s).toHaveLength(1);
    }
    for (const a of STUDY_AREAS) for (const s of a.practiceSubjects) expect(subjects.has(s), `${a.id}: ${s}`).toBe(true);
  });

  it('uses the Visual Lab subject tags', () => {
    const lab = readFileSync(join(__dirname, '../../../mobile/src/app/lab/index.tsx'), 'utf8');
    const tags = new Set([...lab.matchAll(/tags: '([^']+)'/g)].map((m) => m[1]));
    expect(new Set(STUDY_AREAS.map((a) => a.labTag))).toEqual(tags);
  });

  it('matches common university subject names to the right area', () => {
    const cases: [string, string | undefined][] = [
      ['Operating Systems', 'os'],
      ['OS', 'os'],
      ['Data Structures and Algorithms', 'dsa'],
      ['Design and Analysis of Algorithms (DAA)', 'dsa'],
      ['Computer Networks', 'cn'],
      ['DBMS', 'dbms'],
      ['Computer Organization and Architecture', 'coa'],
      ['Digital Logic Design', 'digital'],
      ['Basic Electrical Engineering', 'circuits'],
      ['Digital Signal Processing', 'signals'],
      ['Control Systems', 'signals'],
      ['Formal Languages and Automata Theory', 'toc'],
      ['Compiler Design', 'toc'],
      ['Discrete Mathematical Structures', 'discrete'],
      ['Discrete Mathematics', 'discrete'],
      ['Applied Maths', 'maths'],
      ['Engineering Mathematics III', 'maths'],
      ['Probability and Statistics', 'probability'],
      ['Machine Learning', 'aiml'],
      ['Artificial Intelligence', 'aiml'],
      ['Software Engineering', 'se'],
      ['Strength of Materials', 'mechanics'],
      ['Engineering Thermodynamics', 'thermo'],
      ['Fluid Mechanics', 'thermo'],
      ['Distributed Operating Systems', 'os'],
      ['Chemistry', undefined],
      ['Communication Skills in English', undefined],
      ['Cosmology', undefined],
    ];
    for (const [name, id] of cases) expect(matchStudyArea(name)?.id, name).toBe(id);
  });

  it('searches by words across title, provider and area, optionally within one area', () => {
    expect(searchResources('nptel operating').every((r) => r.provider.startsWith('NPTEL'))).toBe(true);
    expect(searchResources('nptel operating').length).toBeGreaterThanOrEqual(2);
    expect(searchResources('', 'cn').every((r) => r.areaId === 'cn')).toBe(true);
    expect(searchResources('', 'cn')).toHaveLength(studyArea('cn')!.resources.length);
    expect(searchResources('zzzz')).toEqual([]);
  });
});
