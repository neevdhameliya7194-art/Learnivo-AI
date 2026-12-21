import { describe, expect, it } from 'vitest';
import {
  checkCommunityName,
  checkSolutionBody,
  communityTextProblem,
  finalAnswerMatches,
  isSolutionKey,
  normaliseFinalAnswer,
  officialQuestionByQid,
  qidOfSolutionKey,
  solutionKeyOf,
} from '../src/community';
import { officialQuestionsOf } from '../src/officialPapers';

describe('students’ solutions: text checks (same patterns as the database)', () => {
  it('refuses links in their usual forms', () => {
    for (const t of ['see https://x.example', 'go to www.site.org', '[here](x)', 'join t.me/jeegroup', 'visit mysolutions.in now', 'abc.com'])
      expect(communityTextProblem(t), t).toBe('no_links');
  });
  it('refuses phone numbers and emails', () => {
    for (const t of ['call 9876543210', 'call 98765 43210', '+91 98765-43210 please', 'mail me: asha.k@gmail.com'])
      expect(communityTextProblem(t), t).toBe('no_contact');
  });
  it('lets ordinary working through, including long sums and sequences', () => {
    for (const t of [
      'Sum = 2 + 4 + 6 + 8 + 10 + 12 + 14 = 56',
      'v = u + at = 0 + 9.8 × 2 = 19.6 m/s',
      'n(n+1)/2 with n = 100 gives 5050; also 1234567 is odd',
      'pH = 5, so pKb = 14 − 2(5) − 2 = 6 (i.e. the answer is 6)',
      'Avogadro: 6.022 × 10^23, so 1.505e23 atoms',
      'The answer is 5000000000 written with powers: 5 × 10⁹',
    ])
      expect(communityTextProblem(t), t).toBeNull();
  });
  it('checks length and explains the problem', () => {
    expect(checkSolutionBody('C')).toMatch(/at least 20/);
    expect(checkSolutionBody('x'.repeat(4001))).toMatch(/under 4,000/);
    expect(checkSolutionBody('Ask me on 9876543210 for the steps')).toMatch(/contact details/);
    expect(checkSolutionBody('Compare coefficients: n = 7 and α = −5, so n + α = 2.')).toBeNull();
  });
});

describe('students’ solutions: names and answers', () => {
  it('accepts a first name or nickname, refuses contact details and official-looking names', () => {
    expect(checkCommunityName('  Asha   K ')).toBeNull();
    expect(checkCommunityName('ab')).toMatch(/at least 3/);
    expect(checkCommunityName('asha@mail.com')).toMatch(/email/);
    expect(checkCommunityName('Riya 9876543210')).toMatch(/phone/);
    expect(checkCommunityName('NTA answers')).toMatch(/official/);
    expect(checkCommunityName('Learnivo helper')).toMatch(/official/);
    expect(checkCommunityName('Santa')).toBeNull(); // "nta" inside a word is fine
  });
  it('normalises a final answer to A–D or a number', () => {
    expect(normaliseFinalAnswer(' c ')).toBe('C');
    expect(normaliseFinalAnswer('(b)')).toBe('B');
    expect(normaliseFinalAnswer('−12.5')).toBe('-12.5');
    expect(normaliseFinalAnswer('')).toBe('');
    expect(normaliseFinalAnswer('E')).toBeNull();
    expect(normaliseFinalAnswer('about 5')).toBeNull();
  });
  it('compares a final answer with NTA’s key, for both kinds of question', () => {
    const mcq = officialQuestionByQid(officialQuestionsOf('jee-2026-04-02-s1')[0]!.ref.qid)!; // Q1, key C
    expect(finalAnswerMatches(mcq.quiz, 'C')).toBe(true);
    expect(finalAnswerMatches(mcq.quiz, 'A')).toBe(false);
    expect(finalAnswerMatches(mcq.quiz, '7')).toBeNull();
    expect(finalAnswerMatches(mcq.quiz, null)).toBeNull();
    const num = officialQuestionsOf('jee-2025-04-02-s1').find((q) => q.ref.n === 71)!; // numerical, key 6
    const numQ = officialQuestionByQid(num.ref.qid)!.quiz;
    expect(finalAnswerMatches(numQ, '6')).toBe(true);
    expect(finalAnswerMatches(numQ, '5')).toBe(false);
    expect(finalAnswerMatches(numQ, 'B')).toBeNull();
  });
});

describe('students’ solutions: question keys', () => {
  it('round-trips an NTA question ID and refuses anything else', () => {
    expect(solutionKeyOf('603421902')).toBe('nta:603421902');
    expect(isSolutionKey('nta:603421902')).toBe(true);
    expect(isSolutionKey('quiz:abc')).toBe(false);
    expect(qidOfSolutionKey('nta:603421902')).toBe('603421902');
    expect(qidOfSolutionKey('nta:12')).toBeNull();
  });
  it('finds the paper and question behind a key, using the paper hint first', () => {
    const q = officialQuestionsOf('jee-2026-04-04-s1')[35]!;
    const found = officialQuestionByQid(q.ref.qid, 'jee-2026-04-04-s1')!;
    expect(found.paper.id).toBe('jee-2026-04-04-s1');
    expect(found.question.ref.n).toBe(36);
    expect(found.quiz.official?.qid).toBe(q.ref.qid);
    expect(officialQuestionByQid('999999999')).toBeNull();
  });
});
