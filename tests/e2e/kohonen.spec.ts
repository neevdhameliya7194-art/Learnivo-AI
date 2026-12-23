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

test('Self-organising map lab: winners, neighbours, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kohonen');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 652');
  await page.getByTestId('lab-self-organising').click();
  await expect(page).toHaveURL(/\/lab\/kohonen$/);

  await expect(page.getByTestId('ko-answer')).toHaveText('After 8 rounds the mean distance from a point to its neuron is 0.6171. At the start it was 3.108. 5 of 5 neurons have points.');
  await expect(page.getByTestId('lab-note')).toHaveText('Round 1, point P1 (1, 1): N1 is nearest (d² = 18). With η = 0.5 it moves from (4, 4) to (2.5, 2.5). Its neighbours N2 and N3 move too.');
  await expect(page.getByTestId('ko-dist')).toHaveText('Squared distances: N1 18, N2 25, N3 25, N4 32, N5 41. Radius in this round: 2.');
  await both(page, '/lab/kohonen first step', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Round 8, point P6 (9, 2): N5 is nearest');
  await expect(page.getByTestId('ko-table')).toContainText('P1 P2');
  await both(page, '/lab/kohonen last step', findings);

  await page.getByTestId('ko-example-1').click();
  await expect(page.getByTestId('ko-answer')).toContainText('is 0.9162. At the start it was 2.41.');
  await page.getByTestId('ko-example-2').click();
  await expect(page.getByTestId('ko-answer')).toContainText('2 of 3 neurons have points.');
  await expect(page.getByTestId('ko-table')).toContainText('none');
  await both(page, '/lab/kohonen unused neuron', findings);
  await page.getByTestId('ko-example-3').click();
  await expect(page.getByTestId('ko-answer')).toContainText('is 0.6409. At the start it was 4.877.');

  // Mistakes keep the last answer.
  await page.getByTestId('ko-radius').fill('3');
  await expect(page.getByTestId('ko-error')).toHaveText('The radius must be a whole number from 0 to 2. Showing the last answer that worked.');
  await expect(page.getByTestId('ko-answer')).toContainText('is 0.6409.');
  await page.getByTestId('ko-radius').fill('1');
  await page.getByTestId('ko-rounds').fill('1');
  await expect(page.getByTestId('ko-error')).toHaveCount(0);
  await expect(page.getByTestId('ko-answer')).toContainText('After 1 round the mean distance');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kohonen&seed=7');
  const set = practiceSet(7, 5, ['kohonen']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Self-organising map');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
