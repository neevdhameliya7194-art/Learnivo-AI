import { sectionResults, weekStartKey, XP_RULES } from '@learnivo/shared';
import { checkWeeklyGoal, logSession, recordEvidence, todayKey, weekProgress, weeklyGoalMinutes } from '@/services/learning';
import { saveMockProgress, submitMock } from '@/services/mock';
import { startAptitudeMock } from '@/services/placement';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

beforeEach(freshStore);

const xpOf = (kind: string) => live(getState().data.xp).filter((e) => e.kind === kind);

describe('weekly goal', () => {
  it('defaults to five days of the daily budget and can be changed', () => {
    getState().setProfile({ dailyMinutes: 30 });
    expect(weeklyGoalMinutes()).toBe(150);
    getState().setProfile({ weeklyGoalMinutes: 60 });
    expect(weekProgress().goal).toBe(60);
  });

  it('awards +150 XP once when this week’s minutes reach the goal, and survives a restart', async () => {
    getState().setProfile({ weeklyGoalMinutes: 60 });
    expect(logSession('quiz', 40)).toBe(0);
    expect(logSession('quiz', 25)).toBe(XP_RULES.weekly_goal.amount);
    expect(logSession('quiz', 30)).toBe(0); // already earned this week
    expect(checkWeeklyGoal()).toBe(0);
    await restart();
    expect(checkWeeklyGoal()).toBe(0);
    const ev = xpOf('weekly_goal');
    expect(ev).toHaveLength(1);
    expect(ev[0]!.eventKey).toBe(`week:${weekStartKey(todayKey())}`);
  });

  it('lowering the goal below this week’s minutes awards it at once, still only once', () => {
    getState().setProfile({ weeklyGoalMinutes: 300 });
    logSession('task', 90);
    expect(checkWeeklyGoal()).toBe(0);
    getState().setProfile({ weeklyGoalMinutes: 60 });
    expect(checkWeeklyGoal()).toBe(150);
    getState().setProfile({ weeklyGoalMinutes: 30 });
    expect(checkWeeklyGoal()).toBe(0);
  });
});

describe('mastery milestones', () => {
  it('awards Proficient then Mastered once each per topic, never on too little evidence', () => {
    const t = 'dbms/normalisation';
    expect(recordEvidence(t, true, 'quiz')).toBe(0);
    expect(recordEvidence(t, true, 'quiz')).toBe(0); // 2 answers: not enough evidence yet
    // Third correct answer: (3 + 0.5) / 4 = 88% → Proficient and Mastered together.
    expect(recordEvidence(t, true, 'quiz')).toBe(150);
    for (let i = 0; i < 6; i++) recordEvidence(t, false, 'quiz'); // fades below both
    for (let i = 0; i < 20; i++) expect(recordEvidence(t, true, 'quiz')).toBe(0); // and recovers: nothing twice
    expect(xpOf('mastery_milestone').map((e) => e.eventKey).sort()).toEqual([`mastery:${t}:mastered`, `mastery:${t}:proficient`]);
  });

  it('flashcard evidence alone can reach a milestone, but only once enough weight builds up', () => {
    const t = 'os/paging';
    const got = Array.from({ length: 5 }, () => recordEvidence(t, true, 'flashcard'));
    // Flashcards weigh 0.6: 3 answers = 1.8, enough to measure: (1.8 + 0.5) / 2.8 = 82% → Proficient;
    // the 4th gives (2.4 + 0.5) / 3.4 = 85.3% → Mastered.
    expect(got).toEqual([0, 0, 75, 75, 0]);
  });
});

describe('aptitude mock tests', () => {
  it('starts a sectioned paper in the mock player, scores the cut-off, and awards XP once', async () => {
    const mock = startAptitudeMock({ preset: 'quick', negative: 1 / 3, cutoff: 60, seed: 11, now: new Date() });
    expect(mock).toMatchObject({ kind: 'aptitude', cutoff: 60, minutes: 20 });
    expect(mock.questions).toHaveLength(15);
    // Starting again while it runs returns the same paper.
    expect(startAptitudeMock({ preset: 'full', negative: 0, cutoff: 40 }).id).toBe(mock.id);

    // All right in Arithmetic and Reasoning; Money 3 right and 2 wrong → (3 − ⅔)/5 = 47%.
    mock.questions.forEach((q, i) => saveMockProgress(mock.id, { index: i, answer: i >= 8 && i < 10 ? (q.answerIndex + 1) % 4 : q.answerIndex }));
    await restart();
    const first = submitMock(mock.id, { auto: false });
    expect(first.xp).toBeGreaterThanOrEqual(XP_RULES.mock_exam.amount);
    expect(submitMock(mock.id, { auto: false }).xp).toBe(0);
    const saved = getState().data.mocks[mock.id]!;
    const r = sectionResults(saved.questions, saved.answers, saved.negative, saved.cutoff!);
    expect(r).toMatchObject({ cleared: false, missed: ['Money'] });
    // Evidence is recorded per section for Knowledge DNA.
    const keys = new Set(live(getState().data.evidence).map((e) => e.topicKey));
    expect([...keys].sort()).toEqual(['aptitude/arithmetic', 'aptitude/money', 'aptitude/reasoning']);
    expect(xpOf('mock_exam')).toHaveLength(1);
  });
});
