import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { officialPaper, officialQuestionsOf } from '../../packages/shared/src/officialPapers';
import { auditBoth, onboard, type Finding } from './helpers';

// Official NTA papers (ADR-276). NTA's file server is never contacted from tests: requests to it are
// answered here. The PDFs themselves are not in the repository (they are NTA's); the full run uses a
// local copy from LEARNIVO_NTA_DIR (the folder scripts/official-papers/build.mjs downloads into).
const NTA = 'https://cdnbbsr.s3waas.gov.in/**';
const PAPER = officialPaper('jee-2026-04-02-s1')!;
const dir = process.env.LEARNIVO_NTA_DIR ?? '';
const local = dir ? join(dir, `${PAPER.id}.pdf`) : '';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('official papers: a file that is not the indexed one is refused, with a way back to NTA', async ({ page }) => {
  await page.route(NTA, (r) => r.fulfill({ status: 200, contentType: 'application/pdf', body: Buffer.from('%PDF-1.7 not the real paper') }));
  await onboard(page);
  await page.goto('/practice');
  await page.getByTestId('practice-official').click();
  await expect(page.getByTestId(`official-paper-${PAPER.id}`)).toBeVisible();
  await page.getByTestId(`official-practise-${PAPER.id}-Physics`).click();
  await expect(page.getByText('NTA’s file has changed since Learnivo indexed it').first()).toBeVisible();
  await expect(page).toHaveURL(/\/official-papers$/);
  await expect(page.getByRole('button', { name: 'Paper (NTA)' }).first()).toBeVisible();
});

test('official papers: practise a subject and take the 3-hour paper, marked by NTA’s key', async ({ page }) => {
  test.skip(!local || !existsSync(local), 'Set LEARNIVO_NTA_DIR to the folder with the downloaded NTA papers to run this.');
  const pdf = readFileSync(local);
  let downloads = 0;
  await page.route(NTA, (r) => {
    downloads++;
    return r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf, headers: { 'access-control-allow-origin': '*' } });
  });
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/official-papers');
  await auditBoth(page, '/official-papers', findings);

  // Physics practice: question 26 of NTA's paper, shown as NTA's own pictures; the official answer is B.
  await page.getByTestId(`official-practise-${PAPER.id}-Physics`).click();
  await expect(page.getByText('Official NTA paper', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Start quiz' }).click();
  await expect(page.getByText('Official NTA paper · Q26')).toBeVisible();
  const stem = page.getByTestId('official-stem-0');
  await expect(stem).toBeVisible();
  expect(await stem.evaluate((el) => (el.querySelector('img') ?? el).getBoundingClientRect().height)).toBeGreaterThan(20);
  await auditBoth(page, '/quiz (official question)', findings);
  await page.getByTestId('option-1').click();
  await page.getByTestId('check-answer').click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  await expect(page.getByText("NTA's final answer key: B.")).toBeVisible();
  // After checking, other students' solutions are one tap away (ADR-277); never before, never in an exam.
  await expect(page.getByTestId(`solutions-${officialQuestionsOf(PAPER.id)[25]!.ref.qid}`)).toBeVisible();

  // The full paper as a timed exam: the saved file is reused, not downloaded again. (The first visit can
  // download twice if the offline worker reloads the page before the copy is saved; that is fine.)
  await page.goto('/official-papers');
  await expect(page.getByTestId(`official-paper-${PAPER.id}`).getByText('On this device')).toBeVisible();
  const before = downloads;
  await page.getByTestId(`official-exam-${PAPER.id}`).click();
  await expect(page.getByText('Question 1 of 75')).toBeVisible();
  await expect(page.getByText('Official NTA paper · Q1')).toBeVisible();
  // Q1: n + α = 2, option C. Answer it, leave the rest, submit.
  await page.getByTestId('mock-option-2').click();
  page.once('dialog', (d) => void d.accept());
  await page.getByTestId('mock-submit').click();
  await expect(page.getByText('/ 300 marks')).toBeVisible();
  await expect(page.getByText('1 correct')).toBeVisible();
  await expect(page.getByText('74 skipped')).toBeVisible();
  expect(downloads).toBeGreaterThan(0);
  expect(downloads).toBe(before);
  expect(findings).toEqual([]);
});
