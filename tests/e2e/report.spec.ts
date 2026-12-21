import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { REPORT_PRIVACY_LINE } from '../../packages/shared/src/progressReport';
import { auditBoth, onboard, sampleIds, waitForSample, type Finding } from './helpers';

/** Progress report on /progress: 7 or 30 days, shared as text, copied, or downloaded (.txt and a printable page). */

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test.beforeEach(async ({ page }) => {
  await page.route('**/api/ai/**', (r) => r.abort());
});

async function download(page: Page, testId: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId(testId).click()]);
  return { name: file.suggestedFilename(), text: await readFile((await file.path())!, 'utf8') };
}

test('progress report: honest empty report, then a quiz shows up for 7 and 30 days; copy and downloads work', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await waitForSample(page);

  // Nothing studied yet: the report says so rather than inventing anything.
  await page.goto('/progress');
  const card = page.getByTestId('progress-report');
  await expect(card).toContainText('Share progress report');
  await expect(page.getByTestId('progress-report-summary')).toHaveText('Nothing recorded in this period yet. The report will say so honestly.');
  await expect(card).toContainText(REPORT_PRIVACY_LINE);

  // One quiz (the labelled sample), every question skipped.
  const { quizzes } = await sampleIds(page);
  await page.goto(`/quiz/${quizzes}`);
  await page.getByTestId('start-quiz').click();
  while (!(await page.getByText('Review answers').isVisible())) await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.waitForTimeout(800);

  await page.goto('/progress');
  await expect(page.getByTestId('progress-report-summary')).toContainText('1 quiz');
  await auditBoth(page, '/progress (report card)', findings);

  // Last 7 days: copy the text, then download it.
  await page.getByTestId('progress-report-copy').click();
  await expect(page.getByText('Report copied', { exact: true })).toBeVisible();
  // The Windows clipboard hands text back with CRLF line breaks.
  const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  expect(copied).toMatch(/^Learnivo progress report/);
  expect(copied).toMatch(/\nLast 7 days: /);
  expect(copied).toContain(REPORT_PRIVACY_LINE);

  const txt7 = await download(page, 'progress-report-txt');
  expect(txt7.name).toMatch(/^learnivo-progress-\d{4}-\d{2}-\d{2}-7d\.txt$/);
  expect(txt7.text).toBe(copied);
  // The student's own attempt on the sample quiz counts; labelled sample deadlines are not reported as theirs.
  expect(txt7.text).toContain('Deadlocks & scheduling check: 0% (0/5 correct)');
  expect(txt7.text).not.toContain('DSA lab: implement a stack');

  // Last 30 days.
  await page.getByRole('tab', { name: 'Last 30 days' }).click();
  await expect(page.getByTestId('progress-report-summary')).toContainText('1 quiz');
  const txt30 = await download(page, 'progress-report-txt');
  expect(txt30.name).toMatch(/-30d\.txt$/);
  expect(txt30.text).toMatch(/\nLast 30 days: /);
  expect(txt30.text).toContain(REPORT_PRIVACY_LINE);

  // Printable page: self-contained HTML with no scripts.
  const html = await download(page, 'progress-report-html');
  expect(html.name).toMatch(/-30d\.html$/);
  expect(html.text).toMatch(/^<!DOCTYPE html>/);
  expect(html.text).toContain(REPORT_PRIVACY_LINE);
  expect(html.text).not.toMatch(/<script/i);

  // "Share or copy": a desktop browser without a share sheet copies the report.
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.getByTestId('progress-report-share').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/\nLast 30 days: /);
  expect(findings).toEqual([]);
});
