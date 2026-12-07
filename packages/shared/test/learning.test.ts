import { describe, expect, it } from 'vitest';
import {
  computeMastery,
  computeStreak,
  EvidenceEvent,
  isDueOn,
  levelFromXp,
  levelTitle,
  localDateKey,
  mergeXpEvents,
  newSrsState,
  planExam,
  planToday,
  recommendNext,
  reviewCard,
  totalXp,
  tryAward,
  XpEvent,
  xpToReachLevel,
  addDaysToKey,
  dailyMissions,
  scoreQuiz,
  isValidQuestion,
} from '../src';

const NOW = new Date('2026-12-05T06:30:00.000Z'); // 12:00 IST

describe('spaced repetition', () => {
  it('orders intervals hard <= good <= easy and grows on success', () => {
    let s = newSrsState(NOW);
    for (let i = 0; i < 6; i++) {
      const hard = reviewCard(s, 'hard', NOW).intervalDays;
      const good = reviewCard(s, 'good', NOW).intervalDays;
      const easy = reviewCard(s, 'easy', NOW).intervalDays;
      expect(hard).toBeLessThanOrEqual(good);
      expect(good).toBeLessThanOrEqual(easy);
      const next = reviewCard(s, 'good', NOW);
      expect(next.intervalDays).toBeGreaterThanOrEqual(s.intervalDays);
      s = next;
    }
    expect(s.intervalDays).toBeGreaterThan(10);
  });

  it('again resets reps, counts a lapse, floors ease, and relearns in minutes', () => {
    let s = newSrsState(NOW);
    for (let i = 0; i < 10; i++) s = reviewCard(s, 'again', NOW);
    expect(s.reps).toBe(0);
    expect(s.lapses).toBe(10);
    expect(s.ease).toBe(1.3);
    expect(new Date(s.due).getTime() - NOW.getTime()).toBe(10 * 60_000);
  });

  it('caps the interval at one year', () => {
    let s = newSrsState(NOW);
    for (let i = 0; i < 30; i++) s = reviewCard(s, 'easy', NOW);
    expect(s.intervalDays).toBe(365);
  });

  it('treats due-later-today (local time zone) as due today', () => {
    const s = { ...newSrsState(NOW), due: '2026-12-05T17:00:00.000Z' }; // 22:30 IST same day
    expect(isDueOn(s, NOW, 'Asia/Kolkata')).toBe(true);
    const tomorrow = { ...s, due: '2026-12-05T19:00:00.000Z' }; // 00:30 IST next day
    expect(isDueOn(tomorrow, NOW, 'Asia/Kolkata')).toBe(false);
  });

  it('local date keys respect time zones across midnight', () => {
    const late = new Date('2026-12-05T19:00:00.000Z');
    expect(localDateKey(late, 'Asia/Kolkata')).toBe('2026-12-06');
    expect(localDateKey(late, 'America/New_York')).toBe('2026-12-05');
  });
});

function ev(topicKey: string, correct: boolean, daysAgo = 0, extra: Partial<EvidenceEvent> = {}): EvidenceEvent {
  return { id: Math.random().toString(36), topicKey, correct, source: 'quiz', at: new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString(), ...extra };
}

describe('mastery (Knowledge DNA)', () => {
  it('reports insufficient evidence rather than zero', () => {
    const r = computeMastery('dsa/trees', [ev('dsa/trees', false)], NOW);
    expect(r.status).toBe('insufficient');
    expect(r.mastery).toBeNull();
  });

  it('is bounded and monotonic in correct answers', () => {
    const base = [ev('t', true), ev('t', false), ev('t', true)];
    const m1 = computeMastery('t', base, NOW).mastery!;
    const m2 = computeMastery('t', [...base, ev('t', true)], NOW).mastery!;
    const m3 = computeMastery('t', [...base, ev('t', false)], NOW).mastery!;
    expect(m2).toBeGreaterThan(m1);
    expect(m3).toBeLessThan(m1);
    for (const m of [m1, m2, m3]) {
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThanOrEqual(1);
    }
    const allRight = computeMastery('t', Array.from({ length: 50 }, () => ev('t', true)), NOW).mastery!;
    expect(allRight).toBeLessThanOrEqual(1);
    expect(allRight).toBeGreaterThan(0.95);
  });

  it('decays old evidence so recent performance dominates', () => {
    const oldWrongRecentRight = [...Array.from({ length: 5 }, () => ev('t', false, 120)), ...Array.from({ length: 5 }, () => ev('t', true, 0))];
    const oldRightRecentWrong = [...Array.from({ length: 5 }, () => ev('t', true, 120)), ...Array.from({ length: 5 }, () => ev('t', false, 0))];
    expect(computeMastery('t', oldWrongRecentRight, NOW).mastery!).toBeGreaterThan(computeMastery('t', oldRightRecentWrong, NOW).mastery!);
  });

  it('gives less credit for hinted answers', () => {
    const plain = computeMastery('t', [ev('t', true), ev('t', true), ev('t', true)], NOW).mastery!;
    const hinted = computeMastery('t', [ev('t', true, 0, { hinted: true }), ev('t', true, 0, { hinted: true }), ev('t', true, 0, { hinted: true })], NOW);
    expect(hinted.status === 'insufficient' || hinted.mastery! < plain).toBe(true);
  });

  it('recommends a weak prerequisite before the dependent topic', () => {
    const events = [...Array.from({ length: 4 }, () => ev('dsa/graphs', false)), ...Array.from({ length: 4 }, () => ev('dsa/recursion', false))];
    const results = ['dsa/graphs', 'dsa/recursion'].map((k) => computeMastery(k, events, NOW));
    const rec = recommendNext(results, [{ topicKey: 'dsa/graphs', requires: 'dsa/recursion' }]);
    expect(rec[0]!.topicKey).toBe('dsa/recursion');
  });
});

describe('XP and levels', () => {
  const mk = (eventKey: string, kind: XpEvent['kind'] = 'quiz', day = '2026-12-05') => ({ id: eventKey, eventKey, kind, day, at: NOW.toISOString() });

  it('awards once per event key (idempotent)', () => {
    const first = tryAward([], mk('quiz:a1'));
    expect(first.awarded).toBe(true);
    const events = first.awarded ? [first.event] : [];
    expect(tryAward(events, mk('quiz:a1'))).toEqual({ awarded: false, reason: 'duplicate' });
  });

  it('enforces daily caps to prevent farming', () => {
    let events: XpEvent[] = [];
    for (let i = 0; i < 20; i++) {
      const r = tryAward(events, mk(`m:${i}`, 'daily_mission'));
      if (r.awarded) events = [...events, r.event];
    }
    expect(events).toHaveLength(1);
    expect(tryAward(events, mk('m:x', 'daily_mission', '2026-12-06')).awarded).toBe(true);
  });

  it('merging device event lists never double counts', () => {
    const a = [{ ...mk('quiz:1'), amount: 25 }];
    const b = [{ ...mk('quiz:1'), id: 'other', amount: 25 }, { ...mk('quiz:2'), amount: 25 }];
    expect(totalXp(mergeXpEvents(a, b))).toBe(50);
  });

  it('has increasing thresholds and correct level boundaries', () => {
    for (let l = 2; l < 80; l++) expect(xpToReachLevel(l + 1) - xpToReachLevel(l)).toBeGreaterThan(xpToReachLevel(l) - xpToReachLevel(l - 1));
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(49)).toBe(1);
    expect(levelFromXp(50)).toBe(2);
    expect(levelFromXp(xpToReachLevel(6) - 1)).toBe(5);
    expect(levelFromXp(xpToReachLevel(6))).toBe(6);
    expect(levelTitle(5)).toBe('Beginner');
    expect(levelTitle(6)).toBe('Explorer');
    expect(levelTitle(11)).toBe('Problem Solver');
    expect(levelTitle(21)).toBe('Engineer');
    expect(levelTitle(36)).toBe('Innovator');
    expect(levelTitle(51)).toBe('Mastermind');
  });
});

describe('flexible streaks', () => {
  const today = '2026-12-05';
  const days = (...offsets: number[]) => offsets.map((o) => addDaysToKey(today, -o));

  it('counts consecutive days and does not break if today is still open', () => {
    expect(computeStreak(days(0, 1, 2), today).current).toBe(3);
    expect(computeStreak(days(1, 2, 3), today).current).toBe(3);
  });

  it('forgives a single rest day but not two in a row', () => {
    expect(computeStreak(days(0, 1, 3, 4), today).current).toBe(4);
    expect(computeStreak(days(0, 1, 4, 5), today).current).toBe(2);
  });

  it('allows at most one rest day per 7 days', () => {
    const r = computeStreak(days(0, 2, 4, 5), today);
    expect(r.current).toBe(2);
  });

  it('returns zero with no activity', () => {
    expect(computeStreak([], today)).toMatchObject({ current: 0, activeToday: false });
  });
});

describe('planner', () => {
  it('never exceeds the daily budget and prioritises overdue work', () => {
    const r = planToday({
      todayKey: '2026-12-05',
      dailyMinutes: 60,
      dueReviews: 12,
      tasks: [
        { id: 'a', title: 'Later task', due: '2026-12-20', estMinutes: 30, priority: 1, done: false },
        { id: 'b', title: 'Overdue lab', due: '2026-12-01', estMinutes: 30, priority: 1, done: false },
        { id: 'c', title: 'Done', estMinutes: 30, priority: 3, done: true },
      ],
    });
    expect(r.usedMinutes).toBeLessThanOrEqual(60);
    const taskBlocks = r.blocks.filter((b) => b.kind === 'task');
    expect(taskBlocks[0]!.refId).toBe('b');
    expect(r.blocks.some((b) => b.refId === 'c')).toBe(false);
  });

  it('exam rescue respects daily time and reserves revision near the exam', () => {
    const plan = planExam({
      todayKey: '2026-12-05',
      examDate: '2026-12-15',
      dailyMinutes: 120,
      topics: [
        { name: 'Deadlocks', priority: 3, confidence: 2 },
        { name: 'Paging', priority: 2, confidence: 3 },
        { name: 'Scheduling', priority: 3, confidence: 4 },
      ],
    });
    expect(plan.feasible).toBe(true);
    expect(plan.days).toHaveLength(10);
    for (const d of plan.days) expect(d.minutes).toBeLessThanOrEqual(120);
    const lastDay = plan.days[plan.days.length - 1]!;
    expect(lastDay.blocks.some((b) => b.kind === 'revise' || b.kind === 'mock')).toBe(true);
    const learned = new Set(plan.days.flatMap((d) => d.blocks.filter((b) => b.kind === 'learn').map((b) => b.title)));
    expect(learned).toEqual(new Set(['Deadlocks', 'Paging', 'Scheduling']));
  });

  it('flags impossible schedules instead of promising', () => {
    const plan = planExam({
      todayKey: '2026-12-05',
      examDate: '2026-12-06',
      dailyMinutes: 60,
      topics: Array.from({ length: 6 }, (_, i) => ({ name: `T${i}`, priority: ((i % 3) + 1) as 1 | 2 | 3, confidence: 1 as const })),
    });
    expect(plan.feasible).toBe(false);
    expect(plan.droppedTopics.length).toBeGreaterThan(0);
    expect(plan.warnings.join(' ')).toMatch(/Not enough time/);
    for (const d of plan.days) expect(d.minutes).toBeLessThanOrEqual(60);
  });

  it('rejects an exam date in the past', () => {
    const plan = planExam({ todayKey: '2026-12-05', examDate: '2026-12-01', dailyMinutes: 60, topics: [{ name: 'X', priority: 1, confidence: 3 }] });
    expect(plan.feasible).toBe(false);
    expect(plan.days).toHaveLength(0);
  });
});

describe('quiz scoring and missions', () => {
  const qs = [
    { id: '1', prompt: 'Q1', options: ['a', 'b', 'c', 'd'], answerIndex: 1, explanation: 'x' },
    { id: '2', prompt: 'Q2', options: ['a', 'b', 'c', 'd'], answerIndex: 0, explanation: 'x' },
  ];
  it('scores locally, unanswered counts as wrong', () => {
    expect(scoreQuiz(qs, [1, null])).toMatchObject({ correct: 1, answered: 1, total: 2, percent: 50 });
    expect(scoreQuiz(qs, [1, 0]).percent).toBe(100);
  });
  it('validates question shape', () => {
    expect(isValidQuestion({ prompt: 'Q', options: ['a', 'a'], answerIndex: 0 })).toBe(false);
    expect(isValidQuestion({ prompt: 'Q', options: ['a', 'b'], answerIndex: 2 })).toBe(false);
    expect(isValidQuestion({ prompt: 'Q', options: ['a', 'b'], answerIndex: 1 })).toBe(true);
  });
  it('builds at most three missions and tracks completion', () => {
    const m = dailyMissions({ dueCards: 8, weakTopic: 'Paging', pendingTasksToday: 1, hasDecks: true, hasQuizzes: true }, { cardsReviewed: 8, quizzesCompleted: 0, tasksCompleted: 1, tutorQuestions: 0 });
    expect(m).toHaveLength(3);
    expect(m.find((x) => x.id === 'review')!.done).toBe(true);
    expect(m.find((x) => x.id === 'quiz')!.done).toBe(false);
  });
  it('fills spare missions with lab practice, then a tutor question', () => {
    const none = { dueCards: 0, weakTopic: null, pendingTasksToday: 0, hasDecks: false, hasQuizzes: false };
    const fresh = dailyMissions(none, { cardsReviewed: 0, quizzesCompleted: 0, tasksCompleted: 0, tutorQuestions: 0 });
    expect(fresh.map((x) => x.id)).toEqual(['practice', 'ask']);
    expect(fresh[0]).toMatchObject({ title: 'Solve 3 lab practice questions', target: 3, progress: 0, done: false, route: '/lab/practice' });
    const after = dailyMissions(none, { cardsReviewed: 0, quizzesCompleted: 0, tasksCompleted: 0, tutorQuestions: 1, practiceAnswers: 5 });
    expect(after[0]).toMatchObject({ progress: 3, done: true });
    expect(after.every((x) => x.done)).toBe(true);
    // With decks and quizzes there is one spare place, which practice takes.
    expect(dailyMissions({ ...none, hasDecks: true, hasQuizzes: true }, { cardsReviewed: 0, quizzesCompleted: 0, tasksCompleted: 0, tutorQuestions: 0 }).map((x) => x.id)).toEqual(['review', 'quiz', 'practice']);
  });
});
