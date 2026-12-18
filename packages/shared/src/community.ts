/**
 * Students' solutions under official exam questions (ADR-277). The database enforces every rule here
 * (supabase/migrations/20261218100000_community_solutions.sql); the app runs the same checks first so a
 * student sees the problem before anything is sent.
 */
import { isAnswerCorrect, type QuizQuestion } from './quiz';
import { OFFICIAL_PAPERS, officialQuestionsOf, officialQuizQuestion, type OfficialPaperMeta, type OfficialQuestion } from './officialPapers';

export const SOLUTION_LIMITS = { bodyMin: 20, bodyMax: 4000, nameMin: 3, nameMax: 30, reasonMin: 3, reasonMax: 300 } as const;

/** Shown when a student chooses a community name, and above the box where they write a solution. */
export const COMMUNITY_RULES = [
  'Explain how you solved it, step by step. A bare answer helps nobody.',
  'Be kind about other people’s working: no insults, bullying or hate.',
  'No links, phone numbers, emails or other contact details, yours or anyone else’s.',
  'Only questions from past papers. Never post answers to a live exam or a graded test.',
  'Report anything that breaks these rules. Learnivo moderators remove it and can suspend accounts.',
] as const;

/** 'nta:<NTA question ID>': the key a question's solutions are stored under. */
export const solutionKeyOf = (qid: string): string => `nta:${qid}`;
export const isSolutionKey = (key: string): boolean => /^nta:[0-9]{5,12}$/.test(key);
export const qidOfSolutionKey = (key: string): string | null => (isSolutionKey(key) ? key.slice(4) : null);

/** Same patterns as public.community_text_problem in the database. */
export function communityTextProblem(t: string): 'no_links' | 'no_contact' | null {
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t)) return 'no_contact';
  if (/(https?:\/\/|www\.|\]\(|[a-z0-9-]+\.(com|in|net|org|io|co|me|ly|xyz|app|gg)(\/|$|[^a-z0-9]))/i.test(t)) return 'no_links';
  if (/(^|[^0-9])(\+?91[ -]?)?[6-9][0-9]{4}[ -]?[0-9]{5}([^0-9]|$)/.test(t)) return 'no_contact';
  return null;
}

const PROBLEM_TEXT = {
  no_links: 'Links aren’t allowed in solutions. Write the working out instead.',
  no_contact: 'That looks like a phone number or email address. For everyone’s safety, don’t post contact details. (Write large numbers with powers of ten, like 6 × 10⁹.)',
} as const;

/** A problem to show the student, or null when the solution can be posted. */
export function checkSolutionBody(body: string): string | null {
  const b = body.trim();
  if (b.length < SOLUTION_LIMITS.bodyMin) return `Explain your working in at least ${SOLUTION_LIMITS.bodyMin} characters.`;
  if (b.length > SOLUTION_LIMITS.bodyMax) return `Keep it under ${SOLUTION_LIMITS.bodyMax.toLocaleString('en-US')} characters (now ${b.length.toLocaleString('en-US')}).`;
  const p = communityTextProblem(b);
  return p ? PROBLEM_TEXT[p] : null;
}

export function normaliseCommunityName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function checkCommunityName(name: string): string | null {
  const n = normaliseCommunityName(name);
  if (n.length < SOLUTION_LIMITS.nameMin) return `Choose a name of at least ${SOLUTION_LIMITS.nameMin} characters (a first name or a nickname).`;
  if (n.length > SOLUTION_LIMITS.nameMax) return `Keep it under ${SOLUTION_LIMITS.nameMax} characters.`;
  if (/@|[0-9]{6,}/.test(n) || communityTextProblem(n)) return 'Please don’t use an email address, phone number or link as your name.';
  if (/(learnivo|moderator|admin|official|\bnta\b)/i.test(n)) return 'That name could look official. Choose another one.';
  return null;
}

/** Normalised final answer ('A'–'D' or a number), '' when left empty, or null when it isn't valid. */
export function normaliseFinalAnswer(input: string): string | null {
  const a = input.trim().toUpperCase().replace(/^\((.)\)$/, '$1').replace('−', '-');
  if (!a) return '';
  return /^([A-D]|-?[0-9]{1,9}(\.[0-9]{1,4})?)$/.test(a) ? a : null;
}

/**
 * Whether a solution's final answer agrees with NTA's key: true, false, or null when it gave none (or
 * gave a letter for a numerical question, or a number for a multiple-choice one).
 */
export function finalAnswerMatches(q: QuizQuestion, answer: string | null | undefined): boolean | null {
  if (!answer) return null;
  if (q.kind === 'numeric') {
    const v = Number(answer);
    return /^[A-D]$/.test(answer) || !Number.isFinite(v) ? null : isAnswerCorrect(q, v);
  }
  if (!/^[A-D]$/.test(answer)) return null;
  return isAnswerCorrect(q, answer.charCodeAt(0) - 65);
}

/** The official question behind a solution key, with its paper (null if Learnivo doesn't have it). */
export function officialQuestionByQid(qid: string, paperHint?: string): { paper: OfficialPaperMeta; question: OfficialQuestion; quiz: QuizQuestion } | null {
  const papers = paperHint ? [...OFFICIAL_PAPERS.filter((p) => p.id === paperHint), ...OFFICIAL_PAPERS.filter((p) => p.id !== paperHint)] : OFFICIAL_PAPERS;
  for (const paper of papers) {
    const question = officialQuestionsOf(paper.id).find((q) => q.ref.qid === qid);
    if (question) return { paper, question, quiz: officialQuizQuestion(question, paper) };
  }
  return null;
}
