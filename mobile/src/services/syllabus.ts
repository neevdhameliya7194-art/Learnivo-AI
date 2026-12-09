/**
 * Syllabus tracker: the student's own syllabus as units and topics they tick off. The text is read
 * on the device with no AI (shared/syllabus.ts), and every unit and topic can be edited afterwards.
 */
import { buildUnits, nextStatus, parseSyllabus, SYLLABUS_LIMITS, type SyllabusUnit, type TopicStatus } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { SyllabusRec } from '@/types/models';
import { uuid } from '@/utils/ids';

export class SyllabusError extends Error {}

function cleanName(text: string, max: number, what: string): string {
  const t = text.replace(/\s+/g, ' ').trim().slice(0, max);
  if (t.length < SYLLABUS_LIMITS.topicMin) throw new SyllabusError(`Type ${what}.`);
  return t;
}

export interface SyllabusInput {
  title: string;
  text: string;
  subjectId?: string | null;
  /** Set when the text came from a document in the library. */
  documentId?: string | null;
}

export function addSyllabus(input: SyllabusInput): { rec: SyllabusRec; notes: string[] } {
  const title = cleanName(input.title, SYLLABUS_LIMITS.titleMax, 'a name, for example the subject');
  if (!input.text.trim()) throw new SyllabusError('Paste the syllabus text first.');
  if (live(getState().data.syllabi).length >= SYLLABUS_LIMITS.maxSyllabi) throw new SyllabusError(`You can keep up to ${SYLLABUS_LIMITS.maxSyllabi} syllabuses. Remove one you no longer need.`);
  const parsed = parseSyllabus(input.text);
  if (!parsed.units.length) throw new SyllabusError(parsed.notes.at(-1) ?? 'No topics were found.');
  const rec = getState().create('syllabi', {
    title,
    subjectId: input.subjectId ?? null,
    units: buildUnits(parsed.units, uuid),
    origin: input.documentId ? 'document' : 'paste',
    documentId: input.documentId ?? null,
  });
  return { rec, notes: parsed.notes };
}

function change(id: string, edit: (units: SyllabusUnit[]) => SyllabusUnit[]): SyllabusRec {
  const rec = getState().data.syllabi[id];
  if (!rec || rec.deletedAt) throw new SyllabusError('This syllabus was not found.');
  const saved = getState().update('syllabi', id, { units: edit(rec.units) });
  if (!saved) throw new SyllabusError('This syllabus was not found.');
  return saved;
}

const mapTopics = (units: SyllabusUnit[], topicId: string, f: (t: SyllabusUnit['topics'][number]) => SyllabusUnit['topics'][number] | null) =>
  units.map((u) => (u.topics.some((t) => t.id === topicId) ? { ...u, topics: u.topics.flatMap((t) => (t.id === topicId ? (f(t) ?? []) : t)) } : u));

/** Sets a topic's status, or moves it one step (to do → learning → done → to do) when none is given. */
export function setTopicStatus(id: string, topicId: string, status?: TopicStatus): SyllabusRec {
  return change(id, (units) => mapTopics(units, topicId, (t) => ({ ...t, status: status ?? nextStatus(t.status) })));
}

export function setUnitStatus(id: string, unitId: string, status: TopicStatus): SyllabusRec {
  return change(id, (units) => units.map((u) => (u.id === unitId ? { ...u, topics: u.topics.map((t) => ({ ...t, status })) } : u)));
}

export function renameTopic(id: string, topicId: string, name: string): SyllabusRec {
  const clean = cleanName(name, SYLLABUS_LIMITS.topicMax, 'the topic');
  return change(id, (units) => mapTopics(units, topicId, (t) => ({ ...t, name: clean })));
}

export function removeTopic(id: string, topicId: string): SyllabusRec {
  return change(id, (units) => mapTopics(units, topicId, () => null));
}

export function addTopic(id: string, unitId: string, name: string): SyllabusRec {
  const clean = cleanName(name, SYLLABUS_LIMITS.topicMax, 'the topic');
  return change(id, (units) => {
    const total = units.reduce((n, u) => n + u.topics.length, 0);
    if (total >= SYLLABUS_LIMITS.maxTopics) throw new SyllabusError(`A syllabus holds up to ${SYLLABUS_LIMITS.maxTopics} topics.`);
    return units.map((u) => {
      if (u.id !== unitId) return u;
      if (u.topics.length >= SYLLABUS_LIMITS.maxTopicsPerUnit) throw new SyllabusError(`A unit holds up to ${SYLLABUS_LIMITS.maxTopicsPerUnit} topics.`);
      if (u.topics.some((t) => t.name.toLowerCase() === clean.toLowerCase())) throw new SyllabusError('That topic is already in this unit.');
      return { ...u, topics: [...u.topics, { id: uuid(), name: clean, status: 'todo' as TopicStatus }] };
    });
  });
}

export function addUnit(id: string, title: string): SyllabusRec {
  const clean = cleanName(title, SYLLABUS_LIMITS.titleMax, 'the unit name');
  return change(id, (units) => {
    if (units.length >= SYLLABUS_LIMITS.maxUnits) throw new SyllabusError(`A syllabus holds up to ${SYLLABUS_LIMITS.maxUnits} units.`);
    return [...units, { id: uuid(), title: clean, topics: [] }];
  });
}

export function renameUnit(id: string, unitId: string, title: string): SyllabusRec {
  const clean = cleanName(title, SYLLABUS_LIMITS.titleMax, 'the unit name');
  return change(id, (units) => units.map((u) => (u.id === unitId ? { ...u, title: clean } : u)));
}

export function removeUnit(id: string, unitId: string): SyllabusRec {
  return change(id, (units) => units.filter((u) => u.id !== unitId));
}

export function renameSyllabus(id: string, title: string, subjectId?: string | null): SyllabusRec {
  const clean = cleanName(title, SYLLABUS_LIMITS.titleMax, 'a name');
  const saved = getState().update('syllabi', id, { title: clean, ...(subjectId !== undefined ? { subjectId } : {}) });
  if (!saved) throw new SyllabusError('This syllabus was not found.');
  return saved;
}

export function removeSyllabus(id: string): void {
  getState().remove('syllabi', id);
}
