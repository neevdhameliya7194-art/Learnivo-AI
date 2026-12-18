import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { filterOfficial, officialBank, officialChapterList } from '../../packages/shared/src/officialChapters';
import { OFFICIAL_PAPERS } from '../../packages/shared/src/officialPapers';
import { auditBoth, onboard, type Finding } from './helpers';

// Chapter-wise official JEE Main questions (ADR-278). NTA's server is never contacted: each paper's
// request is answered with the local copy from LEARNIVO_NTA_DIR (scripts/official-papers/build.mjs).
const dir = process.env.LEARNIVO_NTA_DIR ?? '';
const CHAPTER = officialChapterList('maths')[0]!;
const inChapter = officialBank().filter((e) => e.chapter === CHAPTER.id);
const mcq = filterOfficial(inChapter, {}, { type: 'mcq' });
const FIRST = mcq.find((e) => e.question.answer.kind === 'options')!;
const ANSWER = FIRST.question.answer.kind === 'options' ? FIRST.question.answer.correct[0]! : 0;
const QID = FIRST.question.ref.qid;

test('chapter-wise PYQs: chapters, filters, practice, bookmark and a custom test', async ({ page }) => {
  test.skip(!dir || !existsSync(join(dir, `${FIRST.paper.id}.pdf`)), 'Set LEARNIVO_NTA_DIR to the folder with the downloaded NTA papers to run this.');
  await page.route('**/api/**', (r) => r.abort());
  await page.route('https://cdnbbsr.s3waas.gov.in/**', (r) => {
    const paper = OFFICIAL_PAPERS.find((p) => p.url === r.request().url());
    const file = paper ? join(dir, `${paper.id}.pdf`) : '';
    return file && existsSync(file) ? r.fulfill({ status: 200, contentType: 'application/pdf', body: readFileSync(file), headers: { 'access-control-allow-origin': '*' } }) : r.abort();
  });
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/practice');
  await page.getByTestId('practice-pyq').click();
  await expect(page).toHaveURL(/\/pyq$/);
  await expect(page.getByText(`${officialBank().length} real NTA questions`, { exact: false })).toBeVisible();
  await expect(page.getByTestId(`pyq-chapter-${CHAPTER.id}`)).toContainText(`${CHAPTER.count} questions · 0 attempted`);
  await auditBoth(page, '/pyq', findings);

  // Filters: year, type, and an empty "Got wrong" before any attempt.
  await page.getByTestId(`pyq-chapter-${CHAPTER.id}`).click();
  await expect(page).toHaveURL(new RegExp(`/pyq/${CHAPTER.id}$`));
  await expect(page.getByTestId('pyq-practise')).toHaveText(`Practise ${inChapter.length} questions`);
  const in2025 = inChapter.filter((e) => e.year === 2025).length;
  await page.getByTestId('pyq-year-2025').click();
  await expect(page.getByTestId('pyq-practise')).toHaveText(`Practise ${in2025} ${in2025 === 1 ? 'question' : 'questions'}`);
  await page.getByTestId('pyq-year-all').click();
  await page.getByTestId('pyq-status-incorrect').click();
  await expect(page.getByText('No questions match')).toBeVisible();
  await page.getByTestId('pyq-status-all').click();
  await page.getByTestId('pyq-type-mcq').click();
  await expect(page.getByTestId('pyq-practise')).toHaveText(`Practise ${mcq.length} questions`);
  await auditBoth(page, '/pyq/[chapter]', findings);

  // Practise from a chosen question: NTA's picture, the right answer, and a bookmark.
  await page.getByTestId(`pyq-q-${QID}`).click();
  // Opens straight on the chosen question, no intro page.
  await expect(page.getByText(`Official NTA paper · Q${FIRST.question.ref.n}`)).toBeVisible();
  await page.getByTestId(`pyq-bookmark-${QID}`).click();
  await expect(page.getByTestId(`pyq-bookmark-${QID}`)).toContainText('Bookmarked');
  await page.getByTestId(`option-${ANSWER}`).click();
  await page.getByTestId('check-answer').click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();

  // Back in the chapter, the progress and filters know.
  await page.goto(`/pyq/${CHAPTER.id}`);
  await expect(page.getByText(`1 of ${inChapter.length} attempted`)).toBeVisible();
  await page.getByTestId('pyq-status-correct').click();
  await expect(page.getByTestId('pyq-practise')).toHaveText('Practise 1 question');
  await page.getByTestId('pyq-status-bookmarked').click();
  await expect(page.getByTestId(`pyq-q-${QID}`)).toBeVisible();

  // The daily goal counts it.
  await page.goto('/pyq');
  await expect(page.getByTestId('pyq-today')).toContainText('Today: 1 of 20 questions');

  // Custom test: two physics chapters, 10 questions, 24 minutes, +4 / −1.
  await page.getByTestId('pyq-custom').click();
  const [p1, p2] = officialChapterList('physics');
  await expect(page.getByTestId('custom-start')).toBeDisabled();
  // Settings and Start sit at the top; each subject's chapters fold open one at a time.
  await page.getByTestId('custom-subject-physics').click();
  await expect(page.getByTestId('custom-subject-physics')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId(`custom-${officialChapterList('maths')[0]!.id}`)).toHaveCount(0);
  await page.getByTestId(`custom-${p1!.id}`).click();
  await page.getByTestId(`custom-${p2!.id}`).click();
  await page.getByTestId('custom-count-10').click();
  await expect(page.getByTestId('custom-summary')).toContainText('10 questions · 24 minutes');
  await auditBoth(page, '/pyq/custom', findings);
  await page.getByTestId('custom-start').click();
  await expect(page).toHaveURL(/\/mock\//);
  await expect(page.getByRole('heading', { name: 'Question 1 of 10' })).toBeVisible();
  await expect(page.getByText('0 answered · 10 not answered · 0 marked for review')).toBeVisible();
  // Each question is labelled with its chapter, so the mistake analysis groups by chapter.
  await expect(page.getByText(new RegExp(`^Physics · (${p1!.name}|${p2!.name})$`))).toBeVisible();
  expect(findings).toEqual([]);
});
