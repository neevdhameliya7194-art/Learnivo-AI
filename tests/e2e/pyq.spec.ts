import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { OFFICIAL_PAPERS } from '../../packages/shared/src/officialPapers';
import { filterQuestions, pyqItems } from '../../packages/shared/src/pyqBank';
import { ncertLinks } from '../../packages/shared/src/pyqStudy';
import { pyqChaptersFor } from '../../packages/shared/src/pyqSyllabus';
import { auditBoth, onboard, type Finding } from './helpers';

// Chapter-wise PYQs (ADR-279): exam → subject tabs → chapters → chapter page → question screen.
// NTA's server is never contacted: each paper's request is answered with the local copy from
// LEARNIVO_NTA_DIR (scripts/official-papers/build.mjs).
const dir = process.env.LEARNIVO_NTA_DIR ?? '';
const ITEMS = pyqItems('jee-main');
const CHAPTER = pyqChaptersFor('jee-main', 'maths')
  .map((ch) => ({ ch, qs: ITEMS.filter((q) => q.chapter === ch.id) }))
  .find((x) => x.qs.filter((q) => q.official && q.type === 'mcq' && q.official.question.answer.kind === 'options').length >= 2)!;
const ORDERED = filterQuestions(CHAPTER.qs, {}, { sort: 'year-new' });
const FIRST = ORDERED[0]!;

test('chapter-wise PYQs: exam, chapters and filters, question screen, mistakes and your own test', async ({ page }) => {
  test.skip(!dir || !existsSync(join(dir, `${FIRST.official!.paper.id}.pdf`)), 'Set LEARNIVO_NTA_DIR to the folder with the downloaded NTA papers to run this.');
  await page.route('**/api/**', (r) => r.abort());
  await page.route('https://cdnbbsr.s3waas.gov.in/**', (r) => {
    const paper = OFFICIAL_PAPERS.find((p) => p.url === r.request().url());
    const file = paper ? join(dir, `${paper.id}.pdf`) : '';
    return file && existsSync(file) ? r.fulfill({ status: 200, contentType: 'application/pdf', body: readFileSync(file), headers: { 'access-control-allow-origin': '*' } }) : r.abort();
  });
  const findings: Finding[] = [];
  await onboard(page);

  // Hub → JEE Main.
  await page.goto('/pyq');
  await expect(page.getByTestId('pyq-today')).toContainText('0 of 20');
  await auditBoth(page, '/pyq', findings);
  await page.getByTestId('pyq-exam-jee-main').click();
  await expect(page).toHaveURL(/\/pyq\/jee-main$/);

  // Exam page: Maths tab, class chip, filters sheet.
  await page.getByRole('tab', { name: /^Maths?$/ }).click();
  await expect(page.getByTestId(`pyq-chapter-${CHAPTER.ch.id}`)).toContainText(`0/${CHAPTER.qs.length} Qs`);
  await page.getByTestId(`pyq-class-${CHAPTER.ch.cls === 11 ? 12 : 11}`).click();
  await expect(page.getByTestId(`pyq-chapter-${CHAPTER.ch.id}`)).toHaveCount(0);
  await page.getByTestId('pyq-class-all').click();
  await page.getByTestId('pyq-filters').click();
  await expect(page.getByRole('heading', { name: 'YOUR CHAPTERS' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'IMPORTANCE' })).toBeVisible();
  await page.keyboard.press('Escape');
  await auditBoth(page, '/pyq/[exam]', findings);

  // Chapter page: all PYQs, topic-wise, filters.
  await page.getByTestId(`pyq-chapter-${CHAPTER.ch.id}`).click();
  await expect(page).toHaveURL(new RegExp(`/pyq/jee-main/${CHAPTER.ch.id}$`));
  await expect(page.getByTestId('pyq-chapter-progress')).toContainText(`0 of ${CHAPTER.qs.length} attempted`);
  await page.getByTestId('pyq-status').click();
  await page.getByTestId('pyq-st-incorrect').click();
  await page.keyboard.press('Escape');
  await expect(page.getByText('No questions match')).toBeVisible();
  await page.getByText('Clear filters').click();
  await expect(page.getByTestId('pyq-question-count')).toContainText(`/${CHAPTER.qs.length})`);
  await page.getByRole('tab', { name: /Topic-wise/ }).click();
  await expect(page.getByText(CHAPTER.ch.topics[0]!, { exact: true })).toBeVisible();
  // Study tab: NCERT's own chapter PDF and the make-your-own tools.
  await page.getByRole('tab', { name: 'Study' }).click();
  const ncert = ncertLinks(CHAPTER.ch.id);
  if (ncert[0]) await expect(page.getByTestId('pyq-study')).toContainText(ncert[0].chapterTitle);
  await expect(page.getByTestId('pyq-study-notes')).toBeVisible();
  await auditBoth(page, '/pyq/[exam]/[chapter] study', findings);
  await page.getByRole('tab', { name: /All PYQs/ }).click();
  await auditBoth(page, '/pyq/[exam]/[chapter]', findings);

  // Question screen: source, bookmark, a wrong answer, then the solution tabs.
  await page.getByTestId('pyq-practise').click();
  await expect(page).toHaveURL(/\/pyq\/question/);
  await expect(page.getByTestId('pyq-q-number')).toHaveText(`Q 1 of ${CHAPTER.qs.length}`);
  await expect(page.getByTestId('pyq-source')).toHaveText(FIRST.source);
  await page.getByTestId('pyq-bookmark').click();
  await expect(page.getByTestId('pyq-bookmark')).toHaveAttribute('aria-label', 'Remove bookmark');
  if (FIRST.type === 'mcq' && FIRST.official!.question.answer.kind === 'options') {
    const right = FIRST.official!.question.answer.correct;
    await page.getByTestId(`pyq-option-${[0, 1, 2, 3].find((i) => !right.includes(i))!}`).click();
  } else {
    await page.getByTestId('pyq-numeric').fill('-999999');
  }
  await page.getByTestId('pyq-check').click();
  await expect(page.getByTestId('pyq-result')).toContainText('Incorrect');
  await expect(page.getByTestId('pyq-correct-answer')).toContainText('NTA');
  await expect(page.getByRole('tab', { name: 'Students’ solutions' })).toBeVisible();
  await expect(page.getByTestId('pyq-solution').or(page.getByTestId('pyq-no-solution'))).toBeVisible();
  await auditBoth(page, '/pyq/question', findings);
  await page.getByTestId('pyq-next').click();
  await expect(page.getByTestId('pyq-q-number')).toHaveText(`Q 2 of ${CHAPTER.qs.length}`);

  // Mistakes and bookmarks know.
  await page.goto(`/pyq/jee-main/${CHAPTER.ch.id}`);
  await expect(page.getByTestId('pyq-chapter-progress')).toContainText(`1 of ${CHAPTER.qs.length} attempted`);
  await page.getByTestId('pyq-mistakes').click();
  await expect(page.getByTestId(`pyq-q-${FIRST.id}`).filter({ visible: true })).toBeVisible();
  await auditBoth(page, '/pyq/[exam]/list', findings);
  await page.goto(`/pyq/jee-main/list?mode=bookmarks&chapter=${CHAPTER.ch.id}`);
  await expect(page.getByTestId(`pyq-q-${FIRST.id}`).filter({ visible: true })).toBeVisible();

  // The daily goal counts it.
  await page.goto('/pyq');
  await expect(page.getByTestId('pyq-today')).toContainText('1 of 20');

  // Create your own test from the chapter: every unattempted question, recommended time.
  await page.goto(`/pyq/jee-main/test?chapter=${CHAPTER.ch.id}`);
  await expect(page.getByTestId('pyq-test-generate')).toBeDisabled();
  await page.getByTestId('pyq-test-from-unattempted').click();
  await page.getByTestId('pyq-test-select-all').click();
  const n = CHAPTER.qs.length - 1;
  await expect(page.getByTestId('pyq-test-preview')).toContainText(`${n} Qs`);
  await auditBoth(page, '/pyq/[exam]/test', findings);
  await page.getByTestId('pyq-test-generate').click();
  await expect(page).toHaveURL(/\/mock\//);
  await expect(page.getByRole('heading', { name: `Question 1 of ${n}` })).toBeVisible();
  expect(findings).toEqual([]);
});
