import { describe, expect, it } from 'vitest';
import { analyseMock, MOCK_ANALYSIS_RULES, scaledMarks, scoreMock, type MockQuestion } from '../src/mock';
import { COMP_MARK_SCALE, COMP_NEGATIVE } from '../src/compPractice';

const mcq = (id: string, label: string, answerIndex = 0): MockQuestion => ({
  id,
  prompt: `Question ${id}?`,
  options: ['A', 'B', 'C', 'D'],
  answerIndex,
  explanation: '',
  sourceQuizId: '',
  topicKey: label.toLowerCase(),
  topicLabel: label,
});
const numeric = (id: string, label: string, answerValue: number): MockQuestion => ({ ...mcq(id, label), options: [], answerIndex: -1, kind: 'numeric', answerValue });

const KIN = 'Physics · Kinematics';
const OPT = 'Physics · Optics';
const MOLE = 'Chemistry · Mole concept';

describe('mock scoring with numerical-value questions', () => {
  it('uses the same +1 / −negative / 0 scheme for typed answers', () => {
    const qs = [mcq('a', KIN), numeric('b', KIN, 12), numeric('c', KIN, 2.5), numeric('d', KIN, 7)];
    const s = scoreMock(qs, [0, 12, 3, null], 0.25);
    expect(s.correct).toBe(2);
    expect(s.wrong).toBe(1);
    expect(s.skipped).toBe(1);
    expect(s.marks).toBe(1.75);
    expect(s.perQuestion.map((p) => p.chosen)).toEqual([0, 12, 3, null]);
  });

  it('scores old multiple-choice attempts exactly as before (out-of-range answers are skips)', () => {
    const qs = [mcq('a', KIN, 1), mcq('b', KIN, 2), mcq('c', KIN, 3)];
    const s = scoreMock(qs, [1, 7, -1], 1 / 3);
    expect([s.correct, s.wrong, s.skipped, s.marks]).toEqual([1, 0, 2, 1]);
  });
});

describe('mistake analysis', () => {
  // 10 questions: kinematics 4, optics 3, mole concept 3.
  const qs = [
    mcq('k1', KIN),
    mcq('k2', KIN),
    mcq('k3', KIN),
    numeric('k4', KIN, 12),
    mcq('o1', OPT),
    mcq('o2', OPT),
    mcq('o3', OPT),
    mcq('m1', MOLE),
    mcq('m2', MOLE),
    numeric('m3', MOLE, 0.5),
  ];
  //            k1  k2  k3  k4    o1  o2  o3    m1  m2  m3
  const answers = [0, 0, 1, 12, 0, 2, null, 0, null, 0.5];
  const sec = 1000;
  const times = [60, 60, 10, 60, 50, 200, 30, 60, 5, 60].map((s) => s * sec);
  const a = analyseMock({ questions: qs, answers, negative: 0.25, timeSpentMs: times, timeAllowedMs: 30 * 60 * sec, timeUsedMs: 12 * 60 * sec });

  it('counts score, accuracy, attempts and time', () => {
    expect(a.score.correct).toBe(6);
    expect(a.score.wrong).toBe(2);
    expect(a.attempted).toBe(8);
    expect(a.unattempted).toBe(2);
    expect(a.score.accuracy).toBe(75);
    expect(a.timeUsedMs).toBe(12 * 60 * sec);
    expect(a.timeAllowedMs).toBe(30 * 60 * sec);
    expect(a.avgMsPerQuestion).toBe(72 * sec);
    expect(a.timed).toBe(true);
    // Answered: 60, 60, 10, 60, 50, 200, 60, 60 → 70 s on average.
    expect(a.avgMsPerAnswered).toBe(70 * sec);
  });

  it('labels mistakes by the documented rules', () => {
    // Too quick: wrong and under half of 70 s → k3 (10 s). o2 is wrong but slow.
    expect(a.tooQuick).toEqual([2]);
    // Time sink: over 140 s → o2 (200 s).
    expect(a.timeSink).toEqual([5]);
    expect(a.skipped).toEqual([6, 8]);
    // Optics: 1 right of 2 answered = 50%, not below 50 → no gap. No chapter is below the line here.
    expect(a.conceptGaps).toEqual([]);
    expect(MOCK_ANALYSIS_RULES.conceptGapAccuracy).toBe(50);
    // Two wrong answers at −0.25 each.
    expect(a.negativeLost).toBe(0.5);
  });

  it('breaks marks down by chapter and subject, weakest first', () => {
    const opt = a.byChapter.find((g) => g.label === OPT)!;
    expect(opt).toMatchObject({ total: 3, correct: 1, wrong: 1, skipped: 1, marks: 0.75, maxMarks: 3, marksLost: 2.25, accuracy: 50, timeMs: 280 * sec });
    expect(a.byChapter[0]!.label).toBe(OPT);
    const phy = a.bySubject.find((g) => g.label === 'Physics')!;
    expect(phy).toMatchObject({ total: 7, correct: 4, wrong: 2, skipped: 1 });
    expect(a.bySubject.map((g) => g.label).sort()).toEqual(['Chemistry', 'Physics']);
    expect(a.weakest.map((g) => g.label)).toEqual([OPT, KIN, MOLE]);
    expect(a.weakest.every((g) => g.marksLost > 0)).toBe(true);
  });

  it('finds a concept gap: below 50% with at least two answered', () => {
    const b = analyseMock({ questions: qs, answers: [1, 1, 0, 3, 0, 0, 0, 0, 0, 0.5], negative: 0, timeAllowedMs: 1, timeUsedMs: 1 });
    expect(b.conceptGaps.map((g) => g.label)).toEqual([KIN]);
    // One answered question is too little evidence for a gap.
    const c = analyseMock({ questions: qs, answers: [1, null, null, null, 0, 0, 0, 0, 0, 0.5], negative: 0, timeAllowedMs: 1, timeUsedMs: 1 });
    expect(c.conceptGaps).toEqual([]);
  });

  it('leaves out time-based labels for old attempts without per-question times', () => {
    const old = analyseMock({ questions: qs, answers, negative: 0.25, timeAllowedMs: 30 * 60 * sec, timeUsedMs: 40 * 60 * sec });
    expect(old.timed).toBe(false);
    expect(old.avgMsPerAnswered).toBeNull();
    expect(old.tooQuick).toEqual([]);
    expect(old.timeSink).toEqual([]);
    expect(old.byChapter.every((g) => g.timeMs === null)).toBe(true);
    // Used time never exceeds the allowed time.
    expect(old.timeUsedMs).toBe(30 * 60 * sec);
    // A times array of the wrong length is ignored rather than misread.
    expect(analyseMock({ questions: qs, answers, negative: 0, timeSpentMs: [1000], timeAllowedMs: 1, timeUsedMs: 1 }).timed).toBe(false);
  });

  it('needs a few timed answers before judging pace', () => {
    const few = analyseMock({ questions: qs.slice(0, 2), answers: [1, 0], negative: 0, timeSpentMs: [1000, 90_000], timeAllowedMs: 1e6, timeUsedMs: 1e5 });
    expect(few.avgMsPerAnswered).toBeNull();
    expect(few.tooQuick).toEqual([]);
  });

  it('handles an empty or untouched paper', () => {
    const none = analyseMock({ questions: qs, answers: qs.map(() => null), negative: 0.25, timeAllowedMs: 1e6, timeUsedMs: 0 });
    expect(none.attempted).toBe(0);
    expect(none.score.accuracy).toBeNull();
    expect(none.negativeLost).toBe(0);
    expect(none.skipped).toHaveLength(10);
    expect(none.byChapter.every((g) => g.accuracy === null)).toBe(true);
    const empty = analyseMock({ questions: [], answers: [], negative: 0, timeAllowedMs: 0, timeUsedMs: 0 });
    expect(empty.avgMsPerQuestion).toBeNull();
    expect(empty.weakest).toEqual([]);
  });
});

describe('marks on the paper\'s own scale (display only)', () => {
  it('shows JEE / NEET mocks as +4 right, −1 wrong, 0 skipped', () => {
    const qs = [mcq('1', KIN), mcq('2', KIN), mcq('3', OPT), mcq('4', MOLE)];
    // Two right, one wrong, one skipped: 2 − 0.25 = 1.75 in 1-mark units.
    const s = scoreMock(qs, [0, 0, 1, null], COMP_NEGATIVE);
    expect(s.marks).toBe(1.75);
    expect(scaledMarks(s.marks, COMP_MARK_SCALE)).toBe(7);
    expect(scaledMarks(s.maxMarks, COMP_MARK_SCALE)).toBe(16);
    expect(scaledMarks(COMP_NEGATIVE, COMP_MARK_SCALE)).toBe(1);
    const a = analyseMock({ questions: qs, answers: [0, 0, 1, null], negative: COMP_NEGATIVE, timeAllowedMs: 1, timeUsedMs: 1 });
    expect(scaledMarks(a.negativeLost, COMP_MARK_SCALE)).toBe(1);
  });

  it('leaves older mocks and board papers (no scale) unchanged, and ignores a nonsense scale', () => {
    expect(scaledMarks(1.75)).toBe(1.75);
    expect(scaledMarks(1.75, null)).toBe(1.75);
    expect(scaledMarks(1.75, 1)).toBe(1.75);
    expect(scaledMarks(1.75, 0)).toBe(1.75);
    expect(scaledMarks(1.75, -4)).toBe(1.75);
    expect(scaledMarks(1.75, Number.NaN)).toBe(1.75);
  });

  it('rounds to two decimals so ⅓ negative marking never shows floating-point noise', () => {
    expect(scaledMarks(1 / 3, 3)).toBe(1);
    expect(scaledMarks(2 - 1 / 3, 1)).toBe(1.67);
  });
});
