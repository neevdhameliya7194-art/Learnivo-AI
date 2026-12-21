import { expect, test, type Page } from '@playwright/test';
import { numericTolerance, type QuizQuestion } from '../../packages/shared/src/quiz';
import { auditBoth, onboardAs, records, type Finding } from './helpers';

/**
 * Numerical-value questions (JEE Main Section B style) in chapter practice and in the quick mock,
 * and the mock's mistake analysis with "Practise this chapter". Everything here is offline.
 */

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.route('**/api/ai/**', (r) => r.abort());
});

type Q = QuizQuestion;
/** A value the app must accept: the answer itself, or (for decimals) half the tolerance away. */
const rightValue = (q: Q) => {
  const tol = numericTolerance(q);
  return String(tol ? Number((q.answerValue! + tol / 2).toPrecision(10)) : q.answerValue);
};
/** A value the app must refuse: well outside the tolerance. */
const wrongValue = (q: Q) => String(Number((q.answerValue! + Math.max(1, numericTolerance(q) * 3)).toPrecision(10)));

async function savedQuiz(page: Page, id: string) {
  let quiz: { questions: Q[] } | undefined;
  await expect.poll(async () => (quiz = (await records<{ questions: Q[] }>(page, 'quizzes')).find((q) => q.id === id)) ?? null).not.toBeNull();
  return quiz!;
}

test('JEE student: numerical practice set takes typed answers, checks the tolerance, then suggests what to try next', async ({ page }) => {
  const findings: Finding[] = [];
  await onboardAs(page, 'jee', '12');
  await page.goto('/practice');
  await expect(page.getByTestId('practice-question-type')).toBeVisible();
  await page.getByTestId('practice-type-numeric').click();
  await expect(page.getByText(/You type the answer as a number/)).toBeVisible();
  await auditBoth(page, '/practice (numerical)', findings);
  await page.getByTestId('practice-start').click();
  await expect(page).toHaveURL(/\/quiz\/[^/]+$/);
  const quizId = page.url().split('/quiz/')[1]!;
  const quiz = await savedQuiz(page, quizId);
  expect(quiz.questions.length).toBeGreaterThan(1);
  expect(quiz.questions.every((q) => q.kind === 'numeric' && typeof q.answerValue === 'number')).toBe(true);

  await page.getByTestId('start-quiz').click();
  const [q1, q2] = quiz.questions as [Q, Q];
  // Question 1: not a number, then a wrong value.
  await expect(page.getByText('Numerical answer').first()).toBeVisible();
  await expect(page.getByText('Keys: 1–4 or A–D to choose, Enter to check and continue.')).toHaveCount(0);
  await expect(page.getByTestId('check-answer')).toBeDisabled();
  await page.getByTestId('numeric-answer').fill('twelve');
  await page.getByTestId('check-answer').click();
  await expect(page.getByText('That is not a number. Use digits, one decimal point and an optional minus sign, like −2.5.')).toBeVisible();
  await auditBoth(page, '/quiz/[id] (numerical, error)', findings);
  await page.getByTestId('numeric-answer').fill(wrongValue(q1));
  await page.getByTestId('check-answer').click();
  await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
  await expect(page.getByTestId('numeric-correct-value')).toContainText('(you typed ');
  await expect(page.getByTestId('numeric-answer')).not.toBeEditable();
  await auditBoth(page, '/quiz/[id] (numerical, checked)', findings);
  await page.getByTestId('next-question').click();

  // Question 2: a right value (within the tolerance for a decimal answer), checked with Enter.
  await page.getByTestId('numeric-answer').fill(rightValue(q2));
  await page.getByTestId('numeric-answer').press('Enter');
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  await expect(page.getByTestId('numeric-correct-value')).toContainText(numericTolerance(q2) ? 'Accepted:' : 'This answer must be exact.');
  await page.getByTestId('next-question').click();

  // Skip the rest: the results show 1 right, with typed answers in the review.
  for (let i = 2; i < quiz.questions.length; i++) await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByText('Review answers')).toBeVisible();
  await expect(page.getByText(/^Your answer: /).first()).toBeVisible();
  await expect(page.getByTestId('open-mistakes')).toBeVisible();

  // Try next: the mistake book already has a button here, so a timed mock and flashcards are suggested.
  await expect(page.getByTestId('try-next')).toBeVisible();
  await expect(page.getByTestId('try-next-mock')).toBeVisible();
  await expect(page.getByTestId('try-next-mistakes')).toHaveCount(0);
  await auditBoth(page, '/quiz/[id] (results with Try next)', findings);
  let attempts: { quizId: string; correct: number; total: number }[] = [];
  await expect.poll(async () => (attempts = await records<{ quizId: string; correct: number; total: number }>(page, 'attempts')).length).toBe(1);
  expect(attempts[0]).toMatchObject({ quizId, correct: 1, total: quiz.questions.length });

  // Hiding the suggestions keeps them hidden.
  await page.getByTestId('try-next-hide').click();
  await expect(page.getByTestId('try-next')).toHaveCount(0);
  await page.reload();
  await page.getByTestId('start-quiz').click();
  for (let i = 0; i < quiz.questions.length; i++) await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByText('Review answers')).toBeVisible();
  await expect(page.getByTestId('try-next-mock')).toHaveCount(0);
  expect(findings).toEqual([]);
});

test('JEE quick mock: two numerical questions per subject, typed answers saved, analysis and "Practise this chapter"', async ({ page }) => {
  const findings: Finding[] = [];
  await onboardAs(page, 'jee', '12');
  await page.goto('/practice');
  await expect(page.getByText(/then 2 numerical-value questions where you type the number/)).toBeVisible();
  await page.getByTestId('practice-mock-start').click();
  await expect(page).toHaveURL(/\/mock\/[^/]+$/);
  const mockId = page.url().split('/mock/')[1]!;
  type M = { questions: (Q & { topicLabel: string })[]; answers: (number | null)[] };
  const read = async () => (await records<M>(page, 'mocks')).find((m) => m.id === mockId);
  await expect.poll(async () => (await read()) ?? null).not.toBeNull();
  const mock = (await read())!;
  expect(mock.questions).toHaveLength(30);
  const numericAt = mock.questions.flatMap((q, i) => (q.kind === 'numeric' ? [i] : []));
  expect(numericAt).toEqual([8, 9, 18, 19, 28, 29]);
  expect(mock.questions.slice(0, 10).every((q) => q.topicLabel.startsWith('Physics · '))).toBe(true);

  // Q1 right, Q2 wrong (multiple choice).
  const q = mock.questions;
  await expect(page.getByTestId('mock-numeric-answer')).toHaveCount(0);
  await page.getByTestId(`mock-option-${q[0]!.answerIndex}`).click();
  await page.getByTestId('mock-next').click();
  await page.getByTestId(`mock-option-${(q[1]!.answerIndex + 1) % q[1]!.options.length}`).click();

  // Q9 (numerical) via the palette: a right value, saved with the button.
  await page.getByTestId('mock-palette-toggle').click();
  await page.getByRole('button', { name: 'Question 9, not answered', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Question 9 of 30' })).toBeVisible();
  await expect(page.getByTestId('mock-numeric-answer')).toBeVisible();
  await expect(page.getByText('Not answered yet')).toBeVisible();
  await auditBoth(page, '/mock/[id] (numerical question)', findings);
  await page.getByTestId('mock-numeric-answer').fill(rightValue(q[8]!));
  await page.getByTestId('mock-numeric-save').click();
  await expect(page.getByText(/^Saved: /)).toBeVisible();

  // Q10: a wrong value typed and not saved by hand; moving on saves it.
  await page.getByTestId('mock-next').click();
  await expect(page.getByRole('heading', { name: 'Question 10 of 30' })).toBeVisible();
  await page.getByTestId('mock-numeric-answer').fill(wrongValue(q[9]!));
  await page.getByTestId('mock-next').click();
  await expect(page.getByRole('heading', { name: 'Question 11 of 30' })).toBeVisible();
  await expect.poll(async () => (await read())!.answers[9]).toBe(Number(wrongValue(q[9]!)));
  expect((await read())!.answers[8]).toBe(Number(rightValue(q[8]!)));

  // Going back shows the saved value in the box.
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.getByTestId('mock-numeric-answer')).toHaveValue(wrongValue(q[9]!));

  // Q19: text that is not a number is refused and not saved.
  await page.getByTestId('mock-palette-toggle').click();
  await page.getByRole('button', { name: 'Question 19, not answered', exact: true }).click();
  await page.getByTestId('mock-numeric-answer').fill('abc');
  await page.getByTestId('mock-numeric-save').click();
  await expect(page.getByText('That is not a number. Use digits, one decimal point and an optional minus sign, like −2.5.')).toBeVisible();
  await page.getByTestId('mock-numeric-answer').fill('');

  await page.getByTestId('mock-submit').click();
  await expect(page.getByTestId('mock-analysis')).toBeVisible();
  await expect(page.getByLabel('Attempted: 4 of 30')).toBeVisible();
  await expect(page.getByLabel('Accuracy: 50%')).toBeVisible();
  // Marks on the real JEE Main scale: +4 right, −1 wrong, 0 skipped. 2 right and 2 wrong: 8 − 2 = 6 of 120.
  await expect(page.getByTestId('mock-marks')).toHaveText('6');
  await expect(page.getByText('/ 120 marks')).toBeVisible();
  await expect(page.getByText(/\+4 per right answer, −1 per wrong answer/)).toBeVisible();
  await expect(page.getByTestId('mock-could-save')).toContainText('Marks you could have saved: 2.');
  await expect(page.getByTestId('mock-analysis')).toContainText('By subject');
  // Physics: 2 right, 2 wrong of 10 → 40 − (8 − 2) = 34 lost; Chemistry and Maths: nothing answered → 40 lost.
  await expect(page.getByTestId('mock-analysis')).toContainText('2/10 right · 34 marks lost');
  await expect(page.getByTestId('mock-analysis')).toContainText('0/10 right · 40 marks lost');
  await expect(page.getByTestId('mock-weakest')).toContainText('marks lost');
  await expect(page.getByTestId('mock-mistakes')).toContainText('Skipped: Q3');
  await expect(page.getByTestId('mock-weakest')).toBeVisible();
  await expect(page.getByText('Numerical answer').first()).toBeVisible();
  await expect(page.getByTestId('try-next')).toBeVisible();
  await auditBoth(page, '/mock/[id] (results and analysis)', findings);

  // "Practise this chapter" opens JEE practice with that chapter chosen.
  const first = page.getByRole('button', { name: /^Practise this chapter: / }).first();
  const label = (await first.getAttribute('aria-label'))!.replace('Practise this chapter: ', '');
  await first.click();
  await expect(page).toHaveURL(/\/practice\?chapter=[^&]+&exam=jee/);
  const linked = (await page.getByTestId('practice-linked-chapter').innerText()).match(/^From your mock analysis: (.+) is selected\./)?.[1];
  expect(linked && label.endsWith(linked)).toBeTruthy();
  // The first practice screen is still in the navigation stack (hidden): use the one on screen.
  await page.getByTestId('practice-start').locator('visible=true').click();
  await expect(page).toHaveURL(/\/quiz\//);
  expect(findings).toEqual([]);
});
