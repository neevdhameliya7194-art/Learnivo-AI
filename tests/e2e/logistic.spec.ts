import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The logistic regression lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Logistic regression lab: training steps, boundary, odds, overshooting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('logistic regression');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 126');
  await page.getByTestId('lab-logistic').click();
  await expect(page).toHaveURL(/\/lab\/logistic$/);

  await expect(page.getByTestId('lr-answer')).toHaveText('After 1000 epochs: w = 1.74, b = −4.635, loss 0.2708. 8 of 10 points classified correctly; the boundary (p = 0.5) is at x = 2.663.');
  await expect(page.getByTestId('lab-note')).toHaveText('Epoch 0: w = 0, b = 0, loss 0.6931. Starting from w = b = 0, every point gets p = 0.5.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Epoch 33: w = 0.3621, b = −0.413, loss 0.5574. The loss went down.');
  await expect(page.getByTestId('lr-odds')).toHaveText("Each extra unit of x multiplies the odds of class 1 by e^w = 5.7.");
  await expect(page.getByTestId('lr-separable')).toHaveCount(0);
  await both(page, '/lab/logistic hours', findings);

  await page.getByTestId('lr-example-1').click();
  await expect(page.getByTestId('lr-answer')).toHaveText('After 200 epochs: w = 3.223, b = −7.83, loss 0.09686. 4 of 4 points classified correctly; the boundary (p = 0.5) is at x = 2.43.');
  await expect(page.getByTestId('lr-separable')).toBeVisible();
  await page.getByTestId('lr-example-2').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('The loss went up: the learning rate is too big, so steps overshoot.');
  await both(page, '/lab/logistic overshoot', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lr-rate').fill('0');
  await expect(page.getByTestId('lr-error')).toContainText('The learning rate must be more than 0 and at most 10, such as 0.1.');
  await expect(page.getByTestId('lr-answer')).toContainText('After 50 epochs');
  await page.getByTestId('lr-rate').fill('0.1');
  await expect(page.getByTestId('lr-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=logistic&seed=7');
  const set = practiceSet(7, 5, ['logistic']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Logistic regression predictions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
