import { addAttendance, addSemester, draftOf, editAttendance, markClass, removeAttendance, removeSemester, saveSemester, semesterResult, undoClass } from '@/services/academics';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

const subjects = () => live(getState().data.attendance);
const semesters = () => live(getState().data.semesters);

beforeEach(async () => {
  await freshStore();
});

describe('attendance tracker', () => {
  it('adds a subject, counts classes and undoes one step', () => {
    const a = addAttendance({ name: '  Operating Systems ', attended: '14', total: '20', target: '75', remaining: '10' });
    expect(a).toMatchObject({ name: 'Operating Systems', attended: 14, total: 20, target: 75, remaining: 10, last: null });

    expect(markClass(a.id, 'present')).toMatchObject({ attended: 15, total: 21, remaining: 9, last: 'present' });
    expect(markClass(a.id, 'absent')).toMatchObject({ attended: 15, total: 22, remaining: 8, last: 'absent' });
    expect(undoClass(a.id)).toMatchObject({ attended: 15, total: 21, remaining: 9, last: null });
    // Only one step can be taken back.
    expect(undoClass(a.id)).toBeUndefined();
    expect(subjects()[0]).toMatchObject({ attended: 15, total: 21 });
  });

  it('refuses impossible numbers and duplicate names', () => {
    expect(() => addAttendance({ name: '', total: 1 })).toThrow('Type the subject name.');
    expect(() => addAttendance({ name: 'DBMS', attended: '9', total: '8' })).toThrow('Classes attended cannot be more than classes held.');
    expect(() => addAttendance({ name: 'DBMS', attended: 'x', total: '8' })).toThrow('Classes attended must be a whole number.');
    expect(() => addAttendance({ name: 'DBMS', attended: '1', total: '8', target: '0' })).toThrow(/from 1 to 100/);
    addAttendance({ name: 'DBMS' });
    expect(() => addAttendance({ name: 'dbms' })).toThrow('"dbms" is already in your list.');
    expect(subjects()).toHaveLength(1);
  });

  it('edits, removes and survives a restart', async () => {
    const a = addAttendance({ name: 'CN', attended: 3, total: 4 });
    const b = addAttendance({ name: 'DBMS' });
    expect(() => editAttendance(b.id, { name: 'cn' })).toThrow(/already in your list/);
    expect(editAttendance(a.id, { name: 'Computer Networks', attended: '30', total: '40', target: '80', remaining: '' })).toMatchObject({ name: 'Computer Networks', attended: 30, total: 40, target: 80, remaining: null });
    removeAttendance(b.id);
    await restart();
    expect(subjects()).toMatchObject([{ name: 'Computer Networks', attended: 30, total: 40 }]);
  });

  it('a count with no known "classes left" stays that way', () => {
    const a = addAttendance({ name: 'Maths' });
    expect(markClass(a.id, 'present')).toMatchObject({ attended: 1, total: 1, remaining: null });
    expect(undoClass(a.id)).toMatchObject({ attended: 0, total: 0, remaining: null });
  });
});

describe('grade book', () => {
  const courses = [
    { name: 'DBMS', credits: '4', grade: 'a+' },
    { name: 'OS', credits: '4', grade: 'A' },
    { name: '', credits: '3', grade: '7' },
    { name: '', credits: '', grade: '' },
  ];

  it('saves a semester course by course and works out the SGPA', () => {
    const s = addSemester({ name: 'Semester 3', mode: 'courses', courses, sgpa: '', credits: '' });
    expect(s.courses).toEqual([
      { name: 'DBMS', credits: 4, grade: 'A+' },
      { name: 'OS', credits: 4, grade: 'A' },
      { name: '', credits: 3, grade: '7' },
    ]);
    expect(semesterResult(s)).toMatchObject({ sgpa: 8.09, credits: 11 });
    expect(draftOf(s).courses[0]).toEqual({ name: 'DBMS', credits: '4', grade: 'A+' });
  });

  it('accepts just the SGPA and credits from a marksheet', () => {
    const s = addSemester({ name: 'Semester 1', mode: 'sgpa', courses: [], sgpa: '8.4', credits: '22' });
    expect(semesterResult(s)).toMatchObject({ sgpa: 8.4, credits: 22, working: [] });
    expect(draftOf(s)).toMatchObject({ mode: 'sgpa', sgpa: '8.4', credits: '22' });
  });

  it('explains what is wrong and saves nothing', () => {
    const base = { name: 'Semester 2', mode: 'courses' as const, sgpa: '', credits: '' };
    expect(() => addSemester({ ...base, name: ' ' , courses })).toThrow(/Name the semester/);
    expect(() => addSemester({ ...base, courses: [{ name: '', credits: '', grade: '' }] })).toThrow('Add at least one course with its credits and grade.');
    expect(() => addSemester({ ...base, courses: [{ name: 'OS', credits: '0', grade: 'A' }] })).toThrow('OS: credits must be a number above 0, up to 40.');
    expect(() => addSemester({ ...base, courses: [{ name: '', credits: '4', grade: 'Z' }] })).toThrow(/Course 1: the grade must be/);
    expect(() => addSemester({ ...base, mode: 'sgpa', courses: [], sgpa: '11', credits: '20' })).toThrow('SGPA must be a number from 0 to 10.');
    expect(() => addSemester({ ...base, mode: 'sgpa', courses: [], sgpa: '8', credits: '' })).toThrow(/Total credits/);
    expect(semesters()).toHaveLength(0);
  });

  it('edits, removes and survives a restart', async () => {
    const a = addSemester({ name: 'Semester 1', mode: 'sgpa', courses: [], sgpa: '8', credits: '20' });
    const b = addSemester({ name: 'Semester 2', mode: 'sgpa', courses: [], sgpa: '9', credits: '24' });
    saveSemester(a.id, { name: 'Sem I', mode: 'courses', courses: [{ name: 'Maths', credits: '4', grade: 'O' }], sgpa: '', credits: '' });
    removeSemester(b.id);
    await restart();
    expect(semesters()).toHaveLength(1);
    expect(semesterResult(semesters()[0]!)).toMatchObject({ sgpa: 10, credits: 4 });
  });
});
