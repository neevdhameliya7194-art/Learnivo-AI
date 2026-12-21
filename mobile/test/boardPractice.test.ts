import { getState } from '@/stores/db';
import { boardPaperScore, boardTopic, clearBoardPaper, officialPapers, paperOf, sendToWritten, startBoardMock, startBoardPaper, startBoardPractice, updateBoardPaper, videoSearchUrl } from '@/services/boardPractice';
import { saveMockProgress, submitMock } from '@/services/mock';
import { startCompMock, startCompPractice } from '@/services/compPractice';
import { completeQuiz } from '@/services/learning';
import { freshStore } from './helpers';

beforeEach(async () => {
  await freshStore();
  clearBoardPaper();
});

describe('CBSE board practice', () => {
  it('saves a chapter set as an offline quiz under the class topic', () => {
    const id = startBoardPractice({ cls: 10, subject: 'maths', chapters: ['m10-quadratic', 'm10-ap'], count: 12, seed: 4 });
    const quiz = getState().data.quizzes[id]!;
    expect(quiz.topicName).toBe(boardTopic(10));
    expect(quiz.origin).toBe('offline');
    expect(quiz.questions).toHaveLength(12);
    expect(quiz.title).toContain('Class 10 Mathematics');
    expect(new Set(quiz.questions.map((q) => q.prompt)).size).toBe(12);
  });

  it('counts each answer for its own chapter in Knowledge DNA, not one class-wide topic', () => {
    const id = startBoardPractice({ cls: 10, subject: 'maths', chapters: ['m10-quadratic', 'm10-ap'], count: 12, seed: 4 });
    const quiz = getState().data.quizzes[id]!;
    expect(new Set(quiz.questions.map((q) => q.topicKey))).toEqual(new Set(['mathematics/quadratic equations', 'mathematics/arithmetic progressions']));
    completeQuiz(quiz, quiz.questions.map(() => 0), 60);
    const keys = new Set(Object.values(getState().data.evidence).map((e) => e.topicKey));
    expect(keys.has('mathematics/quadratic equations')).toBe(true);
    expect([...keys].some((k) => k.includes('board practice'))).toBe(false);
  });

  it('JEE practice sets tag each question with its chapter too', () => {
    const id = startCompPractice({ exam: 'jee', chapters: ['math-sequences'], count: 5, seed: 3, type: 'numeric' });
    const quiz = getState().data.quizzes[id]!;
    expect(quiz.questions.every((q) => q.topicKey === 'mathematics/sequences and series')).toBe(true);
  });

  it('Class 11–12 chapters draw from the JEE/NEET bank', () => {
    const id = startBoardPractice({ cls: 11, subject: 'physics', chapters: ['phy-kinematics'], count: 5, seed: 1 });
    expect(getState().data.quizzes[id]!.questions.length).toBeGreaterThan(0);
  });

  it('rejects chapters with no questions', () => {
    expect(() => startBoardPractice({ cls: 10, subject: 'maths', chapters: ['nope'], count: 5, seed: 1 })).toThrow(/No questions/);
  });

  it('runs a paper: Section A as a mock with no negative marking, Section B self-marked', () => {
    const st = startBoardPaper(10, 'science', new Date('2026-12-17T09:00:00Z'), 7);
    const paper = paperOf(st);
    expect(paper.shorts.length).toBeGreaterThan(0);
    expect(new Date(st.endsAt).getTime() - new Date(st.startedAt).getTime()).toBe(paper.minutes * 60_000);

    const mock = startBoardMock(st, new Date('2026-12-17T09:00:00Z'));
    expect(mock.negative).toBe(0);
    // Board papers are 1 mark per MCQ: no display scale.
    expect(mock.markScale).toBeUndefined();
    expect(mock.questions).toHaveLength(paper.mcq.length);
    // The same paper reopens its own mock instead of starting another.
    expect(startBoardMock({ ...st, mockId: mock.id }).id).toBe(mock.id);

    mock.questions.forEach((q, i) => saveMockProgress(mock.id, { index: i, answer: i < 10 ? q.answerIndex : (q.answerIndex + 1) % 4 }));
    submitMock(mock.id, { auto: false, now: new Date('2026-12-17T09:20:00Z') });
    const submitted = getState().data.mocks[mock.id]!;
    expect(submitted.result?.marks).toBe(10);

    // Tick every point of the first short answer: full marks for it only once it is revealed.
    const full = paper.shorts[0]!;
    updateBoardPaper({ ticks: [full.points.map(() => true), ...st.ticks.slice(1)] });
    const before = boardPaperScore({ ...st, ticks: [full.points.map(() => true), ...st.ticks.slice(1)] }, submitted);
    expect(before).toMatchObject({ a: 10, b: 0, total: 10, max: paper.totalMarks });
    const after = boardPaperScore({ ...st, revealed: st.revealed.map((_, i) => i === 0), ticks: [full.points.map(() => true), ...st.ticks.slice(1)] }, submitted);
    expect(after.b).toBe(full.marks);
    expect(after.total).toBe(10 + full.marks);
  });

  it('will not start Section A while another mock is running', () => {
    startCompMock({ exam: 'jee', preset: 'quick', seed: 2 });
    const st = startBoardPaper(9, 'maths', new Date(), 3);
    expect(() => startBoardMock(st)).toThrow(/other mock/);
  });

  it('copies a short answer into Written practice with its marking points', () => {
    const id = sendToWritten('Why is the sky blue?', 3, ['Scattering of light', 'Blue scatters most', 'Small particles'], 'Because of scattering.');
    const w = getState().data.written[id]!;
    expect(w).toMatchObject({ maxMarks: 3, answer: 'Because of scattering.' });
    expect(w.keyPoints).toEqual(['Scattering of light', 'Blue scatters most', 'Small particles']);
  });

  it('links: a YouTube search and CBSE pages only', () => {
    expect(videoSearchUrl(10, 'Light – Reflection & Refraction')).toBe('https://www.youtube.com/results?search_query=Class%2010%20Light%20%E2%80%93%20Reflection%20%26%20Refraction%20NCERT%20explained');
    for (const cls of [8, 9, 10, 11, 12] as const) {
      for (const o of officialPapers(cls)) expect(o.url.startsWith('https://cbseacademic.nic.in/')).toBe(true);
    }
    expect(officialPapers(12)[0]!.url).toContain('SQP_CLASSXII_2026-27');
  });
});
