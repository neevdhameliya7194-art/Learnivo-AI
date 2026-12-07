import { describe, expect, it } from 'vitest';
import {
  acceptInterviewReport,
  acceptInterviewTurn,
  AiInterviewReportSchema,
  type InterviewTurn,
  interviewComplete,
  interviewEarnsXp,
  interviewOverall,
  interviewRequestBudget,
  lastWasFollowUp,
  mainQuestionsAsked,
  MockInterviewRequestSchema,
  SKIPPED_ANSWER,
  trimTranscript,
} from '../src';

const q = (text: string, kind: 'main' | 'followup' = 'main', topic: 'oop' | 'os' = 'oop'): InterviewTurn => ({ role: 'interviewer', text, kind, topic });
const a = (text: string): InterviewTurn => ({ role: 'candidate', text });
const setup = { topics: ['oop' as const, 'os' as const], questionCount: 2 };

const report = (n: number) =>
  AiInterviewReportSchema.parse({
    competencies: [
      { id: 'accuracy', score: 4, comment: 'Mostly correct.' },
      { id: 'depth', score: 3, comment: 'Few examples.' },
      { id: 'clarity', score: 4, comment: 'Clear.' },
      { id: 'reasoning', score: 3, comment: 'Handled the follow-up.' },
    ],
    questions: Array.from({ length: n }, (_, i) => ({ number: i + 1, verdict: 'adequate', feedback: 'Fine answer.', idealPoints: ['Point one'] })),
    summary: 'A solid first attempt with room to add examples.',
  });

describe('mock interview rules', () => {
  it('counts main questions, follow-ups and completion', () => {
    const turns = [q('What is polymorphism?'), a('Many forms.'), q('Give an example?', 'followup'), a('Overriding toString.'), q('What is a deadlock?', 'main', 'os'), a('Processes waiting forever.')];
    expect(mainQuestionsAsked(turns)).toBe(2);
    expect(lastWasFollowUp(turns.slice(0, 4))).toBe(true);
    expect(interviewComplete(turns, 2)).toBe(true);
    expect(interviewComplete(turns.slice(0, 5), 2)).toBe(false);
    expect(interviewComplete(turns, 3)).toBe(false);
  });

  it('accepts only valid interviewer turns', () => {
    const t0: InterviewTurn[] = [];
    expect(acceptInterviewTurn({ reply: '', question: 'What is encapsulation?', kind: 'main', topic: 'oop' }, { ...setup, turns: t0 })).toBe(true);
    // Topic not chosen, or a follow-up before any answer.
    expect(acceptInterviewTurn({ reply: '', question: 'What is TCP?', kind: 'main', topic: 'cn' }, { ...setup, turns: t0 })).toBe(false);
    expect(acceptInterviewTurn({ reply: '', question: 'Can you say more?', kind: 'followup', topic: 'oop' }, { ...setup, turns: t0 })).toBe(false);
    const t1 = [q('What is encapsulation?'), a('Hiding data.')];
    expect(acceptInterviewTurn({ reply: 'Okay.', question: 'Why does that help?', kind: 'followup', topic: 'oop' }, { ...setup, turns: t1 })).toBe(true);
    // No repeated question, no follow-up after a follow-up or a skipped answer, no extra main question.
    expect(acceptInterviewTurn({ reply: '', question: 'What is Encapsulation??', kind: 'main', topic: 'oop' }, { ...setup, turns: t1 })).toBe(false);
    const t2 = [...t1, q('Why does that help?', 'followup'), a('Safety.')];
    expect(acceptInterviewTurn({ reply: '', question: 'And another reason?', kind: 'followup', topic: 'oop' }, { ...setup, turns: t2 })).toBe(false);
    expect(acceptInterviewTurn({ reply: '', question: 'Explain more.', kind: 'followup', topic: 'oop' }, { ...setup, turns: [q('What is a class?'), a(SKIPPED_ANSWER)] })).toBe(false);
    const t3 = [...t2, q('What is paging?', 'main', 'os'), a('Fixed-size blocks.')];
    expect(acceptInterviewTurn({ reply: '', question: 'What is a semaphore?', kind: 'main', topic: 'os' }, { ...setup, turns: t3 })).toBe(false);
  });

  it('requires a scorecard covering each main question and competency once', () => {
    expect(acceptInterviewReport(report(2), 2)).toBe(true);
    expect(acceptInterviewReport(report(3), 2)).toBe(false);
    const dup = report(2);
    dup.questions[1]!.number = 1;
    expect(acceptInterviewReport(dup, 2)).toBe(false);
    const comp = report(2);
    comp.competencies[3]!.id = 'depth';
    expect(acceptInterviewReport(comp, 2)).toBe(false);
  });

  it('labels the overall practice score and gives XP only when at least half was answered', () => {
    expect(interviewOverall(report(2))).toEqual({ score: 3.5, label: 'Good, polish the gaps' });
    const turns = [q('Q1?'), a(SKIPPED_ANSWER), q('Q2?'), a('An answer'), q('Q3?'), a(SKIPPED_ANSWER)];
    expect(interviewEarnsXp(turns, 3)).toBe(false);
    expect(interviewEarnsXp([...turns.slice(0, 4), q('Q3?'), a('Another')], 3)).toBe(true);
    // Answers to follow-ups don't count as answered main questions.
    expect(interviewEarnsXp([q('Q1?'), a(SKIPPED_ANSWER), q('More?', 'followup'), a('x')], 1)).toBe(false);
    expect(interviewRequestBudget(5)).toBe(10);
  });

  it('shortens old long answers but keeps recent turns and all questions', () => {
    const long = 'x'.repeat(5000);
    const turns = [q('Q1?'), a(long), q('Q2?'), a(long), q('Q3?'), a(long)];
    const out = trimTranscript(turns, 8000);
    expect(out[1]!.text).toMatch(/\[shortened\]$/);
    expect(out[5]!.text).toHaveLength(5000);
    expect(out.filter((t) => t.role === 'interviewer').map((t) => t.text)).toEqual(['Q1?', 'Q2?', 'Q3?']);
  });

  it('validates requests', () => {
    const base = { requestId: 'iv-12345678', phase: 'turn', topics: ['oop'], questionCount: 5, turns: [] };
    expect(MockInterviewRequestSchema.safeParse(base).success).toBe(true);
    expect(MockInterviewRequestSchema.safeParse({ ...base, topics: [] }).success).toBe(false);
    expect(MockInterviewRequestSchema.safeParse({ ...base, topics: ['history'] }).success).toBe(false);
    expect(MockInterviewRequestSchema.safeParse({ ...base, turns: [a('y'.repeat(3000))] }).success).toBe(false);
  });
});
