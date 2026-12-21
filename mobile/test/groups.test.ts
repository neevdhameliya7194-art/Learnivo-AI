import { newSrsState, parseGroupItem } from '@learnivo/shared';
import { groupsEnabled } from '@/services/config';
import { copyToLibrary, groupErrorMessage, numericShareNote, payloadFromLocal, shareToGroup } from '@/services/groups';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

beforeEach(async () => {
  await freshStore();
});

const question = (id: string, answerIndex = 1) => ({ id, prompt: `What is ${id}?`, options: ['A', 'B', 'C', 'D'], answerIndex, explanation: 'Because.' });

describe('study groups stay off unless the owner switches them on', () => {
  it('is disabled without EXPO_PUBLIC_GROUPS=1 and a configured cloud', () => {
    expect(groupsEnabled()).toBe(false);
  });

  it('cannot share without an account', async () => {
    const n = getState().create('notes', { title: 'Deadlocks', body: 'Four conditions', subjectId: null, topicName: null, origin: 'manual', provider: null, source: null });
    await expect(shareToGroup('g1', 'note', n.id)).rejects.toThrow(/Sign in/);
  });
});

describe('what is shared is a validated copy of your own work', () => {
  it('builds note, quiz and deck payloads that pass the shared schema', () => {
    const s = getState();
    const note = s.create('notes', { title: 'Paging', body: '# Paging\nFixed-size frames.', subjectId: null, topicName: 'Memory', origin: 'manual', provider: null, source: null });
    const quiz = s.create('quizzes', { title: 'OS quiz', subjectId: null, topicName: 'OS', questions: [question('q1'), question('q2', 3)], origin: 'manual', sourceDocId: null });
    const deck = s.create('decks', { title: 'Networks', subjectId: null, topicName: null, origin: 'manual', sourceDocId: null });
    s.createMany('cards', [
      { deckId: deck.id, front: 'TCP', back: 'Reliable', srs: newSrsState(new Date()) },
      { deckId: deck.id, front: 'UDP', back: 'Connectionless', srs: newSrsState(new Date()) },
    ]);

    const n = payloadFromLocal('note', note.id);
    expect(n.title).toBe('Paging');
    expect(parseGroupItem('note', n.payload)).toMatchObject({ ok: true, payload: { body: '# Paging\nFixed-size frames.', topicName: 'Memory' } });

    const q = payloadFromLocal('quiz', quiz.id);
    const pq = parseGroupItem('quiz', q.payload);
    expect(pq.ok && pq.kind === 'quiz' && pq.payload.questions.map((x) => x.answerIndex)).toEqual([1, 3]);

    const d = payloadFromLocal('deck', deck.id);
    const pd = parseGroupItem('deck', d.payload);
    expect(pd.ok && pd.kind === 'deck' && pd.payload.cards.map((c) => c.front).sort()).toEqual(['TCP', 'UDP']);
    // Only the content is shared: no review history, ids or scheduling data.
    expect(JSON.stringify(d.payload)).not.toMatch(/srs|due|deckId/);
  });

  it('refuses deleted or missing records', () => {
    const s = getState();
    const note = s.create('notes', { title: 'Gone', body: 'x', subjectId: null, topicName: null, origin: 'manual', provider: null, source: null });
    s.remove('notes', note.id);
    expect(() => payloadFromLocal('note', note.id)).toThrow(/not found/);
    expect(() => payloadFromLocal('quiz', 'nope')).toThrow(/not found/);
  });
});

describe('copying a shared item into your library', () => {
  const from = { group: 'Sem 5 OS', author: 'Asha' };

  it('creates a labelled note that survives a restart', async () => {
    const r = copyToLibrary({ kind: 'note', title: 'Deadlocks', payload: { body: 'Mutual exclusion, hold and wait…' } }, from);
    expect(r.kind).toBe('note');
    await restart();
    const note = getState().data.notes[r.id]!;
    expect(note.origin).toBe('import');
    expect(note.body).toMatch(/^> Shared by Asha in "Sem 5 OS"\. Check it before relying on it\./);
    expect(note.body).toContain('Mutual exclusion');
  });

  it('creates a quiz and a deck with fresh review schedules', () => {
    const q = copyToLibrary({ kind: 'quiz', title: 'OS quiz', payload: { questions: [question('q1'), question('q1', 2)] } }, from);
    const quiz = getState().data.quizzes[q.id]!;
    expect(quiz.title).toBe('OS quiz (from Sem 5 OS)');
    expect(new Set(quiz.questions.map((x) => x.id)).size).toBe(2); // duplicate ids from another student are made unique

    const d = copyToLibrary({ kind: 'deck', title: 'Nets', payload: { cards: [{ front: 'TCP', back: 'Reliable' }] } }, from);
    const cards = live(getState().data.cards).filter((c) => c.deckId === d.id);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.srs.reps).toBe(0);
  });

  it('refuses malformed content instead of saving it', () => {
    const before = Object.keys(getState().data.quizzes).length;
    expect(() => copyToLibrary({ kind: 'quiz', title: 'Bad', payload: { questions: [question('q1', 9)] } }, from)).toThrow(/invalid/);
    expect(() => copyToLibrary({ kind: 'note', title: 'Bad', payload: '<script>' }, from)).toThrow();
    expect(Object.keys(getState().data.quizzes)).toHaveLength(before);
  });
});

describe('error messages are plain language', () => {
  it('maps database errors without showing raw text', () => {
    expect(groupErrorMessage({ message: 'P0001: too_many_groups' })).toMatch(/up to 10 groups/);
    expect(groupErrorMessage(new Error('too_many_attempts'))).toMatch(/Wait an hour/);
    expect(groupErrorMessage({ message: 'removed_from_group' })).toMatch(/owner removed you/);
    expect(groupErrorMessage({ message: 'new row violates row-level security policy' })).toMatch(/do not have access/);
    expect(groupErrorMessage(new TypeError('Failed to fetch'))).toMatch(/internet/);
    expect(groupErrorMessage({ message: 'syntax error at or near "select"' })).toBe('Something went wrong with the group. Please try again.');
  });
});

describe('numerical-value questions are left out of shared quizzes', () => {
  it('shares only the MCQs, says how many were left out, and refuses a numerical-only quiz', () => {
    const s = getState();
    const num = { id: 'n1', prompt: 'Sum of 1 to 10?', options: [], answerIndex: -1, explanation: '55.', kind: 'numeric' as const, answerValue: 55 };
    const quiz = s.create('quizzes', { title: 'JEE mixed', subjectId: null, topicName: null, questions: [question('q1'), num, { ...num, id: 'n2' }], origin: 'offline', sourceDocId: null });
    const p = payloadFromLocal('quiz', quiz.id);
    const parsed = parseGroupItem('quiz', p.payload);
    expect(parsed.ok && parsed.kind === 'quiz' && parsed.payload.questions.map((x) => x.id)).toEqual(['q1']);
    expect(numericShareNote(quiz.id)).toBe('2 numerical questions aren’t shared yet');
    const plain = s.create('quizzes', { title: 'OS', subjectId: null, topicName: null, questions: [question('q1')], origin: 'manual', sourceDocId: null });
    expect(numericShareNote(plain.id)).toBeNull();
    const only = s.create('quizzes', { title: 'Numbers', subjectId: null, topicName: null, questions: [num], origin: 'offline', sourceDocId: null });
    expect(() => payloadFromLocal('quiz', only.id)).toThrow(/only numerical questions/);
  });
});

