import { SKIPPED_ANSWER } from '@learnivo/shared';
import { ApiError } from '@/services/api';
import { answer, askNext, endEarly, finish, getInterview, nextStep, questionThread, startInterview } from '@/services/interview';
import { getState, live } from '@/stores/db';
import { freshStore } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };

const turn = (question: string, kind: 'main' | 'followup' = 'main', topic = 'oop', reply = 'Okay.') => ({ data: { reply, question, kind, topic }, meta: { provider: 'groq' } });
const report = (verdicts: ('strong' | 'adequate' | 'weak' | 'unanswered')[]) => ({
  data: {
    competencies: ['accuracy', 'depth', 'clarity', 'reasoning'].map((id) => ({ id, score: 4, comment: 'Clear and correct.' })),
    questions: verdicts.map((verdict, i) => ({ number: i + 1, verdict, feedback: 'Good start.', idealPoints: ['Definition', 'Example'] })),
    strengths: ['Structured answers'],
    improvements: ['Give an example'],
    summary: 'A solid practice interview overall.',
  },
  meta: { provider: 'groq' },
});

beforeEach(async () => {
  await freshStore();
  api.postJson.mockReset();
});

describe('mock interview', () => {
  it('runs question, answer, follow-up and scorecard, then records XP, a session and topic evidence once', async () => {
    const rec = startInterview({ topics: ['oop', 'dbms', 'hr'], questionCount: 2, role: '  SDE intern  ' });
    expect(rec).toMatchObject({ title: 'OOP, DBMS and HR', role: 'SDE intern', status: 'active', turns: [] });
    expect(nextStep(rec)).toBe('question');

    api.postJson.mockResolvedValueOnce(turn('What is polymorphism?', 'main', 'oop', 'Hello, welcome.'));
    await askNext(rec.id);
    const [path, body, , timeout] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/ai/interview');
    expect(body).toMatchObject({ phase: 'turn', topics: ['oop', 'dbms', 'hr'], questionCount: 2, role: 'SDE intern', turns: [] });
    expect(timeout).toBe(60_000);
    expect(nextStep(getInterview(rec.id)!)).toBe('answer');

    expect(() => answer(rec.id, '   ')).toThrow(/Type or say your answer/);
    answer(rec.id, 'One interface, many forms.');
    api.postJson.mockResolvedValueOnce(turn('Can you give an example?', 'followup'));
    await askNext(rec.id);
    answer(rec.id, 'Method overriding in a Shape class.');
    api.postJson.mockResolvedValueOnce(turn('What is normalisation?', 'main', 'dbms'));
    await askNext(rec.id);
    answer(rec.id, 'Removing redundancy by splitting tables.');
    // The sent transcript carries roles, kinds and topics only (no app-side fields like `at`).
    expect(api.postJson.mock.calls[2]![1].turns[1]).toEqual({ role: 'candidate', text: 'One interface, many forms.' });

    const ready = getInterview(rec.id)!;
    expect(nextStep(ready)).toBe('report');
    expect(questionThread(ready, 1)).toEqual({ question: 'What is polymorphism?', answers: ['One interface, many forms.', 'Method overriding in a Shape class.'], followUps: ['Can you give an example?'] });

    api.postJson.mockResolvedValueOnce(report(['strong', 'weak']));
    const { rec: done, xp } = await finish(rec.id);
    expect(api.postJson.mock.calls[3]![1]).toMatchObject({ phase: 'report', questionCount: 2 });
    expect(done).toMatchObject({ status: 'done', report: { provider: 'groq' } });
    expect(xp).toBeGreaterThanOrEqual(100);
    const s = getState().data;
    expect(live(s.xp).filter((x) => x.eventKey === `interview:${rec.id}`)).toHaveLength(1);
    expect(live(s.sessions).map((x) => x.kind)).toEqual(['placement']);
    const ev = live(s.evidence);
    expect(ev.map((e) => [e.correct, e.source])).toEqual([
      [true, 'practice'],
      [false, 'practice'],
    ]);

    // Finishing again does nothing (no second request, no second award).
    expect((await finish(rec.id)).xp).toBe(0);
    expect(api.postJson).toHaveBeenCalledTimes(4);
  });

  it('ends early with the open question counted as skipped and scores only the questions asked', async () => {
    const rec = startInterview({ topics: ['hr'], questionCount: 5 });
    expect(() => endEarly(rec.id)).toThrow(/at least one question/);
    api.postJson.mockResolvedValueOnce(turn('Tell me about a project you are proud of.', 'main', 'hr'));
    await askNext(rec.id);
    answer(rec.id, 'I built a timetable app with two friends.');
    api.postJson.mockResolvedValueOnce(turn('Describe a time you disagreed with a teammate.', 'main', 'hr'));
    await askNext(rec.id);
    const ended = endEarly(rec.id);
    expect(ended.scoredQuestions).toBe(2);
    expect(ended.turns.at(-1)).toMatchObject({ role: 'candidate', text: SKIPPED_ANSWER });
    expect(nextStep(ended)).toBe('report');

    api.postJson.mockResolvedValueOnce(report(['adequate', 'unanswered']));
    const { xp } = await finish(rec.id);
    expect(api.postJson.mock.calls[2]![1]).toMatchObject({ phase: 'report', questionCount: 2 });
    // 1 of 2 answered meets the half-way bar for XP; HR answers are not topic evidence.
    expect(xp).toBeGreaterThanOrEqual(100);
    expect(live(getState().data.evidence)).toHaveLength(0);
  });

  it('gives no XP when most questions were skipped', async () => {
    const rec = startInterview({ topics: ['os'], questionCount: 3 });
    for (const q of ['What is a process?', 'What is paging?', 'What is a deadlock?']) {
      api.postJson.mockResolvedValueOnce(turn(q, 'main', 'os'));
      await askNext(rec.id);
      answer(rec.id, q === 'What is a process?' ? 'A program in execution.' : null);
    }
    api.postJson.mockResolvedValueOnce(report(['adequate', 'unanswered', 'unanswered']));
    await finish(rec.id);
    expect(live(getState().data.xp).filter((x) => x.eventKey === `interview:${rec.id}`)).toHaveLength(0);
  });

  it('explains offline and no-provider errors and keeps the answers', async () => {
    const rec = startInterview({ topics: ['cn'], questionCount: 3 });
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'network_error', 0));
    await expect(askNext(rec.id)).rejects.toThrow(/needs an internet connection/);
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'no_private_provider', 503));
    await expect(askNext(rec.id)).rejects.toThrow(/approved for private answers/);
    expect(getInterview(rec.id)!.turns).toHaveLength(0);
    expect(() => answer(rec.id, 'early')).toThrow(/no question waiting/);
  });
});
