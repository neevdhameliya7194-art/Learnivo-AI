import { interviewQuestion, placementRoadmap, XP_RULES } from '@learnivo/shared';
import { completeQuiz, todayKey } from '@/services/learning';
import { addRoadmapToPlanner, dsaProgress, markDsaSolved, markDsaVerified, mentorQuestion, saveDsaCode, practiseInterview, reopenDsa, showNextHint, startAptitude } from '@/services/placement';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

beforeEach(async () => {
  await freshStore();
});

describe('aptitude sets', () => {
  it('are saved as offline quizzes that the normal quiz player scores', async () => {
    const id = startAptitude({ categories: ['percentages', 'time_work'], count: 6, seed: 11 });
    const quiz = getState().data.quizzes[id]!;
    expect(quiz).toMatchObject({ topicName: 'Aptitude', origin: 'offline', title: 'Aptitude · Percentages, Time and work' });
    expect(quiz.questions).toHaveLength(6);
    expect(quiz.questions[0]).not.toHaveProperty('category');
    const result = completeQuiz(quiz, quiz.questions.map((q) => q.answerIndex), 300);
    expect(result.score.percent).toBe(100);
    expect(live(getState().data.evidence).some((e) => e.topicKey === 'aptitude')).toBe(true);
    await restart();
    expect(getState().data.quizzes[id]!.questions).toHaveLength(6);
  });

  it('a mixed set is labelled as such and differs between runs', () => {
    const ia = startAptitude({ categories: [], count: 5, seed: 1 });
    const ib = startAptitude({ categories: [], count: 5, seed: 2 });
    const a = getState().data.quizzes[ia]!;
    const b = getState().data.quizzes[ib]!;
    expect(a.title).toBe('Aptitude · Mixed');
    expect(a.questions.map((q) => q.prompt)).not.toEqual(b.questions.map((q) => q.prompt));
  });
});

describe('interview practice', () => {
  it('opens a question as written-answer practice with its marking points, reusing an unmarked copy', () => {
    const q = interviewQuestion('os-2')!;
    const id = practiseInterview('os-2');
    expect(getState().data.written[id]).toMatchObject({ question: q.question, maxMarks: q.marks, keyPoints: q.points, answer: '' });
    expect(practiseInterview('os-2')).toBe(id);
    // Once marked, practising again starts a fresh attempt.
    getState().update('written', id, { answer: 'x', result: { total: 2, criteria: [], method: 'keywords', provider: null, at: new Date().toISOString() } as never });
    expect(practiseInterview('os-2')).not.toBe(id);
    expect(() => practiseInterview('nope')).toThrow(/not found/);
  });
});

describe('DSA practice', () => {
  it('reveals hints one at a time, up to the last one', () => {
    expect(dsaProgress('pair-sum')).toBeUndefined();
    expect(showNextHint('pair-sum')).toBe(1);
    expect(showNextHint('pair-sum')).toBe(2);
    expect(showNextHint('pair-sum')).toBe(3);
    expect(showNextHint('pair-sum')).toBe(3);
    expect(dsaProgress('pair-sum')).toMatchObject({ status: 'trying', hintsShown: 3 });
    expect(() => showNextHint('no-such-problem')).toThrow(/not found/);
  });

  it('self-marked solves earn session XP once (never the verified-challenge reward) and record hinted evidence', async () => {
    showNextHint('climb-stairs');
    const first = markDsaSolved('climb-stairs');
    expect(first.xp).toBe(XP_RULES.session.amount);
    expect(markDsaSolved('climb-stairs').xp).toBe(0);
    reopenDsa('climb-stairs');
    expect(dsaProgress('climb-stairs')!.status).toBe('trying');
    expect(markDsaSolved('climb-stairs').xp).toBe(0);
    const xp = live(getState().data.xp);
    expect(xp.filter((x) => x.eventKey === 'dsa:climb-stairs')).toHaveLength(1);
    expect(xp.some((x) => x.kind === 'coding_challenge')).toBe(false);
    const ev = live(getState().data.evidence).find((e) => e.topicKey === 'dsa: dynamic programming')!;
    expect(ev).toMatchObject({ correct: true, source: 'self', hinted: true, difficulty: 1 });
    await restart();
    expect(dsaProgress('climb-stairs')!.status).toBe('solved');
  });

  it('asks the code mentor for hints and edge cases, not a rewrite', () => {
    const q = mentorQuestion({ id: 'x', title: 'T', pattern: 'Stack', difficulty: 'easy', statement: 'S.', examples: [], hints: [], target: 'O(n)', edgeCases: ['empty', 'one'] });
    expect(q).toContain('O(n)');
    expect(q).toContain('empty; one');
    expect(q).toMatch(/hints, not a full rewrite/);
  });
});

describe('roadmap', () => {
  it('adds every item to the planner once, due at the end of its week', () => {
    const plan = placementRoadmap({ today: todayKey(), weeks: 4, hoursPerWeek: 10, track: 'service' });
    const items = plan.weeks.reduce((s, w) => s + w.items.length, 0);
    const r = addRoadmapToPlanner(plan);
    expect(r).toEqual({ created: items, skipped: 0 });
    const tasks = live(getState().data.tasks).filter((t) => t.title.startsWith('Placement · '));
    expect(tasks).toHaveLength(items);
    expect(new Set(tasks.map((t) => t.due))).toEqual(new Set(plan.weeks.map((w) => w.end)));
    expect(tasks.every((t) => t.estMinutes >= 15 && !t.done)).toBe(true);
    expect(addRoadmapToPlanner(plan)).toEqual({ created: 0, skipped: items });
  });
});

describe('verified coding challenges', () => {
  it('passing the tests earns the reward once, counts as solved and survives a restart', async () => {
    saveDsaCode('pair-sum', 'function f() {}');
    const first = markDsaVerified('pair-sum');
    expect(first.first).toBe(true);
    expect(first.xp).toBeGreaterThanOrEqual(XP_RULES.coding_challenge.amount);
    const again = markDsaVerified('pair-sum');
    expect(again).toEqual({ xp: 0, first: false });
    const xp = live(getState().data.xp).filter((e) => e.kind === 'coding_challenge');
    expect(xp).toHaveLength(1);
    expect(xp[0]!.eventKey).toBe('dsa:pair-sum:verified');
    await restart();
    expect(dsaProgress('pair-sum')).toMatchObject({ status: 'solved', code: 'function f() {}' });
    expect(dsaProgress('pair-sum')!.verifiedAt).toBeTruthy();
  });

  it('marking a problem solved by hand never gives the verified reward', () => {
    markDsaSolved('pair-sum');
    expect(live(getState().data.xp).some((e) => e.kind === 'coding_challenge')).toBe(false);
    expect(dsaProgress('pair-sum')!.verifiedAt).toBeFalsy();
  });

  it('keeps a long draft within the size limit', () => {
    saveDsaCode('pair-sum', 'x'.repeat(30000));
    expect(dsaProgress('pair-sum')!.code!.length).toBe(20000);
  });
});
