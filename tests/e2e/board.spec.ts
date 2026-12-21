import { expect, test } from '@playwright/test';
import type { QuizQuestion } from '../../packages/shared/src/quiz';
import { auditBoth, onboardAs, records, type Finding } from './helpers';

/**
 * CBSE board prep (/board, /board-paper): chapter practice from the offline bank, and a board-style
 * paper with Section A in the timed mock player and Section B marked by the student. No AI, no network.
 */

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.route('**/api/ai/**', (r) => r.abort());
});

test('Class 10 student: a Science practice set starts from board prep and is scored on the device', async ({ page }) => {
  const findings: Finding[] = [];
  await onboardAs(page, 'school', '10');
  await page.getByRole('button', { name: 'Board prep: CBSE chapter practice and papers' }).click();
  await expect(page).toHaveURL(/\/board$/);
  await expect(page.getByTestId('board-class-10')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[aria-selected]', { hasText: /^Science$/ }).click();
  await expect(page.getByText('None chosen: you get the ⭐ Science chapters.')).toBeVisible();
  await auditBoth(page, '/board', findings);

  // Choose one chapter, 10 questions.
  const chip = page.locator('[data-testid^="board-chapter-"]').first();
  const chapterName = (await chip.innerText()).replace(' ⭐', '').trim();
  await chip.click();
  await expect(page.getByText('1 chapter chosen.')).toBeVisible();
  await page.getByTestId('board-start').click();
  await expect(page).toHaveURL(/\/quiz\/[^/]+$/);
  const quizId = page.url().split('/quiz/')[1]!;
  let quiz: { title: string; topicName: string; questions: QuizQuestion[] } | undefined;
  await expect
    .poll(async () => (quiz = (await records<{ title: string; topicName: string; questions: QuizQuestion[] }>(page, 'quizzes')).find((q) => q.id === quizId)) ?? null)
    .not.toBeNull();
  expect(quiz!.title).toBe(`Class 10 Science · ${chapterName}`);
  expect(quiz!.topicName).toBe('Class 10 board practice');
  expect(quiz!.questions.length).toBeGreaterThan(0);
  expect(quiz!.questions.length).toBeLessThanOrEqual(10);
  await expect(page.getByRole('heading', { name: quiz!.title })).toBeVisible();

  // Answer the first question right, skip the rest.
  await page.getByTestId('start-quiz').click();
  const q1 = quiz!.questions[0]!;
  if (q1.kind === 'numeric') await page.getByTestId('numeric-answer').fill(String(q1.answerValue));
  else await page.getByTestId(`option-${q1.answerIndex}`).click();
  await page.getByTestId('check-answer').click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  await page.getByTestId('next-question').click();
  for (let i = 1; i < quiz!.questions.length; i++) await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByText('Review answers')).toBeVisible();

  // The set is listed on the board page with its best score.
  await page.goto('/board');
  await expect(page.getByRole('heading', { name: 'Your practice sets' })).toBeVisible();
  const set = page.getByRole('button').filter({ hasText: quiz!.title });
  await expect(set).toHaveCount(1);
  await expect(set).toContainText(`Best ${Math.round(100 / quiz!.questions.length)}%`);
  expect(findings).toEqual([]);
});

test('Class 10 Science board-style paper: Section A in the mock player, Section B self-marked, result kept after reload', async ({ page }) => {
  const findings: Finding[] = [];
  await onboardAs(page, 'school', '10');
  await page.goto('/board');
  await page.locator('[aria-selected]', { hasText: /^Science$/ }).click();
  await expect(page.getByTestId('board-paper')).toContainText('Section B:');
  await page.getByTestId('board-paper-start').click();
  await expect(page).toHaveURL(/\/board-paper$/);
  await expect(page.getByTestId('board-paper-summary')).toContainText('min');
  await expect(page.getByTestId('board-paper-a-start')).toBeVisible();
  await expect(page.getByTestId('board-short-0')).toBeVisible();
  await auditBoth(page, '/board-paper (new)', findings);

  // Section A: the timed player, 1 mark each and no negative marking. One right answer, then submit.
  await page.getByTestId('board-paper-a-start').click();
  await expect(page).toHaveURL(/\/mock\/[^/]+$/);
  const mockId = page.url().split('/mock/')[1]!;
  let mock: { title: string; negative: number; questions: QuizQuestion[] } | undefined;
  await expect.poll(async () => (mock = (await records<{ title: string; negative: number; questions: QuizQuestion[] }>(page, 'mocks')).find((m) => m.id === mockId)) ?? null).not.toBeNull();
  expect(mock!.title).toMatch(/· Section A$/);
  expect(mock!.negative).toBe(0);
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByTestId(`mock-option-${mock!.questions[0]!.answerIndex}`).click();
  await page.getByTestId('mock-submit').click();
  await expect(page.getByTestId('mock-analysis')).toBeVisible();
  // Board papers are 1 mark per MCQ with no negative marking: not shown on the JEE/NEET +4 scale.
  await expect(page.getByTestId('mock-marks')).toHaveText('1');
  await expect(page.getByText(`/ ${mock!.questions.length} marks`)).toBeVisible();
  await expect(page.getByText(/no negative marking/)).toBeVisible();

  // Back on the paper: Section A's marks are in; Section B is written and marked by ticking points.
  await page.goto('/board-paper');
  await expect(page.getByTestId('board-paper-a')).toContainText(`Section A: 1 / ${mock!.questions.length}`);
  await page.getByLabel('Your answer to Q1').fill('Light bends towards the normal when it enters a denser medium.');
  await expect(page.getByText(/^Your marks:/)).toHaveCount(0);
  await page.getByTestId('board-short-0-reveal').click();
  const short = page.getByTestId('board-short-0');
  await expect(short.getByText('Model answer')).toBeVisible();
  await expect(short.getByText(/^Your marks: 0 \/ \d$/)).toBeVisible();
  const boxes = short.getByRole('checkbox');
  expect(await boxes.count()).toBeGreaterThan(0);
  for (let i = 0, n = await boxes.count(); i < n; i++) await boxes.nth(i).click();
  await expect(boxes.first()).toBeChecked();
  const full = (await short.innerText()).match(/Q1 · (\d) marks/)![1];
  await expect(short.getByText(`Your marks: ${full} / ${full}`)).toBeVisible();
  await auditBoth(page, '/board-paper (Section B marked)', findings);

  // The answer and ticks survive a reload.
  await page.reload();
  await expect(page.getByLabel('Your answer to Q1')).toHaveValue(/denser medium/);
  await expect(page.getByTestId('board-short-0').getByText(`Your marks: ${full} / ${full}`)).toBeVisible();

  await page.getByTestId('board-paper-finish').click();
  await expect(page.getByTestId('board-paper-summary')).toContainText('Your result');
  await expect(page.getByTestId('board-paper-summary')).toContainText(`Section A: 1 / ${mock!.questions.length}. Section B (your own marking): ${full} /`);
  await expect(page.getByTestId('board-paper-finish')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('board-paper-summary')).toContainText('Your result');
  await auditBoth(page, '/board-paper (finished)', findings);
  expect(findings).toEqual([]);
});
