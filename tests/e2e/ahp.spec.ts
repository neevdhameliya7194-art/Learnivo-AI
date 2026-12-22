import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('AHP lab: weights, consistency, ranking, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hierarchy criteria');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 541');
  await page.getByTestId('lab-choosing').click();
  await expect(page).toHaveURL(/\/lab\/ahp$/);

  await expect(page.getByTestId('ah-answer')).toHaveText('Choose Beta: it scores 7.837 out of 10, ahead of Alpha at 7.108. Cost counts most, 64.8%.');
  await expect(page.getByTestId('ah-line').first()).toHaveText('Weights: Cost 0.648, Speed 0.23, Support 0.122. They add up to 1.');
  await both(page, '/lab/ahp three criteria', findings);

  await page.getByTestId('ah-example-1').click();
  await expect(page.getByTestId('ah-answer')).toHaveText('Choose Reuse: it scores 7.105 out of 10, ahead of Buy at 7.017. Security counts most, 54.6%.');
  await both(page, '/lab/ahp four criteria', findings);
  await page.getByTestId('ah-example-2').click();
  await expect(page.getByTestId('ah-answer')).toContainText('The judgements contradict each other, so check them first.');

  // Mistakes keep the last answer.
  await page.getByTestId('ah-judgements').fill('3 10\n2');
  await expect(page.getByTestId('ah-error')).toHaveText('"10" is not a judgement from 1/9 to 9. Write 3, or 1/3 for the other way round. Showing the last answer that worked.');
  await expect(page.getByTestId('ah-answer')).toContainText('contradict');
  await page.getByTestId('ah-judgements').fill('2 4\n2');
  await expect(page.getByTestId('ah-error')).toHaveCount(0);
  await expect(page.getByTestId('ah-line').nth(2)).toHaveText('Every judgement agrees exactly with the weights.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ahp&seed=7');
  const set = practiceSet(7, 5, ['ahp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Analytic hierarchy process');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
