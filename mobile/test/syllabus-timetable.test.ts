import { syllabusExamTopics, syllabusProgress, upNext } from '@learnivo/shared';
import { addAttendance, removeAttendance } from '@/services/academics';
import { addSyllabus, addTopic, addUnit, removeSyllabus, removeTopic, removeUnit, renameSyllabus, renameTopic, renameUnit, setTopicStatus, setUnitStatus } from '@/services/syllabus';
import { addSlot, attendanceFor, editSlot, markSlot, readSlot, removeSlot, subjectSuggestions } from '@/services/timetable';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

const TEXT = `Course outcomes: CO1 explain OS structure
Unit 1: Introduction
Operating system functions, system calls, types of operating systems
Unit 2: Process management
Process states – PCB – CPU scheduling – threads
Text books: Silberschatz, Operating System Concepts`;

const syllabi = () => live(getState().data.syllabi);
const slots = () => live(getState().data.timetable);
const attendance = () => live(getState().data.attendance);

beforeEach(async () => {
  await freshStore();
});

describe('syllabus tracker', () => {
  it('turns pasted text into units and topics, all to do', () => {
    const { rec } = addSyllabus({ title: '  Operating Systems ', text: TEXT });
    expect(rec.title).toBe('Operating Systems');
    expect(rec.origin).toBe('paste');
    expect(rec.units.map((u) => [u.title, u.topics.map((t) => t.name)])).toEqual([
      ['Unit 1: Introduction', ['Operating system functions', 'System calls', 'Types of operating systems']],
      ['Unit 2: Process management', ['Process states', 'PCB', 'CPU scheduling', 'Threads']],
    ]);
    expect(rec.units.flatMap((u) => u.topics).every((t) => t.status === 'todo' && t.id)).toBe(true);
    expect(new Set(rec.units.flatMap((u) => [u.id, ...u.topics.map((t) => t.id)])).size).toBe(9);
    expect(syllabusProgress(rec.units)).toMatchObject({ total: 7, done: 0, percent: 0 });
  });

  it('says in plain words why a syllabus cannot be saved', () => {
    expect(() => addSyllabus({ title: '', text: TEXT })).toThrow(/Type a name/);
    expect(() => addSyllabus({ title: 'OS', text: '   ' })).toThrow('Paste the syllabus text first.');
    expect(() => addSyllabus({ title: 'OS', text: 'Text books: Galvin\nReferences: Tanenbaum' })).toThrow(/topics/i);
    expect(syllabi()).toHaveLength(0);
  });

  it('moves a topic through to do, learning and done, and counts only done', () => {
    const { rec } = addSyllabus({ title: 'OS', text: TEXT });
    const [first, second] = rec.units[0]!.topics;
    expect(setTopicStatus(rec.id, first!.id).units[0]!.topics[0]!.status).toBe('learning');
    expect(setTopicStatus(rec.id, first!.id).units[0]!.topics[0]!.status).toBe('done');
    setTopicStatus(rec.id, second!.id, 'learning');
    const now = syllabi()[0]!;
    expect(syllabusProgress(now.units)).toMatchObject({ total: 7, done: 1, learning: 1, todo: 5, percent: 14 });
    // What to study next: the topic being learnt first, then the rest in syllabus order.
    expect(upNext(now.units, 3).map((n) => n.topic.name)).toEqual(['System calls', 'Types of operating systems', 'Process states']);
    // The revision plan is made from what is left, and the topic in progress starts more confident.
    const exam = syllabusExamTopics(now.units);
    expect(exam.map((t) => t.name)).not.toContain('Operating system functions');
    expect(exam.find((t) => t.name === 'System calls')?.confidence).toBe(3);
    expect(exam.find((t) => t.name === 'Threads')?.confidence).toBe(2);
    expect(setTopicStatus(rec.id, first!.id).units[0]!.topics[0]!.status).toBe('todo');
  });

  it('marks a whole unit, and edits units and topics', () => {
    const { rec } = addSyllabus({ title: 'OS', text: TEXT });
    const unit = rec.units[1]!;
    expect(syllabusProgress(setUnitStatus(rec.id, unit.id, 'done').units)).toMatchObject({ done: 4, percent: 57 });

    expect(addTopic(rec.id, unit.id, '  Deadlock   detection ').units[1]!.topics.at(-1)).toMatchObject({ name: 'Deadlock detection', status: 'todo' });
    expect(() => addTopic(rec.id, unit.id, 'deadlock detection')).toThrow('That topic is already in this unit.');
    expect(() => addTopic(rec.id, unit.id, 'x')).toThrow('Type the topic.');
    const added = syllabi()[0]!.units[1]!.topics.at(-1)!;
    expect(renameTopic(rec.id, added.id, 'Deadlock avoidance').units[1]!.topics.at(-1)!.name).toBe('Deadlock avoidance');
    expect(removeTopic(rec.id, added.id).units[1]!.topics).toHaveLength(4);

    expect(addUnit(rec.id, 'Unit 3: Memory').units).toHaveLength(3);
    const third = syllabi()[0]!.units[2]!;
    expect(renameUnit(rec.id, third.id, 'Unit 3: Memory management').units[2]!.title).toBe('Unit 3: Memory management');
    expect(removeUnit(rec.id, third.id).units).toHaveLength(2);
    expect(renameSyllabus(rec.id, 'OS, Sem 4').title).toBe('OS, Sem 4');
    expect(() => renameSyllabus(rec.id, ' ')).toThrow(/Type a name/);
    expect(() => setTopicStatus('missing', 'x')).toThrow('This syllabus was not found.');
  });

  it('keeps progress after a restart, and can be removed', async () => {
    const { rec } = addSyllabus({ title: 'OS', text: TEXT });
    setTopicStatus(rec.id, rec.units[0]!.topics[0]!.id, 'done');
    await restart();
    expect(syllabusProgress(syllabi()[0]!.units).done).toBe(1);
    removeSyllabus(rec.id);
    expect(syllabi()).toHaveLength(0);
    expect(() => setTopicStatus(rec.id, rec.units[0]!.topics[0]!.id)).toThrow('This syllabus was not found.');
  });
});

describe('class timetable', () => {
  const MONDAY = '2026-12-07';
  const WEDNESDAY = '2026-12-09';
  const os = () => addSlot({ day: 0, start: '9:00', end: '9:50', subject: ' Operating  Systems ', room: 'B-204' }).rec;

  it('reads the times students type, taking 1 to 6 as the afternoon', () => {
    expect(readSlot({ day: 2, start: '2:15', end: '3:05', subject: 'DBMS' })).toMatchObject({ start: 14 * 60 + 15, end: 15 * 60 + 5, kind: 'lecture', room: null });
    expect(readSlot({ day: 2, start: '11:30', end: '1:30', subject: 'OS Lab', kind: 'lab' })).toMatchObject({ start: 690, end: 810, kind: 'lab' });
    expect(() => readSlot({ day: 2, start: 'nine', end: '10', subject: 'DBMS' })).toThrow(/start time/);
    expect(() => readSlot({ day: 2, start: '10:00', end: '9:00', subject: 'DBMS' })).toThrow(/end after it starts/);
    expect(() => readSlot({ day: 2, start: '9', end: '10', subject: ' ' })).toThrow('Type the subject.');
  });

  it('adds classes, refuses an exact repeat and reports an overlap without blocking it', () => {
    const a = os();
    expect(a).toMatchObject({ day: 0, start: 540, end: 590, subject: 'Operating Systems', room: 'B-204', kind: 'lecture' });
    expect(() => addSlot({ day: 0, start: '09:00', end: '09:50', subject: 'operating systems' })).toThrow('That class is already in your timetable.');
    const b = addSlot({ day: 0, start: '9:30', end: '10:20', subject: 'DBMS' });
    expect(b.clash?.id).toBe(a.id);
    expect(addSlot({ day: 0, start: '9:50', end: '10:40', subject: 'CN' }).clash?.id).toBe(b.rec.id); // back to back with OS, overlaps DBMS
    expect(addSlot({ day: 1, start: '9:00', end: '9:50', subject: 'CN' }).clash).toBeNull();
    expect(slots()).toHaveLength(4);
    expect(subjectSuggestions()).toEqual(expect.arrayContaining(['Operating Systems', 'DBMS', 'CN']));
  });

  it('marking a class counts it once in the attendance tracker, however often the mark changes', () => {
    const slot = os();
    expect(attendance()).toHaveLength(0);
    markSlot(slot.id, MONDAY, 'present', WEDNESDAY);
    expect(attendance()).toHaveLength(1);
    expect(attendance()[0]).toMatchObject({ name: 'Operating Systems', attended: 1, total: 1, target: 75, last: null });
    markSlot(slot.id, MONDAY, 'present', WEDNESDAY); // tapping again changes nothing
    expect(attendance()[0]).toMatchObject({ attended: 1, total: 1 });
    markSlot(slot.id, MONDAY, 'absent', WEDNESDAY);
    expect(attendance()[0]).toMatchObject({ attended: 0, total: 1 });
    markSlot(slot.id, MONDAY, 'cancelled', WEDNESDAY);
    expect(attendance()[0]).toMatchObject({ attended: 0, total: 0 });
    markSlot(slot.id, MONDAY, 'present', WEDNESDAY);
    markSlot(slot.id, MONDAY, null, WEDNESDAY); // cleared
    expect(attendance()[0]).toMatchObject({ attended: 0, total: 0 });
    expect(slots()[0]!.marks).toEqual({});
    expect(attendanceFor(slots()[0]!)?.id).toBe(attendance()[0]!.id);
  });

  it('adds to a subject already in the tracker and lowers its classes left', () => {
    const tracked = addAttendance({ name: 'operating systems', attended: '14', total: '20', remaining: '10' });
    const slot = os();
    markSlot(slot.id, MONDAY, 'present', WEDNESDAY);
    markSlot(slot.id, '2026-11-30', 'absent', WEDNESDAY);
    expect(attendance()).toHaveLength(1);
    expect(attendance()[0]).toMatchObject({ id: tracked.id, attended: 15, total: 22, remaining: 8 });
    markSlot(slot.id, '2026-11-30', 'cancelled', WEDNESDAY);
    expect(attendance()[0]).toMatchObject({ attended: 15, total: 21, remaining: 9 });
    expect(slots()[0]!.marks).toEqual({ [MONDAY]: 'present', '2026-11-30': 'cancelled' });
  });

  it('only marks a class on a day it is held, not in the future, and not long ago', () => {
    const slot = os();
    expect(() => markSlot(slot.id, '2026-12-08', 'present', WEDNESDAY)).toThrow('This class is held on Mondays.');
    expect(() => markSlot(slot.id, '2026-12-14', 'present', WEDNESDAY)).toThrow(/not before/);
    expect(() => markSlot(slot.id, '2026-11-02', 'present', WEDNESDAY)).toThrow(/30 days back/);
    expect(() => markSlot(slot.id, 'yesterday', 'present', WEDNESDAY)).toThrow(/held on/);
    expect(() => markSlot('missing', MONDAY, 'present', WEDNESDAY)).toThrow('This class was not found.');
    expect(attendance()).toHaveLength(0);
  });

  it('starts counting afresh when the subject was removed from the tracker', () => {
    const slot = os();
    markSlot(slot.id, MONDAY, 'present', WEDNESDAY);
    removeAttendance(attendance()[0]!.id);
    markSlot(slot.id, MONDAY, 'absent', WEDNESDAY);
    expect(attendance()).toHaveLength(1);
    expect(attendance()[0]).toMatchObject({ attended: 0, total: 1 });
  });

  it('treats a changed subject as a different class, keeps marks through other edits, and survives a restart', async () => {
    const slot = os();
    markSlot(slot.id, MONDAY, 'present', WEDNESDAY);
    expect(editSlot(slot.id, { day: 0, start: '10:00', end: '10:50', subject: 'operating systems', room: '' }).rec).toMatchObject({ start: 600, room: null, marks: { [MONDAY]: 'present' } });
    await restart();
    expect(slots()[0]!.marks).toEqual({ [MONDAY]: 'present' });
    const changed = editSlot(slot.id, { day: 0, start: '10:00', end: '10:50', subject: 'Compiler Design' }).rec;
    expect(changed).toMatchObject({ subject: 'Compiler Design', marks: {}, attendanceId: null });
    markSlot(slot.id, MONDAY, 'absent', WEDNESDAY);
    expect(
      attendance()
        .map((a) => [a.name, a.attended, a.total])
        .sort(),
    ).toEqual([
      ['Compiler Design', 0, 1],
      ['Operating Systems', 1, 1],
    ]);
    removeSlot(slot.id);
    expect(slots()).toHaveLength(0);
    expect(attendance()).toHaveLength(2); // classes already counted stay counted
  });
});
